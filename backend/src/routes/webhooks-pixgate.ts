import { Router } from "express";
import { supabaseAdmin } from "../config/supabase.js";
import {
  getPaymentByProviderReference,
  markPixPaymentSucceeded,
  persistPayerInfo,
} from "../services/payments.js";
import { notifyAfterPixConfirmed } from "../services/payments-queries-notify.js";

const router = Router();

/** PixGate postback — transaction.paid / refused / chargeback (+ global). */
router.post(["/", "/pixgate", "/provider/pixgate"], async (req, res, next) => {
  try {
    const payload = (req.body || {}) as Record<string, unknown>;
    const eventType = String(payload.event || "").toLowerCase();
    const providerEventId = String(
      payload.id || payload.transaction_id || payload.txid || ""
    ).trim();
    if (!providerEventId) {
      res.status(200).json({ received: true, ignored: true, reason: "missing_id" });
      return;
    }

    const statusRaw = String(payload.status || "").toUpperCase();
    const isPaid =
      eventType === "transaction.paid" ||
      eventType === "withdraw_paid" ||
      statusRaw === "PAID";
    const isFailed =
      eventType === "transaction.refused" ||
      eventType === "transaction.chargeback" ||
      ["CANCELLED", "CANCELED", "REFUSED", "REVERSED", "DISPUTED"].includes(statusRaw);

    const payment =
      (await getPaymentByProviderReference({ txid: providerEventId })) ||
      (await getPaymentByProviderReference({ externalId: providerEventId }));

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

    const payer = {
      name:
        (typeof payload.payer_name === "string" && payload.payer_name.trim()) ||
        (typeof payload.payerName === "string" && payload.payerName.trim()) ||
        null,
      document:
        (typeof payload.payer_document === "string" && payload.payer_document.trim()) ||
        (typeof payload.payerDocument === "string" && payload.payerDocument.trim()) ||
        null,
      bank:
        (typeof payload.payer_bank === "string" && payload.payer_bank.trim()) ||
        (typeof payload.payerBank === "string" && payload.payerBank.trim()) ||
        (typeof payload.bank_name === "string" && payload.bank_name.trim()) ||
        null,
    };

    if (!payment) {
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
        await markPixPaymentSucceeded(payment, payer);
        notifyAfterPixConfirmed(payment);
      } else {
        await persistPayerInfo(payment.id, payer);
      }
      await markProcessed();
      res.status(200).json({ received: true, matched: true, payment_id: payment.id });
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
