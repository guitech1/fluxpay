import { supabaseAdmin } from "../config/supabase.js";
import { AppError } from "../middleware/error.js";
import type { Environment } from "../types/index.js";
import { WITHDRAWAL_FEE_CENTS, WITHDRAWAL_MIN_CENTS } from "./withdrawal-fee.js";
import { getRequiresManualWithdrawalApproval } from "./withdrawal-approval.js";
import { createWithdrawalWithFailover } from "./withdrawal-provider-failover.js";
import { assertWithdrawalsAllowed } from "./payout-controls.js";
import {
  executeSmokeSubaccountWithdrawal,
  isSmokeSubaccountWithdrawal,
} from "./smoke-subaccount-withdrawals.js";

export type WithdrawalStatus =
  | "pending"
  | "approved"
  | "processing"
  | "completed"
  | "rejected"
  | "failed";

export type PixKeyType = "cpf" | "cnpj" | "email" | "phone" | "random" | "qrc";

export interface WithdrawalRequest {
  id: string;
  organization_id: string;
  environment: Environment;
  amount: number;
  fee: number;
  net: number;
  currency: string;
  pix_key: string;
  pix_key_type: PixKeyType;
  status: WithdrawalStatus;
  requested_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  failed_at: string | null;
  correlation_id: string | null;
  provider_reference: string | null;
  failure_reason: string | null;
  balance_transaction_id: string | null;
  created_at: string;
  updated_at: string;
  e2e_id?: string | null;
  provider_response?: unknown;
  metadata?: unknown;
  provider?: string | null;
}

export function mapWithdrawalRow(row: any): WithdrawalRequest {
  const providerRef = row.provider_reference ?? row.provider_withdrawal_id ?? null;
  let e2e: string | null = row.e2e_id ?? row.gateway_e2eid ?? null;
  if (!e2e && typeof providerRef === "string" && providerRef.includes("|")) {
    const parts = providerRef.split("|");
    if (parts[1]) e2e = parts[1];
  }
  return {
    ...row,
    fee: Number(row.fee ?? row.fee_amount ?? 0),
    net: Number(row.net ?? row.net_amount ?? 0),
    approved_by: row.approved_by ?? row.reviewed_by ?? null,
    approved_at: row.approved_at ?? row.reviewed_at ?? null,
    provider_reference: providerRef,
    e2e_id: e2e,
    provider_response: row.provider_response ?? null,
    metadata: row.metadata ?? null,
    provider: row.provider ?? null,
  } as WithdrawalRequest;
}

/** Alias usado pelo módulo de subconta Smoke. */
export const mapWithdrawalRowForSmoke = mapWithdrawalRow;

const MIN_WITHDRAWAL_CENTS = WITHDRAWAL_MIN_CENTS;

async function recordWithdrawalDecision(params: {
  withdrawalId: string;
  organizationId: string;
  action: "approve" | "reject" | "process" | "fail";
  actorId?: string | null;
  reason?: string | null;
  stateBefore: string;
  stateAfter: string;
}): Promise<void> {
  try {
    await supabaseAdmin.from("withdrawal_decision_audit").insert({
      withdrawal_id: params.withdrawalId,
      organization_id: params.organizationId,
      action: params.action,
      actor_id: params.actorId ?? null,
      reason: params.reason ?? null,
      state_before: params.stateBefore,
      state_after: params.stateAfter,
    });
  } catch (err) {
    console.error("[withdrawals] audit failed:", err);
  }
}

function maskPixKey(key: string, type: PixKeyType): string {
  const t = (key || "").trim();
  if (type === "email") {
    const [user, domain] = t.split("@");
    if (!domain) return "***";
    return `${(user || "").slice(0, 2)}***@${domain}`;
  }
  if (type === "phone" || type === "cpf" || type === "cnpj") {
    const digits = t.replace(/\D/g, "");
    if (digits.length < 4) return "***";
    return `***${digits.slice(-4)}`;
  }
  if (type === "qrc") {
    if (t.length <= 24) return "***";
    return `${t.slice(0, 12)}…${t.slice(-8)}`;
  }
  if (key.length <= 8) return "***";
  return `${key.slice(0, 4)}…${key.slice(-4)}`;
}

