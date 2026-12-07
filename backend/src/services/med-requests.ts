import { supabaseAdmin } from "../config/supabase.js";
import { AppError } from "../middleware/error.js";
import type { Environment } from "../types/index.js";

export type MedReason = "fraud" | "wrong_amount" | "no_agreement";

export const MED_REASON_LABELS: Record<MedReason, string> = {
  fraud: "Fraude",
  wrong_amount: "Valor enviado errado",
  no_agreement: "Vendedor não entrou em acordo",
};

const CONTESTABLE_STATUSES = ["completed", "processing", "approved", "pending"];

function assertPhone(phone: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 13) {
    throw new AppError(400, "validation_error", "Informe um telefone válido com DDD.");
  }
  return digits;
}

function assertEmail(email: string): string {
  const e = (email || "").trim().toLowerCase();
  if (!e.includes("@") || e.length < 5) {
    throw new AppError(400, "validation_error", "E-mail inválido.");
  }
  return e;
}

export async function createMedRequest(params: {
  organizationId: string;
  environment: Environment;
  withdrawalId: string;
  reason: MedReason;
  phone: string;
  email: string;
  requestedBy: string;
}) {
  if (!(["fraud", "wrong_amount", "no_agreement"] as string[]).includes(params.reason)) {
    throw new AppError(400, "validation_error", "Motivo de contestação inválido.");
  }

  const phone = assertPhone(params.phone);
  const email = assertEmail(params.email);

  // 1) Preferência: RPC SECURITY DEFINER (não depende do cache da tabela no PostgREST)
  const { data: rpcData, error: rpcError } = await supabaseAdmin.rpc("fluxpay_create_med_request", {
    p_organization_id: params.organizationId,
    p_environment: String(params.environment || "live"),
    p_withdrawal_id: params.withdrawalId,
    p_reason: params.reason,
    p_phone: phone,
    p_email: email,
    p_requested_by: params.requestedBy,
  });

  if (!rpcError && rpcData) {
    return rpcData;
  }

  if (rpcError) {
    const msg = rpcError.message || "";
    console.error("[med] rpc failed:", { message: msg, code: (rpcError as { code?: string }).code });

    if (/transacao nao encontrada/i.test(msg)) {
      throw new AppError(404, "not_found", "Transação não encontrada.");
    }
    if (/status nao permite/i.test(msg)) {
      throw new AppError(400, "invalid_request", msg);
    }
    if (/motivo invalido|telefone invalido|email invalido/i.test(msg)) {
      throw new AppError(400, "validation_error", "Dados da solicitação MED inválidos.");
    }
    // Se a função ainda não existe, cai no insert direto abaixo
    const missingFn =
      (rpcError as { code?: string }).code === "PGRST202" ||
      /function .*fluxpay_create_med_request|could not find the function/i.test(msg);
    if (!missingFn) {
      // função existe mas falhou por outro motivo
      throw new AppError(
        500,
        "api_error",
        "Não foi possível registrar a solicitação MED. Confira se a function fluxpay_create_med_request existe no Supabase."
      );
    }
  }

  // 2) Fallback: insert direto na tabela
  const { data: wd, error: wdErr } = await supabaseAdmin
    .from("withdrawal_requests")
    .select("id, organization_id, environment, status, amount, pix_key, created_at")
    .eq("id", params.withdrawalId)
    .eq("organization_id", params.organizationId)
    .eq("environment", params.environment)
    .maybeSingle();

  if (wdErr || !wd) {
    console.error("[med] withdrawal lookup:", wdErr?.message);
    throw new AppError(404, "not_found", "Transação não encontrada.");
  }

  if (!CONTESTABLE_STATUSES.includes(String(wd.status))) {
    throw new AppError(
      400,
      "invalid_request",
      "Só é possível contestar Pix enviados (ou em andamento). Status atual: " + wd.status
    );
  }

  const payload = {
    organization_id: params.organizationId,
    environment: String(params.environment || "live"),
    withdrawal_id: params.withdrawalId,
    reason: params.reason,
    phone,
    email,
    status: "open" as const,
    requested_by: params.requestedBy,
  };

  const { data, error } = await supabaseAdmin.from("med_requests").insert(payload).select("id").maybeSingle();

  if (error || !data) {
    console.error("[med] insert fallback failed:", error?.message, (error as { code?: string })?.code);
    throw new AppError(
      500,
      "api_error",
      "Não foi possível registrar a solicitação MED. Rode no Supabase o SQL da migration 039 (function fluxpay_create_med_request)."
    );
  }

  return { ...payload, id: data.id, created_at: new Date().toISOString() };
}

export async function listMedRequestsForOrg(params: {
  organizationId: string;
  environment: Environment;
  limit?: number;
}) {
  const { data, error } = await supabaseAdmin
    .from("med_requests")
    .select("*")
    .eq("organization_id", params.organizationId)
    .eq("environment", params.environment)
    .order("created_at", { ascending: false })
    .limit(params.limit ?? 50);

  if (error) {
    console.error("[med] list org:", error.message);
    throw new AppError(500, "api_error", "Falha ao listar solicitações MED.");
  }
  return data || [];
}

export async function listAllMedRequests(params?: { status?: string; limit?: number }) {
  let q = supabaseAdmin
    .from("med_requests")
    .select("*, organizations(name)")
    .order("created_at", { ascending: false })
    .limit(params?.limit ?? 80);

  if (params?.status) q = q.eq("status", params.status);

  const { data, error } = await q;
  if (error) {
    console.error("[med] list admin:", error.message);
    throw new AppError(500, "api_error", "Falha ao listar solicitações MED.");
  }
  return data || [];
}

export async function updateMedRequestStatus(params: {
  id: string;
  status: "open" | "in_progress" | "closed";
  adminNotes?: string | null;
}) {
  const { data, error } = await supabaseAdmin
    .from("med_requests")
    .update({
      status: params.status,
      admin_notes: params.adminNotes ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.id)
    .select("*")
    .maybeSingle();

  if (error || !data) {
    throw new AppError(400, "invalid_request", "Não foi possível atualizar a solicitação.");
  }
  return data;
}
