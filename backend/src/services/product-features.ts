/**
 * Feature flags de produtos PixGate (cartão, boleto, internacional).
 * Fonte: platform_settings.key = product_features
 * Admin libera; sem liberação só platform admin vê no dashboard.
 */
import { supabaseAdmin } from "../config/supabase.js";

export type ProductFeatures = {
  card_charge_enabled: boolean;
  boleto_enabled: boolean;
  international_enabled: boolean;
};

const DEFAULTS: ProductFeatures = {
  card_charge_enabled: false,
  boleto_enabled: false,
  international_enabled: false,
};

let cache: { at: number; value: ProductFeatures } | null = null;
const TTL = 10_000;

export function invalidateProductFeaturesCache(): void {
  cache = null;
}

export async function getProductFeatures(): Promise<ProductFeatures> {
  if (cache && Date.now() - cache.at < TTL) return cache.value;
  try {
    const { data } = await supabaseAdmin
      .from("platform_settings")
      .select("value")
      .eq("key", "product_features")
      .maybeSingle();
    const raw = (data?.value || {}) as Partial<ProductFeatures>;
    const value: ProductFeatures = {
      card_charge_enabled: Boolean(raw.card_charge_enabled),
      boleto_enabled: Boolean(raw.boleto_enabled),
      international_enabled: Boolean(raw.international_enabled),
    };
    cache = { at: Date.now(), value };
    return value;
  } catch {
    return { ...DEFAULTS };
  }
}

export async function setProductFeatures(
  patch: Partial<ProductFeatures>
): Promise<ProductFeatures> {
  const current = await getProductFeatures();
  const next: ProductFeatures = {
    card_charge_enabled:
      typeof patch.card_charge_enabled === "boolean"
        ? patch.card_charge_enabled
        : current.card_charge_enabled,
    boleto_enabled:
      typeof patch.boleto_enabled === "boolean"
        ? patch.boleto_enabled
        : current.boleto_enabled,
    international_enabled:
      typeof patch.international_enabled === "boolean"
        ? patch.international_enabled
        : current.international_enabled,
  };
  await supabaseAdmin.from("platform_settings").upsert(
    {
      key: "product_features",
      value: next,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
  invalidateProductFeaturesCache();
  return next;
}

/** Pode usar o produto? liberado globalmente OU usuário é platform admin. */
export function canAccessProduct(
  enabled: boolean,
  isPlatformAdmin: boolean
): boolean {
  return enabled || isPlatformAdmin;
}
