import { Router } from "express";
import { supabaseAdmin } from "../config/supabase.js";
import {
  getPaymentByProviderReference,
  markPixPaymentSucceeded,
  persistPayerInfo,
} from "../services/payments.js";
import { notifyAfterPixConfirmed } from "../services/payments-queries-notify.js";

const router = Router();

/** Extrai pagador do postback PixGate (flat + nested payer). */
function extractPixgatePayer(payload: Record<string, unknown>): {
  name: string | null;
  document: string | null;
  bank: string | null;
  end2end: string | null;
} {
  const nested =
    payload.payer && typeof payload.payer === "object"
      ? (payload.payer as Record<string, unknown>)
      : null;

  const name =
    (typeof payload.payer_name === "string" && payload.payer_name.trim()) ||
    (typeof payload.payerName === "string" && payload.payerName.trim()) ||
    (typeof nested?.name === "string" && nested.name.trim()) ||
    null;

  const document =
    (typeof payload.payer_document === "string" && payload.payer_document.trim()) ||
    (typeof payload.payerDocument === "string" && payload.payerDocument.trim()) ||
    (typeof nested?.document === "string" && nested.document.trim()) ||
    null;

  const bank =
    (typeof payload.payer_bank === "string" && payload.payer_bank.trim()) ||
    (typeof payload.payerBank === "string" && payload.payerBank.trim()) ||
    (typeof payload.bank_name === "string" && payload.bank_name.trim()) ||
    (typeof nested?.bank_name === "string" && nested.bank_name.trim()) ||
    (typeof nested?.bank === "string" && nested.bank.trim()) ||
    null;

  const end2end =
    (typeof payload.end2end === "string" && payload.end2end.trim()) ||
    (typeof payload.end_to_end_id === "string" && payload.end_to_end_id.trim()) ||
    (typeof payload.e2e_id === "string" && payload.e2e_id.trim()) ||
    (typeof payload.e2eid === "string" && payload.e2eid.trim()) ||
    null;

  return { name, document, bank, end2end };
}

/**
 * PixGate postback — PIX usa event `transaction_paid` (underscore);
 * card/boleto usam `transaction.paid` (ponto).
 * Sem assinatura obrigatória na docs.
 */
router.post(["/", "/pixgate", "/provider/pixgate"], async (req, res, next) => {
  try {
    const payload = (req.body || {}) as Record<string, unknown>;
    const eventType = String(payload.event || "").toLowerCase();
    const providerEventId = String(
      payload.id || payload.transaction_id || payload.txid || ""
    ).trim();

    console.info(
      JSON.stringify({
        tag: "pixgate_webhook",
        event: eventType || null,
        id: providerEventId || null,
        status: payload.status ?? null,
        has_payer: Boolean(payload.payer || payload.payer_name),
      })
    );

    if (!providerEventId) {
      res.status(200).json({ received: true, ignored: true, reason: "missing_id" });
      return;
    }

    const statusRaw = String(payload.status || "").toUpperCase();
    const isPaid =
      eventType === "transaction_paid" ||
      eventType === "transaction.paid" ||
      eventType === "withdraw_paid" ||
      statusRaw === "PAID";
    const isFailed =
      eventType === "transaction.refused" ||
      eventType === "transaction.chargeback" ||
      eventType === "transaction_refused" ||
      ["CANCELLED", "CANCELED", "REFUSED", "REVERSED", "DISPUTED"].includes(statusRaw);

    let payment =
      (await getPaymentByProviderReference({ txid: providerEventId })) ||
      (await getPaymentByProviderReference({ externalId: providerEventId }));

    if (!payment) {
      const { data } = await supabaseAdmin
        .from("payments")
        .select("*")
        .eq("provider_payment_id", providerEventId)
        .maybeSingle();
      if (data) payment = data as typeof payment;
    }

    if (!payment) {
      const { data } = await supabaseAdmin
        .from("payments")
        .select("*")
        .eq("provider_txid", providerEventId)
        .maybeSingle();
      if (data) payment = data as typeof payment;
    }

    const { data: insertedEvent, error: dedupeError } = await supabaseAdmin
      .from("provider_events")
      .insert({
        provider: "pixgate",
        provider_event_id: `${providerEventId}:${eventType || statusRaw || "evt"}`,
        event_type: eventType || statusRaw || "unknown",
        payload,
        signature_valid: true,
        payment_id: payment?.id ?? null,
        organization_id: payment?.organization_id ?? null,
        environment: payment?.environment ?? null,
        received_at: new Date().toISOString(),
      })
      .select("id, processed_at")
      .maybeSingle();

    let alreadyProcessed = false;
    const eventId: string | null = insertedEvent?.id ?? null;
    if (dedupeError && (dedupeError as { code?: string }).code === "23505") {
      alreadyProcessed = true;
    }

    const markProcessed = async (error?: string) => {
      if (!eventId) return;
      await supabaseAdmin
        .from("provider_events")
        .update({
          processed_at: new Date().toISOString(),
          processing_error: error ?? null,
          payment_id: payment?.id ?? null,
          organization_id: payment?.organization_id ?? null,
          environment: payment?.environment ?? null,
        })
        .eq("id", eventId);
    };

    const payer = extractPixgatePayer(payload);

    if (!payment) {
      console.warn(
        JSON.stringify({
          tag: "pixgate_webhook",
          outcome: "payment_not_found",
          providerEventId,
          eventType,
        })
      );
      await markProcessed("payment_not_found");
      res.status(200).json({ received: true, matched: false });
      return;
    }

    if (alreadyProcessed && payment.status === "succeeded") {
      await persistPayerInfo(payment.id, payer);
      res.status(200).json({ received: true, duplicate: true });
      return;
    }

    if (isPaid) {
      if (payment.status !== "succeeded") {
        try {
          await markPixPaymentSucceeded(payment, payer);
          notifyAfterPixConfirmed(payment);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[pixgate_webhook] confirm failed:", {
            paymentId: payment.id,
            providerEventId,
            error: msg,
          });
          await markProcessed(`confirm_failed: ${msg}`.slice(0, 500));
          res.status(500).json({ received: true, error: "confirm_failed" });
          return;
        }
      } else {
        await persistPayerInfo(payment.id, payer);
      }
      await markProcessed();
      res.status(200).json({
        received: true,
        matched: true,
        payment_id: payment.id,
        payer_name: payer.name,
        payer_bank: payer.bank,
        end2end: payer.end2end,
      });
      return;
    }

    if (isFailed) {
      await markProcessed("failed_or_refused");
      res.status(200).json({ received: true, matched: true, status: "failed" });
      return;
    }

    await markProcessed("ignored");
    res.status(200).json({ received: true, ignored: true });
  } catch (err) {
    next(err);
  }
});

export default router;
