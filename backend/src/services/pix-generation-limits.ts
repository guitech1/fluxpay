/**
 * Limite de valor por cobranca PIX no momento da geracao.
 * - Global: platform_settings key `pix_generation_limit`
 * - Por org: platform_settings key `pix_generation_limit_org:{organizationId}`
 *
 * Ordem: se existir limite da org habilitado, ele prevalece; senao usa o global.
 */
import { supabaseAdmin } from "../config/supabase.js";
import { AppError } from "../middleware/error.js";

export const DEFAULT_PIX_LIMIT_MESSAGE =
  "Limite de geracao de PIX no momento: R$ {limit}. Aguarde e tente novamente em breve.";

export type PixGenerationLimitSettings = {
  enabled: boolean;
  /** Valor maximo da cobranca em centavos (ex.: 5000 = R$ 50,00). */
  max_amount_cents: number;
  message: string;
  updated_at?: string | null;
};

const DEFAULT: PixGenerationLimitSettings = {
  enabled: false,
  max_amount_cents: 0,
  message: DEFAULT_PIX_LIMIT_MESSAGE,
  updated_at: null,
};

const cache = new Map<string, { value: PixGenerationLimitSettings; at: number }>();
const TTL_MS = 10_000;

function formatReais(cents: number): string {
  return (Math.max(0, cents) / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatPixLimitMessage(template: string, maxAmountCents: number): string {
  const limitLabel = formatReais(maxAmountCents);
  const base =
    typeof template === "string" && template.trim()
      ? template.trim()
      : DEFAULT_PIX_LIMIT_MESSAGE;
  if (base.includes("{limit}")) return base.replace(/\{limit\}/g, limitLabel);
  if (!base.toLowerCase().includes("r$") && maxAmountCents > 0) {
    return `${base.replace(/\.?\s*$/, "")} (teto: ${limitLabel}).`;
  }
  return base;
}

function normalize(raw: Partial<PixGenerationLimitSettings> | null | undefined): PixGenerationLimitSettings {
  const max = Number(raw?.max_amount_cents);
  return {
    enabled: Boolean(raw?.enabled),
    max_amount_cents: Number.isFinite(max) && max >= 0 ? Math.floor(max) : 0,
    message:
      typeof raw?.message === "string" && raw.message.trim()
        ? raw.message.trim().slice(0, 280)
        : DEFAULT_PIX_LIMIT_MESSAGE,
    updated_at: typeof raw?.updated_at === "string" ? raw.updated_at : null,
  };
}

async function readSetting(key: string, force = false): Promise<PixGenerationLimitSettings> {
  if (!force) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  }
  const { data } = await supabaseAdmin
    .from("platform_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  const value = normalize((data?.value || {}) as Partial<PixGenerationLimitSettings>);
  cache.set(key, { value, at: Date.now() });
  return value;
}

async function writeSetting(key: string, next: PixGenerationLimitSettings): Promise<PixGenerationLimitSettings> {
  const { data, error } = await supabaseAdmin
    .from("platform_settings")
    .upsert({ key, value: next }, { onConflict: "key" })
    .select("value")
    .single();
  if (error) throw error;
  const value = normalize((data?.value as Partial<PixGenerationLimitSettings>) || next);
  cache.set(key, { value, at: Date.now() });
  return value;
}

export function orgLimitKey(organizationId: string): string {
  return `pix_generation_limit_org:${organizationId}`;
}

export async function getGlobalPixGenerationLimit(force = false): Promise<PixGenerationLimitSettings> {
  return readSetting("pix_generation_limit", force);
}

export async function getOrgPixGenerationLimit(
  organizationId: string,
  force = false
): Promise<PixGenerationLimitSettings> {
  return readSetting(orgLimitKey(organizationId), force);
}

export async function getEffectivePixGenerationLimit(
  organizationId: string
): Promise<{ source: "org" | "global" | "none"; settings: PixGenerationLimitSettings }> {
  const org = await getOrgPixGenerationLimit(organizationId);
  if (org.enabled) return { source: "org", settings: org };
  const global = await getGlobalPixGenerationLimit();
  if (global.enabled) return { source: "global", settings: global };
  return { source: "none", settings: DEFAULT };
}

export async function setGlobalPixGenerationLimit(params: {
  enabled: boolean;
  max_amount_cents: number;
  message?: string;
}): Promise<PixGenerationLimitSettings> {
  const before = await getGlobalPixGenerationLimit(true);
  const next: PixGenerationLimitSettings = {
    enabled: params.enabled,
    max_amount_cents: Math.max(0, Math.floor(Number(params.max_amount_cents) || 0)),
    message:
      (params.message && params.message.trim()) ||
      before.message ||
      DEFAULT_PIX_LIMIT_MESSAGE,
    updated_at: new Date().toISOString(),
  };
  return writeSetting("pix_generation_limit", next);
}

export async function setOrgPixGenerationLimit(params: {
  organizationId: string;
  enabled: boolean;
  max_amount_cents: number;
  message?: string;
}): Promise<PixGenerationLimitSettings> {
  const before = await getOrgPixGenerationLimit(params.organizationId, true);
  const next: PixGenerationLimitSettings = {
    enabled: params.enabled,
    max_amount_cents: Math.max(0, Math.floor(Number(params.max_amount_cents) || 0)),
    message:
      (params.message && params.message.trim()) ||
      before.message ||
      DEFAULT_PIX_LIMIT_MESSAGE,
    updated_at: new Date().toISOString(),
  };
  return writeSetting(orgLimitKey(params.organizationId), next);
}

export async function assertPixGenerationAllowed(
  organizationId: string,
  amountCents: number,
  paymentType: string
): Promise<void> {
  if (paymentType !== "pix") return;

  const { settings } = await getEffectivePixGenerationLimit(organizationId);
  if (!settings.enabled) return;

  const max = settings.max_amount_cents;
  if (amountCents <= max) return;

  const message = formatPixLimitMessage(settings.message, max);
  throw new AppError(403, "pix_generation_limit", message);
}
