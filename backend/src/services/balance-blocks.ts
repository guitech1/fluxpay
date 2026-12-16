import { supabaseAdmin } from "../config/supabase.js";
import type { Environment } from "../types/index.js";

export async function getBlockedBalanceCents(
  organizationId: string,
  environment: Environment
): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("organization_balance_blocks")
    .select("amount_cents")
    .eq("organization_id", organizationId)
    .eq("environment", environment)
    .maybeSingle();

  if (error) {
    console.error("[balance-blocks] get failed:", error.message);
    return 0;
  }
  return Math.max(0, Number(data?.amount_cents || 0));
}

export async function setBlockedBalanceCents(params: {
  organizationId: string;
  environment: Environment;
  amountCents: number;
  adminUserId: string;
}): Promise<{ amount_cents: number }> {
  const amount = Math.max(0, Math.floor(params.amountCents));
  const { data, error } = await supabaseAdmin
    .from("organization_balance_blocks")
    .upsert(
      {
        organization_id: params.organizationId,
        environment: params.environment,
        amount_cents: amount,
        updated_at: new Date().toISOString(),
        updated_by: params.adminUserId,
      },
      { onConflict: "organization_id,environment" }
    )
    .select("amount_cents")
    .single();

  if (error) {
    console.error("[balance-blocks] set failed:", error.message);
    throw error;
  }
  return { amount_cents: Number(data.amount_cents || 0) };
}