function assertPixKey(type: PixKeyType, key: string): void {
  const t = (key || "").trim();
  if (!t) throw new AppError(400, "validation_error", "Informe a chave Pix.");
  if (type === "email" && !t.includes("@")) {
    throw new AppError(400, "validation_error", "E-mail Pix invalido.");
  }
  if (type === "cpf" && t.replace(/\D/g, "").length !== 11) {
    throw new AppError(400, "validation_error", "CPF Pix invalido.");
  }
  if (type === "cnpj" && t.replace(/\D/g, "").length !== 14) {
    throw new AppError(400, "validation_error", "CNPJ Pix invalido.");
  }
}

async function failWithdrawalAndRefundBalance(params: {
  withdrawal: WithdrawalRequest;
  reason: string;
  actorId?: string | null;
  attemptLog?: unknown;
}): Promise<WithdrawalRequest> {
  const w = params.withdrawal;
  const now = new Date().toISOString();
  const smokeSub = isSmokeSubaccountWithdrawal(w);

  // Subconta Smoke: saldo nunca saiu do ledger FluxPay — não estorna.
  if (!smokeSub) {
    const { error: balErr } = await supabaseAdmin.from("balance_transactions").insert({
      organization_id: w.organization_id,
      environment: w.environment,
      type: "adjustment",
      amount: w.amount,
      currency: w.currency || "BRL",
      net: w.amount,
      fee: 0,
      description: `ERRO no saque — estorno (${String(w.id).slice(0, 8)})`,
      available_on: now,
    });

    if (balErr) {
      console.error("[withdrawals] refund apos failover falhou:", balErr);
    }
  }

  const { data: updated, error: upErr } = await supabaseAdmin
    .from("withdrawal_requests")
    .update({
      status: "failed",
      failure_reason: params.reason.slice(0, 500),
      failed_at: now,
      provider_response: params.attemptLog
        ? {
            ...(typeof w.provider_response === "object" && w.provider_response
              ? w.provider_response
              : {}),
            failover: true,
            attempts: params.attemptLog,
          }
        : {
            ...(typeof w.provider_response === "object" && w.provider_response
              ? w.provider_response
              : {}),
            failover: true,
          },
    })
    .eq("id", w.id)
    .in("status", ["processing", "approved"])
    .select("*")
    .maybeSingle();

  if (upErr) {
    console.error("[withdrawals] update failed apos refund:", upErr);
  }

  await recordWithdrawalDecision({
    withdrawalId: w.id,
    organizationId: w.organization_id,
    action: "fail",
    actorId: params.actorId ?? null,
    reason: params.reason.slice(0, 500),
    stateBefore: w.status,
    stateAfter: "failed",
  });

  if (updated) return mapWithdrawalRow(updated);

  const again = await getWithdrawal(w.organization_id, w.environment, w.id);
  return again;
}

