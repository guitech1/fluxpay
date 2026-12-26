import { v4 as uuidv4 } from "uuid";
import { supabaseAdmin } from "../config/supabase.js";
import { AppError } from "../middleware/error.js";
import { getOrganizationKyc, isKycObligatory } from "./kyc.js";
import { hasApprovedDocumentKyc } from "./kyc-access.js";

const BUCKET = "kyc-documents";
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

function extFor(mime: string): string {
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  return "jpg";
}

function parseDataUrl(dataUrl: string): { mime: string; buffer: Buffer } {
  const m = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl.trim());
  if (!m) {
    throw new AppError(400, "validation_error", "Imagem invalida. Envie JPEG, PNG ou WebP.");
  }
  const mime = m[1].toLowerCase();
  if (!ALLOWED.has(mime)) {
    throw new AppError(400, "validation_error", "Formato nao permitido. Use JPEG, PNG ou WebP.");
  }
  const buffer = Buffer.from(m[2], "base64");
  if (buffer.length < 100) {
    throw new AppError(400, "validation_error", "Arquivo de imagem muito pequeno.");
  }
  if (buffer.length > MAX_BYTES) {
    throw new AppError(400, "validation_error", "Cada imagem deve ter no maximo 5 MB.");
  }
  return { mime, buffer };
}

async function uploadSide(
  organizationId: string,
  submissionId: string,
  side: "front" | "back" | "selfie",
  dataUrl: string
): Promise<string> {
  const { mime, buffer } = parseDataUrl(dataUrl);
  const path = `${organizationId}/${submissionId}/${side}.${extFor(mime)}`;
  const { error } = await supabaseAdmin.storage.from(BUCKET).upload(path, buffer, {
    contentType: mime,
    upsert: true,
  });
  if (error) {
    console.error("[kyc-documents] upload failed", side, error);
    throw new AppError(500, "api_error", "Nao foi possivel enviar a imagem. Tente novamente.");
  }
  return path;
}

