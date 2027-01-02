/**
 * Manutenção só da Carteira Digital.
 * platform_settings key: digital_wallet_maintenance
 */
import { supabaseAdmin } from "../config/supabase.js";
import { AppError } from "../middleware/error.js";

export const DIGITAL_WALLET_MAINTENANCE_MESSAGE = "Carteira digital em manutenção.";

export type DigitalWalletMaintenanceSettings = {
  enabled: boolean;
  message: string;
  updated_at?: string | null;
};

const DEFAULT: DigitalWalletMaintenanceSettings = {
  enabled: false,
  message: DIGITAL_WALLET_MAINTENANCE_MESSAGE,
  updated_at: null,
};

let cached: { value: DigitalWalletMaintenanceSettings; at: number } | null = null;
const TTL_MS = 10_000;

export async function getDigitalWalletMaintenanceSettings(
  force = false
): Promise<DigitalWalletMaintenanceSettings> {
  if (!force && cached && Date.now() - cached.at < TTL_MS) return cached.value;

  const { data } = await supabaseAdmin
    .from("platform_settings")
    .select("value")
    .eq("key", "digital_wallet_maintenance")
    .maybeSingle();

  const raw = (data?.value || {}) as Partial<DigitalWalletMaintenanceSettings>;
  const value: DigitalWalletMaintenanceSettings = {
    enabled: Boolean(raw.enabled),
    message:
      typeof raw.message === "string" && raw.message.trim()
        ? raw.message.trim().slice(0, 200)
        : DIGITAL_WALLET_MAINTENANCE_MESSAGE,
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : null,
  };
  cached = { value, at: Date.now() };
  return value;
}

export function invalidateDigitalWalletMaintenanceCache(): void {
  cached = null;
}

export async function isDigitalWalletInMaintenance(): Promise<boolean> {
  const s = await getDigitalWalletMaintenanceSettings();
  return s.enabled;
}

/** Bloqueia APIs e fluxos da carteira digital. */
export async function assertDigitalWalletAllowed(): Promise<void> {
  const s = await getDigitalWalletMaintenanceSettings();
  if (s.enabled) {
    throw new AppError(
      503,
      "service_unavailable",
      s.message || DIGITAL_WALLET_MAINTENANCE_MESSAGE
    );
  }
}

export async function setDigitalWalletMaintenance(params: {
  enabled: boolean;
  message?: string;
}): Promise<DigitalWalletMaintenanceSettings> {
  const before = await getDigitalWalletMaintenanceSettings(true);
  const next: DigitalWalletMaintenanceSettings = {
    enabled: params.enabled,
    message:
      (params.message && params.message.trim()) ||
      before.message ||
      DIGITAL_WALLET_MAINTENANCE_MESSAGE,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabaseAdmin
    .from("platform_settings")
    .upsert({ key: "digital_wallet_maintenance", value: next }, { onConflict: "key" })
    .select("value")
    .single();

  if (error) throw error;
  invalidateDigitalWalletMaintenanceCache();
  const value = {
    ...DEFAULT,
    ...((data?.value as Partial<DigitalWalletMaintenanceSettings>) || next),
  };
  cached = { value, at: Date.now() };
  return value;
}