export async function requestWithdrawal(params: {
  organizationId: string;
  environment: Environment;
  amountCents: number;
  pixKey: string;
  pixKeyType: PixKeyType;
  requestedBy: string;
  correlationId?: string;
}): Promise<WithdrawalRequest> {
  await assertWithdrawalsAllowed();

  if (params.environment !== "live") {
    throw new AppError(400, "invalid_request", "Saques so estao disponiveis em producao.");
  }
  if (!Number.isFinite(params.amountCents) || params.amountCents < MIN_WITHDRAWAL_CENTS) {
    throw new AppError(
      400,
      "validation_error",
      `Valor minimo de saque: R$ ${(MIN_WITHDRAWAL_CENTS / 100).toFixed(2).replace(".", ",")}.`
    );
  }
  assertPixKey(params.pixKeyType, params.pixKey);

  const fee = WITHDRAWAL_FEE_CENTS;
  const net = params.amountCents;
  // Fee-on-top: amount reservado no ledger = valor a receber + taxa
  const total = net + fee;

  if (!params.correlationId) {
    throw new AppError(400, "validation_error", "correlation_id e obrigatorio para o saque.");
  }

  // Assinatura real do RPC (migrations 025/028):
  // p_user_id, p_amount, p_fee_amount, p_net_amount, p_correlation_id, p_description
  const { data, error } = await supabaseAdmin.rpc("fluxpay_create_withdrawal_request", {
    p_organization_id: params.organizationId,
    p_environment: params.environment,
    p_user_id: params.requestedBy,
    p_amount: total,
    p_fee_amount: fee,
    p_net_amount: net,
    p_pix_key: params.pixKey.trim(),
    p_pix_key_type: params.pixKeyType,
    p_correlation_id: params.correlationId,
    p_description: `Saque Pix (${params.pixKeyType})`,
  });

  if (error) {
    const msg = (error.message || "").toLowerCase();
    console.error("[withdrawals] atomic reservation failed:", {
      message: error.message,
      code: error.code,
      details: (error as { details?: string }).details,
      hint: (error as { hint?: string }).hint,
    });
    if (msg.includes("insufficient") || msg.includes("saldo") || msg.includes("balance")) {
      throw new AppError(400, "insufficient_balance", "Saldo insuficiente para este saque.");
    }
    if (msg.includes("correlation_id is required")) {
      throw new AppError(400, "validation_error", "Falha de idempotencia no saque. Tente novamente.");
    }
    if (msg.includes("invalid withdrawal amounts") || msg.includes("must equal net")) {
      throw new AppError(400, "validation_error", "Valores de saque invalidos. Recarregue e tente de novo.");
    }
    throw new AppError(500, "api_error", "Nao foi possivel reservar o saque. Tente novamente.");
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new AppError(500, "api_error", "Resposta vazia ao criar pedido de saque.");
  }

  let withdrawal = mapWithdrawalRow(row);
  const requiresManual = await getRequiresManualWithdrawalApproval(params.organizationId);

  if (!requiresManual && withdrawal.status === "pending") {
    try {
      withdrawal = await approveAndExecuteWithdrawal({
        withdrawalId: withdrawal.id,
        adminUserId: params.requestedBy,
        note: "auto_execute: requires_manual_withdrawal_approval=false",
      });
    } catch (err) {
      console.error("[withdrawals] auto-execute failed:", {
        withdrawalId: withdrawal.id,
        err: err instanceof Error ? err.message : err,
      });
      try {
        withdrawal = await getWithdrawal(
          params.organizationId,
          params.environment,
          withdrawal.id
        );
      } catch {
        /* keep */
      }
      if (withdrawal.status === "failed" && err instanceof AppError) {
        throw err;
      }
    }
  }

  return withdrawal;
}

export async function getWithdrawalByCorrelation(
  organizationId: string,
  environment: Environment,
  correlationId: string
): Promise<WithdrawalRequest | null> {
  const { data } = await supabaseAdmin
    .from("withdrawal_requests")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("environment", environment)
    .eq("correlation_id", correlationId)
    .maybeSingle();
  return data ? mapWithdrawalRow(data) : null;
}

export async function getWithdrawal(
  organizationId: string,
  environment: Environment,
  id: string
): Promise<WithdrawalRequest> {
  const { data, error } = await supabaseAdmin
    .from("withdrawal_requests")
    .select("*")
    .eq("id", id)
    .eq("organization_id", organizationId)
    .eq("environment", environment)
    .maybeSingle();

  if (error || !data) throw new AppError(404, "not_found", "Pedido de saque nao encontrado.");
  return mapWithdrawalRow(data);
}

export async function listWithdrawals(
  organizationId: string,
  environment: Environment,
  options: { status?: string; limit?: number } | number = 30
): Promise<{ data: WithdrawalRequest[]; has_more: boolean }> {
  const limit = typeof options === "number" ? options : (options.limit ?? 30);
  const statusFilter = typeof options === "object" ? options.status : undefined;

  let q = supabaseAdmin
    .from("withdrawal_requests")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("environment", environment)
    .order("created_at", { ascending: false })
    .limit(limit + 1);

  if (statusFilter) q = q.eq("status", statusFilter);

  const { data } = await q;
  const rows = (data || []).map(mapWithdrawalRow);
  return { data: rows.slice(0, limit), has_more: rows.length > limit };
}

