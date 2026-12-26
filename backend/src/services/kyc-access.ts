import { supabaseAdmin } from "../config/supabase.js";

/**
 * Contas antigas (kyc_required=false) e contas liberadas pelo ADM (kyc_bypass)
 * podem operar sem novo envio documental. Contas que exigem KYC precisam de
 * status verified e envio documental aprovado.
 */
export async function hasApprovedDocumentKyc(organizationId: string): Promise<boolean> {
  if (!organizationId) return false;

  const { data: organization, error } = await supabaseAdmin
    .from("organizations")
    .select("kyc_required, kyc_bypass, kyc_status")
    .eq("id", organizationId)
    .maybeSingle();

  if (error || !organization) return false;
  if (organization.kyc_required !== true || organization.kyc_bypass === true) return true;
  if (organization.kyc_status !== "verified") return false;

  const { data: submission, error: submissionError } = await supabaseAdmin
    .from("kyc_submissions")
    .select("id, status")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return !submissionError && submission?.status === "approved";
}
