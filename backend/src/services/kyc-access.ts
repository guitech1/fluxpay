import { supabaseAdmin } from "../config/supabase.js";

/**
 * Fonte unica de autorizacao: status da organizacao verificado E um envio
 * documental aprovado. KYC legado/PIX e flags de bypass nao liberam operacoes.
 */
export async function hasApprovedDocumentKyc(organizationId: string): Promise<boolean> {
  if (!organizationId) return false;

  const { data: organization, error: organizationError } = await supabaseAdmin
    .from("organizations")
    .select("kyc_status")
    .eq("id", organizationId)
    .maybeSingle();

  if (organizationError || !organization || organization.kyc_status !== "verified") {
    return false;
  }

  const { data: submission, error: submissionError } = await supabaseAdmin
    .from("kyc_submissions")
    .select("id, status")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return !submissionError && submission?.status === "approved";
}