export async function getLatestDocumentSubmission(organizationId: string) {
  const { data } = await supabaseAdmin
    .from("kyc_submissions")
    .select(
      "id, status, rejection_reason, reviewed_at, created_at, files_deleted_at, front_path, back_path, selfie_path"
    )
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function submitKycDocuments(params: {
  organizationId: string;
  userId: string;
  front: string;
  back: string;
  selfie: string;
}) {
  const org = await getOrganizationKyc(params.organizationId);
  if (!isKycObligatory(org)) {
    throw new AppError(400, "invalid_request", "Esta conta nao exige verificacao de identidade.");
  }
  if (await hasApprovedDocumentKyc(params.organizationId)) {
    throw new AppError(409, "conflict", "Esta conta ja possui verificacao documental aprovada.");
  }

  const latest = await getLatestDocumentSubmission(params.organizationId);
  if (latest?.status === "pending") {
    throw new AppError(
      409,
      "conflict",
      "Ja existe uma verificacao em analise. Aguarde a equipe ou fale com o suporte."
    );
  }

  if (latest && (latest.status === "pending" || latest.status === "rejected")) {
    // marca rejeitada anterior como superseded ao reenviar
    if (latest.status === "rejected") {
      await supabaseAdmin
        .from("kyc_submissions")
        .update({ status: "superseded", updated_at: new Date().toISOString() })
        .eq("id", latest.id);
      // tenta apagar arquivos antigos
      const toRemove = [latest.front_path, latest.back_path, latest.selfie_path].filter(
        Boolean
      ) as string[];
      if (toRemove.length) {
        await supabaseAdmin.storage.from(BUCKET).remove(toRemove);
      }
    }
  }

  const submissionId = uuidv4();
  const front_path = await uploadSide(params.organizationId, submissionId, "front", params.front);
  const back_path = await uploadSide(params.organizationId, submissionId, "back", params.back);
  const selfie_path = await uploadSide(
    params.organizationId,
    submissionId,
    "selfie",
    params.selfie
  );

  const { data: row, error } = await supabaseAdmin
    .from("kyc_submissions")
    .insert({
      id: submissionId,
      organization_id: params.organizationId,
      status: "pending",
      front_path,
      back_path,
      selfie_path,
      submitted_by: params.userId,
    })
    .select("id, status, created_at")
    .single();

  if (error || !row) {
    console.error("[kyc-documents] insert failed", error);
    throw new AppError(500, "api_error", "Nao foi possivel registrar o envio.");
  }

  await supabaseAdmin
    .from("organizations")
    .update({
      kyc_status: "pending",
      kyc_rejection_reason: null,
    })
    .eq("id", params.organizationId);

  const organization = await getOrganizationKyc(params.organizationId);
  return { organization, submission: row };
}

export async function listPendingDocumentSubmissions(limit = 50) {
  const { data, error } = await supabaseAdmin
    .from("kyc_submissions")
    .select(
      "id, organization_id, status, created_at, rejection_reason, organizations(id, name, kyc_status, kyc_required)"
    )
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(Math.min(Math.max(limit, 1), 100));

  if (error) {
    console.error("[kyc-documents] list pending", error);
    throw new AppError(500, "api_error", "Nao foi possivel listar envios KYC.");
  }
  return data || [];
}

export async function getDocumentSubmissionForAdmin(submissionId: string) {
  const { data, error } = await supabaseAdmin
    .from("kyc_submissions")
    .select("*")
    .eq("id", submissionId)
    .maybeSingle();

  if (error || !data) {
    throw new AppError(404, "not_found", "Envio KYC nao encontrado.");
  }

  const paths = [data.front_path, data.back_path, data.selfie_path].filter(Boolean) as string[];
  const signed: Record<string, string | null> = {
    front_url: null,
    back_url: null,
    selfie_url: null,
  };

  for (const p of paths) {
    const { data: s } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(p, 60 * 10);
    if (p === data.front_path) signed.front_url = s?.signedUrl ?? null;
    if (p === data.back_path) signed.back_url = s?.signedUrl ?? null;
    if (p === data.selfie_path) signed.selfie_url = s?.signedUrl ?? null;
  }

  const org = await getOrganizationKyc(data.organization_id);
  return { submission: data, organization: org, images: signed };
}

export async function approveDocumentSubmission(params: {
  submissionId: string;
  adminUserId: string;
  note?: string;
}) {
  const { data: sub } = await supabaseAdmin
    .from("kyc_submissions")
    .select("*")
    .eq("id", params.submissionId)
    .maybeSingle();

  if (!sub) throw new AppError(404, "not_found", "Envio KYC nao encontrado.");
  if (sub.status !== "pending") {
    throw new AppError(409, "conflict", "Este envio ja foi analisado.");
  }

  const now = new Date().toISOString();
  await supabaseAdmin
    .from("kyc_submissions")
    .update({
      status: "approved",
      reviewed_at: now,
      reviewed_by: params.adminUserId,
      updated_at: now,
    })
    .eq("id", params.submissionId);

  await supabaseAdmin
    .from("organizations")
    .update({
      kyc_status: "verified",
      kyc_verified_at: now,
      kyc_rejection_reason: null,
      kyc_bypass: false,
      kyc_reviewed_by: params.adminUserId,
      kyc_reviewed_at: now,
    })
    .eq("id", sub.organization_id);

  return getOrganizationKyc(sub.organization_id);
}

export async function rejectDocumentSubmission(params: {
  submissionId: string;
  adminUserId: string;
  reason: string;
}) {
  const { data: sub } = await supabaseAdmin
    .from("kyc_submissions")
    .select("*")
    .eq("id", params.submissionId)
    .maybeSingle();

  if (!sub) throw new AppError(404, "not_found", "Envio KYC nao encontrado.");
  if (sub.status !== "pending") {
    throw new AppError(409, "conflict", "Este envio ja foi analisado.");
  }

  const now = new Date().toISOString();
  await supabaseAdmin
    .from("kyc_submissions")
    .update({
      status: "rejected",
      rejection_reason: params.reason,
      reviewed_at: now,
      reviewed_by: params.adminUserId,
      updated_at: now,
    })
    .eq("id", params.submissionId);

  await supabaseAdmin
    .from("organizations")
    .update({
      kyc_status: "rejected",
      kyc_rejection_reason: params.reason,
      kyc_reviewed_by: params.adminUserId,
      kyc_reviewed_at: now,
    })
    .eq("id", sub.organization_id);

  return getOrganizationKyc(sub.organization_id);
}

/** ADM libera conta sem documentos. */
export async function bypassKyc(params: {
  organizationId: string;
  adminUserId: string;
  reason?: string;
}) {
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from("organizations")
    .update({
      kyc_status: "verified",
      kyc_verified_at: now,
      kyc_rejection_reason: null,
      kyc_bypass: true,
      kyc_bypass_reason: params.reason || "Liberado manualmente pelo administrador",
      kyc_reviewed_by: params.adminUserId,
      kyc_reviewed_at: now,
    })
    .eq("id", params.organizationId)
    .select(
      "id, kyc_required, kyc_bypass, kyc_bypass_reason, kyc_status, kyc_verified_at, kyc_document_type, kyc_document_masked, kyc_rejection_reason"
    )
    .single();

  if (error || !data) {
    throw new AppError(500, "api_error", "Nao foi possivel liberar a conta.");
  }
  return data;
}

/** Apaga arquivos de submissions aprovadas ha mais de N dias. */
export async function purgeApprovedKycFiles(days = 7) {
  const cutoff = new Date(Date.now() - days * 86400000).toISOString();
  const { data } = await supabaseAdmin
    .from("kyc_submissions")
    .select("id, front_path, back_path, selfie_path")
    .eq("status", "approved")
    .is("files_deleted_at", null)
    .lt("reviewed_at", cutoff)
    .limit(100);

  let purged = 0;
  for (const row of data || []) {
    const paths = [row.front_path, row.back_path, row.selfie_path].filter(Boolean) as string[];
    if (paths.length) {
      await supabaseAdmin.storage.from(BUCKET).remove(paths);
    }
    await supabaseAdmin
      .from("kyc_submissions")
      .update({ files_deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", row.id);
    purged += 1;
  }
  return { purged };
}