export async function listAllWithdrawals(options: {
  status?: string;
  organizationId?: string;
  limit?: number;
}): Promise<WithdrawalRequest[]> {
  let q = supabaseAdmin
    .from("withdrawal_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(options.limit ?? 50);
  if (options.status) q = q.eq("status", options.status);
  if (options.organizationId) q = q.eq("organization_id", options.organizationId);
  const { data } = await q;
  return (data || []).map(mapWithdrawalRow);
}

export async function rejectWithdrawal(params: {
  withdrawalId: string;
  adminUserId: string;
  reason: string;
}): Promise<WithdrawalRequest> {
  const { data: existing } = await supabaseAdmin
    .from("withdrawal_requests")
    .select("*")
    .eq("id", params.withdrawalId)
    .maybeSingle();

  if (existing && isSmokeSubaccountWithdrawal(mapWithdrawalRow(existing))) {
    // Sem reserva no ledger FluxPay — só marca rejeitado.
    const { data, error } = await supabaseAdmin
      .from("withdrawal_requests")
      .update({
        status: "rejected",
        rejection_reason: params.reason,
        rejected_at: new Date().toISOString(),
        reviewed_by: params.adminUserId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", params.withdrawalId)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();

    if (error || !data) {
      throw new AppError(400, "invalid_request", "Nao foi possivel rejeitar o saque da subconta.");
    }
    return mapWithdrawalRow(data);
  }

  const { data, error } = await supabaseAdmin.rpc("fluxpay_reject_withdrawal", {
    p_withdrawal_id: params.withdrawalId,
    p_admin_user_id: params.adminUserId,
    p_reason: params.reason,
  });

  if (error) {
    console.error("[withdrawals] atomic rejection failed:", error);
    throw new AppError(400, "invalid_request", error.message || "Nao foi possivel rejeitar o saque.");
  }
  const row = Array.isArray(data) ? data[0] : data;
  return mapWithdrawalRow(row);
}

export async function approveAndExecuteWithdrawal(params: {
  withdrawalId: string;
  adminUserId: string;
  note?: string;
}): Promise<WithdrawalRequest> {
  await assertWithdrawalsAllowed();

  const { data: row, error } = await supabaseAdmin
    .from("withdrawal_requests")
    .select("*")
    .eq("id", params.withdrawalId)
    .maybeSingle();

  if (error || !row) throw new AppError(404, "not_found", "Pedido de saque nao encontrado.");
  let w = mapWithdrawalRow(row);

  if (w.status !== "pending" && w.status !== "approved") {
    throw new AppError(
      400,
      "invalid_request",
      `Pedido nao pode ser enviado ao adquirente no status atual (${w.status}).`
    );
  }

  if (!Number.isFinite(w.net) || w.net <= 0) {
    throw new AppError(
      500,
      "api_error",
      "Pedido de saque sem valor liquido valido; reconcilie antes de enviar ao adquirente."
    );
  }

  const stateBeforeApprove = w.status;

  if (w.status === "pending") {
    const { data: approved, error: approveError } = await supabaseAdmin
      .from("withdrawal_requests")
      .update({
        status: "approved",
        approved_by: params.adminUserId,
        approved_at: new Date().toISOString(),
        reviewed_by: params.adminUserId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", w.id)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();

    if (approveError || !approved) {
      throw new AppError(
        409,
        "conflict",
        "O pedido de saque foi alterado por outra operação. Atualize o estado antes de tentar novamente."
      );
    }
    w = mapWithdrawalRow(approved);
  }

  // Subconta Smoke: não usa failover de adquirentes do ledger.
  if (isSmokeSubaccountWithdrawal(w)) {
    const { data: claimed, error: claimError } = await supabaseAdmin
      .from("withdrawal_requests")
      .update({ status: "processing" })
      .eq("id", w.id)
      .eq("status", "approved")
      .select("*")
      .maybeSingle();

    if (claimError || !claimed) {
      throw new AppError(409, "conflict", "O pedido de saque já foi assumido por outra operação.");
    }
    w = mapWithdrawalRow(claimed);

    await recordWithdrawalDecision({
      withdrawalId: w.id,
      organizationId: w.organization_id,
      action: "approve",
      actorId: params.adminUserId,
      reason: params.note ?? null,
      stateBefore: stateBeforeApprove,
      stateAfter: "processing",
    });

    try {
      return await executeSmokeSubaccountWithdrawal(w);
    } catch (err) {
      await failWithdrawalAndRefundBalance({
        withdrawal: w,
        reason: err instanceof Error ? err.message : "smoke_subaccount_failed",
        actorId: params.adminUserId,
      });
      throw err instanceof AppError
        ? err
        : new AppError(502, "provider_error", "ERRO no saque da subconta Smoke.");
    }
  }

  const { data: claimed, error: claimError } = await supabaseAdmin
    .from("withdrawal_requests")
    .update({ status: "processing" })
    .eq("id", w.id)
    .eq("status", "approved")
    .select("*")
    .maybeSingle();

  if (claimError || !claimed) {
    throw new AppError(
      409,
      "conflict",
      "O pedido de saque já foi assumido por outra operação ou precisa de reconciliação."
    );
  }
  w = mapWithdrawalRow(claimed);

  await recordWithdrawalDecision({
    withdrawalId: w.id,
    organizationId: w.organization_id,
    action: "approve",
    actorId: params.adminUserId,
    reason: params.note ?? null,
    stateBefore: stateBeforeApprove,
    stateAfter: "processing",
  });

  const providerResult = await createWithdrawalWithFailover({
    amountCents: w.net,
    pixKey: w.pix_key,
    pixKeyType: w.pix_key_type,
    description: `FluxPay saque ${String(w.id).slice(0, 8)}`,
  });

  if (!providerResult.success) {
    await failWithdrawalAndRefundBalance({
      withdrawal: w,
      reason: providerResult.errorMessage,
      actorId: params.adminUserId,
      attemptLog: providerResult.attemptLog,
    });
    throw new AppError(
      502,
      "provider_error",
      "ERRO no saque: nenhuma adquirente concluiu a transferência. O dinheiro voltou para a carteira."
    );
  }

  const finalStatus = providerResult.status === "completed" ? "completed" : "processing";
  const providerId = providerResult.id || null;
  const providerRef =
    providerResult.e2eId && providerId
      ? `${providerId}|${providerResult.e2eId}`
      : providerId;
  const feeCents = providerResult.feeCents;

  const { data: updated, error: upErr } = await supabaseAdmin
    .from("withdrawal_requests")
    .update({
      status: finalStatus,
      provider_reference: providerRef,
      fee: typeof feeCents === "number" ? feeCents : w.fee,
      failure_reason: null,
      failed_at: null,
      provider_response: {
        acquirer: providerResult.providerId,
        failover_attempts: providerResult.attemptLog,
        raw: providerResult.rawResponse,
      },
    })
    .eq("id", w.id)
    .select("*")
    .single();

  if (upErr || !updated) {
    console.error("[withdrawals] update pos-provider falhou:", upErr);
    throw new AppError(
      500,
      "api_error",
      "Saque enviado ao adquirente, mas falhou ao registrar o status. Consulte o historico antes de retentar."
    );
  }

  return mapWithdrawalRow(updated);
}

export function publicWithdrawalView(w: WithdrawalRequest) {
  const providerRef = w.provider_reference;
  let cleanProviderRef = providerRef;
  let e2e = w.e2e_id ?? null;
  if (providerRef && providerRef.includes("|")) {
    const [idPart, e2ePart] = providerRef.split("|");
    cleanProviderRef = idPart || providerRef;
    if (!e2e && e2ePart) e2e = e2ePart;
  }
  const smoke = isSmokeSubaccountWithdrawal(w);
  return {
    id: w.id,
    amount: w.amount,
    fee_amount: w.fee,
    net_amount: w.net,
    currency: w.currency,
    pix_key_masked: maskPixKey(w.pix_key, w.pix_key_type as PixKeyType),
    pix_key_type: w.pix_key_type,
    status: w.status,
    rejection_reason: w.rejection_reason,
    failure_reason: w.failure_reason,
    correlation_id: w.correlation_id,
    provider_reference: cleanProviderRef,
    e2e_id: e2e,
    created_at: w.created_at,
    updated_at: w.updated_at,
    reviewed_at: w.approved_at,
    source: smoke ? "smoke_subaccount" : "ledger",
  };
}
