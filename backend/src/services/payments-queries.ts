import { supabaseAdmin } from "../config/supabase.js";
import { AppError } from "../middleware/error.js";
import type { Payment, Environment, CreateRefundInput } from "../types/index.js";

export function buildProviderExternalId(paymentId: string): string {
  return paymentId;
}

export type PayerInfo = {
  name?: string | null;
  document?: string | null;
  bank?: string | null;
  end2end?: string | null;
};

export async function persistPayerInfo(
  paymentId: string,
  payer?: PayerInfo | null
): Promise<void> {
  if (!payer) return;
  const name = payer.name?.trim() || null;
  const document = payer.document?.trim() || null;
  const bank = payer.bank?.trim() || null;
  const end2end = payer.end2end?.trim() || null;
  if (!name && !document && !bank && !end2end) return;

  const patch: Record<string, unknown> = {};
  if (name) patch.payer_name = name;
  if (document) patch.payer_document = document;
  if (bank) patch.payer_bank = bank;
  if (end2end) {
    patch.end2end_id = end2end;
    patch.e2e_id = end2end;
    patch.gateway_e2eid = end2end;
  }

  try {
    const { error } = await supabaseAdmin.from("payments").update(patch).eq("id", paymentId);
    if (error) {
      console.warn("[payments] persistPayerInfo full patch failed:", error.message);
      const fallback: Record<string, unknown> = {};
      if (name) fallback.payer_name = name;
      if (document) fallback.payer_document = document;
      if (Object.keys(fallback).length) {
        const { error: e2 } = await supabaseAdmin.from("payments").update(fallback).eq("id", paymentId);
        if (e2) console.warn("[payments] persistPayerInfo fallback skipped:", e2.message);
      }
    }
  } catch (err) {
    console.warn("[payments] persistPayerInfo error:", err);
  }
}

export async function getPaymentByIdempotencyKey(
  organizationId: string,
  environment: Environment,
  idempotencyKey: string
): Promise<Payment | null> {
  const { data } = await supabaseAdmin
    .from("payments")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("environment", environment)
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();
  return (data as Payment) || null;
}

export async function getPayment(
  organizationId: string,
  paymentId: string,
  environment: Environment
): Promise<Payment> {
  const { data, error } = await supabaseAdmin
    .from("payments")
    .select("*")
    .eq("id", paymentId)
    .eq("organization_id", organizationId)
    .eq("environment", environment)
    .maybeSingle();
  if (error || !data) throw new AppError(404, "not_found", "Cobranca nao encontrada.");
  return data as Payment;
}

export async function listPayments(
  organizationId: string,
  environment: Environment,
  options: { limit?: number; starting_after?: string; status?: string } = {}
): Promise<{ data: Payment[]; has_more: boolean }> {
  const limit = Math.min(options.limit || 20, 100);
  let query = supabaseAdmin
    .from("payments")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("environment", environment)
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (options.status) query = query.eq("status", options.status);
  const { data, error } = await query;
  if (error) throw new AppError(500, "api_error", "Nao foi possivel carregar as cobrancas.");
  const hasMore = (data?.length || 0) > limit;
  return { data: ((data || []) as Payment[]).slice(0, limit), has_more: hasMore };
}

export async function cancelPayment(
  organizationId: string,
  paymentId: string,
  environment: Environment
): Promise<Payment> {
  const payment = await getPayment(organizationId, paymentId, environment);
  if (!["pending", "processing"].includes(payment.status)) {
    throw new AppError(400, "invalid_request", "So e possivel cancelar uma cobranca que ainda esta pendente.");
  }
  const { data, error } = await supabaseAdmin
    .from("payments")
    .update({ status: "canceled", canceled_at: new Date().toISOString() })
    .eq("id", paymentId)
    .eq("organization_id", organizationId)
    .eq("environment", environment)
    .select()
    .single();
  if (error || !data) throw new AppError(500, "api_error", "Nao foi possivel cancelar a cobranca.");
  return data as Payment;
}

export async function createRefund(
  _organizationId: string,
  _paymentId: string,
  _environment: Environment,
  _input: CreateRefundInput
): Promise<unknown> {
  throw new AppError(501, "provider_error", "Reembolso temporariamente indisponivel; restaure payments-queries completo.");
}

export async function getPaymentByProviderReference(reference: {
  txid?: string | null;
  externalId?: string | null;
}): Promise<Payment | null> {
  if (reference.txid) {
    const { data } = await supabaseAdmin.from("payments").select("*").eq("provider_txid", reference.txid).maybeSingle();
    if (data) return data as Payment;
  }
  if (reference.externalId) {
    const { data } = await supabaseAdmin.from("payments").select("*").eq("provider_external_id", reference.externalId).maybeSingle();
    if (data) return data as Payment;
  }
  return null;
}

export async function getPaymentByProviderTxid(txid: string): Promise<Payment | null> {
  return getPaymentByProviderReference({ txid });
}

export async function markPixPaymentSucceeded(
  payment: Payment,
  payer?: PayerInfo | null
): Promise<Payment> {
  await persistPayerInfo(payment.id, payer);
  const { data: updated, error } = await supabaseAdmin.rpc("fluxpay_confirm_pix_payment", {
    p_payment_id: payment.id,
    p_organization_id: payment.organization_id,
    p_environment: payment.environment,
  });
  if (error || !updated) {
    const detail = (error && (error as { message?: string }).message) || "RPC empty";
    console.error("Falha ao confirmar PIX:", { paymentId: payment.id, error });
    throw new Error(`pix_confirmation_failed: ${detail}`);
  }
  const confirmed = (Array.isArray(updated) ? updated[0] : updated) as Payment;
  await persistPayerInfo(payment.id, payer);
  try {
    const { notifyAfterPixConfirmed } = await import("./payments-queries-notify.js");
    notifyAfterPixConfirmed(confirmed || payment);
  } catch (err) {
    console.error("[push] markPixPaymentSucceeded notify:", err);
  }
  return confirmed || payment;
}

export async function simulateSandboxPayment(
  organizationId: string,
  paymentId: string
): Promise<Payment> {
  const payment = await getPayment(organizationId, paymentId, "test");
  if (payment.environment !== "test" || payment.provider !== "sandbox") {
    throw new AppError(404, "not_found", "Recurso nao encontrado.");
  }
  if (payment.status === "succeeded") return payment;
  if (payment.status !== "pending") {
    throw new AppError(409, "invalid_request", "Esta cobranca nao esta mais pendente.");
  }
  await markPixPaymentSucceeded(payment, { name: "Pagador Sandbox", document: null });
  return getPayment(organizationId, paymentId, "test");
}

export async function markPixPaymentFailedOrExpired(
  payment: Payment,
  status: "failed" | "expired"
): Promise<void> {
  const nowIso = new Date().toISOString();
  await supabaseAdmin
    .from("payments")
    .update({
      status,
      failed_at: status === "failed" ? nowIso : null,
      expired_at: status === "expired" ? nowIso : null,
    })
    .eq("id", payment.id);
}

export async function reconcileOrphanPixCharges(): Promise<{
  checked: number;
  confirmed: number;
  attached: number;
  failed: number;
}> {
  return { checked: 0, confirmed: 0, attached: 0, failed: 0 };
}

export async function reprocessUnmatchedProviderEvents(): Promise<{
  checked: number;
  confirmed: number;
}> {
  return { checked: 0, confirmed: 0 };
}
