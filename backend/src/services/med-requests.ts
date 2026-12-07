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

  const { data: wd, error: wdErr } = await supabaseAdmin
    .from("withdrawal_requests")
    .select("id, organization_id, environment, status, amount, net, pix_key, created_at")
    .eq("id", params.withdrawalId)
    .eq("organization_id", params.organizationId)
    .eq("environment", params.environment)
    .maybeSingle();

  if (wdErr || !wd) {
    console.error("[med] withdrawal lookup:", wdErr?.message, {
      withdrawalId: params.withdrawalId,
      organizationId: params.organizationId,
      environment: params.environment,
    });
    throw new AppError(404, "not_found", "Transação não encontrada.");
  }

  if (!CONTESTABLE_STATUSES.includes(String(wd.status))) {
    throw new AppError(
      400,
      "invalid_request",
      "Só é possível contestar Pix enviados (ou em andamento). Status atual: " + wd.status
    );
  }

  const { data, error } = await supabaseAdmin
    .from("med_requests")
    .insert({
      organization_id: params.organizationId,
      environment: params.environment,
      withdrawal_id: params.withdrawalId,
      reason: params.reason,
      phone,
      email,
      status: "open",
      requested_by: params.requestedBy,
    })
    .select("*")
    .single();

  if (error || !data) {
    const code = (error as { code?: string } | null)?.code;
    const msg = error?.message || "";
    console.error("[med] insert:", { code, message: msg, details: (error as { details?: string })?.details });

    // Tabela ainda não criada no Supabase (migration 037)
    if (code === "42P01" || /med_requests/i.test(msg) && /does not exist/i.test(msg)) {
      throw new AppError(
        503,
        "api_error",
        "Serviço MED ainda não está disponível no banco. Peça ao admin para aplicar a migration 037 (med_requests)."
      );
    }
    // FK / referência inválida
    if (code === "23503") {
      throw new AppError(400, "invalid_request", "Transação ou organização inválida para esta solicitação.");
    }
    // Check constraint (reason/status)
    if (code === "23514") {
      throw new AppError(400, "validation_error", "Dados da solicitação MED inválidos.");
    }

    throw new AppError(500, "api_error", "Não foi possível registrar a solicitação MED.");
  }

  return data;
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
