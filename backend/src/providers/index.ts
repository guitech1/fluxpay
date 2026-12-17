import type { PaymentProvider, Environment } from "../types/index.js";
import { AppError } from "../middleware/error.js";
import { supabaseAdmin } from "../config/supabase.js";
import { sandboxProvider } from "./sandbox.js";
import { nexuspagProvider } from "./nexuspag.js";
import { gothampayProvider } from "./gothampay.js";
import { smokepayProvider } from "./smokepay.js";
import { kavropayProvider } from "./kavropay.js";
import { pixgateProvider } from "./pixgate.js";
import { profanuspayProvider } from "./profanuspay.js";
import type { AcquirerAdapter, AcquirerId, AcquirerConfig, ChargeAttemptResult, CreateChargeContext } from "./types.js";
import { DEFAULT_PRIORITY, filterActiveAcquirers, parseActivePool, type RoutingRow } from "./routing.js";
import { CircuitBreaker, readFailoverEnv } from "./failover-policy.js";
import { makeFailoverEngine } from "./failover-engine.js";

const adapters: Record<string, AcquirerAdapter | PaymentProvider> = {
  sandbox: sandboxProvider as unknown as AcquirerAdapter,
  nexuspag: nexuspagProvider as unknown as AcquirerAdapter,
  profanuspay: profanuspayProvider,
  gothampay: gothampayProvider,
  smokepay: smokepayProvider,
  kavropay: kavropayProvider,
  pixgate: pixgateProvider,
};

let routingCache: { at: number; rows: RoutingRow[] } | null = null;
const ROUTING_TTL_MS = 5_000;
const cfg0 = readFailoverEnv();
const circuitBreaker = new CircuitBreaker(cfg0.circuitThreshold, cfg0.circuitOpenMs);

function asA(p: PaymentProvider | AcquirerAdapter): AcquirerAdapter | null {
  return "id" in p && typeof (p as AcquirerAdapter).isConfigured === "function"
    ? (p as AcquirerAdapter)
    : null;
}

export function isLiveEnabled(): boolean {
  return Boolean(
    process.env.NEXUSPAG_API_KEY ||
      process.env.PROFANUSPAY_API_KEY ||
      process.env.GOTHAMPAY_API_KEY ||
      process.env.SMOKEPAY_API_KEY ||
      process.env.KAVROPAY_API_KEY ||
      process.env.PIXGATE_API_KEY
  );
}

export function invalidateAcquirerRoutingCache(): void {
  routingCache = null;
}

async function loadRoutingRows(): Promise<RoutingRow[]> {
  if (routingCache && Date.now() - routingCache.at < ROUTING_TTL_MS) return routingCache.rows;
  const { data, error } = await supabaseAdmin
    .from("acquirer_cost_config")
    .select("acquirer_id, enabled, priority");
  if (error) {
    console.error("acquirer_cost_config load failed", error.message);
    return routingCache?.rows || [];
  }
  const rows = (data || []) as RoutingRow[];
  routingCache = { at: Date.now(), rows };
  return rows;
}

function isConfiguredId(id: string): boolean {
  if (id === "sandbox") return true;
  return Boolean(asA(adapters[id])?.isConfigured());
}

export async function resolveActiveIds(): Promise<AcquirerId[]> {
  // Respeita exatamente o que o ADM ligou/desligou — NÃO auto-habilita de novo.
  const rows = await loadRoutingRows();
  const pool = parseActivePool(process.env.FLUXPAY_ACTIVE_ACQUIRERS).filter(
    (id) => id in adapters
  );
  const { ordered, excluded } = filterActiveAcquirers({
    pool,
    rows,
    isConfigured: isConfiguredId,
    max: 0,
  });

  // ADM desligou = fica desligada. Sem auto-enable.

  console.info(
    JSON.stringify({
      tag: "acquirer_routing",
      ordered,
      excluded,
      configRows: rows.length,
      pool,
    })
  );
  return ordered;
}

export function getProvider(environment: Environment, preferred?: string): PaymentProvider {
  if (environment === "test") return sandboxProvider;
  const preferredId = (preferred || "").toLowerCase();
  if (preferredId && asA(adapters[preferredId])?.isConfigured()) {
    return adapters[preferredId] as PaymentProvider;
  }
  for (const id of parseActivePool(process.env.FLUXPAY_ACTIVE_ACQUIRERS)) {
    if (asA(adapters[id])?.isConfigured()) return adapters[id] as PaymentProvider;
  }
  throw new AppError(503, "provider_unavailable", "Nenhuma adquirente configurada.");
}

export function listProviders() {
  return Object.keys(adapters);
}

export function getAdapter(id: string) {
  return asA(adapters[id] || null);
}

export function listAcquirerConfigs(): AcquirerConfig[] {
  return Object.keys(adapters)
    .filter((id) => id !== "sandbox")
    .map((id) => {
      const a = asA(adapters[id]);
      return {
        id: id as AcquirerId,
        configured: Boolean(a?.isConfigured()),
        priority: DEFAULT_PRIORITY[id] ?? 100,
      };
    });
}

export async function selectProviderForCharge(
  environment: Environment,
  preferred?: string
): Promise<{ provider: PaymentProvider; id: string }> {
  if (environment === "test") return { provider: sandboxProvider, id: "sandbox" };
  const ordered = await resolveActiveIds();
  if (preferred && ordered.includes(preferred as AcquirerId)) {
    const p = adapters[preferred] as PaymentProvider;
    return { provider: p, id: preferred };
  }
  if (!ordered.length) throw new AppError(503, "provider_unavailable", "Nenhuma adquirente ativa.");
  const id = ordered[0];
  return { provider: adapters[id] as PaymentProvider, id };
}

export async function createChargeWithFailover(
  ctx: CreateChargeContext,
  environment: Environment
): Promise<ChargeAttemptResult> {
  if (environment === "test") {
    const r = await (sandboxProvider as any).createPayment?.(ctx);
    return r;
  }
  const ordered = await resolveActiveIds();
  if (!ordered.length) {
    throw new AppError(503, "provider_unavailable", "Nenhuma adquirente ativa.");
  }
  const engine = makeFailoverEngine({
    ordered,
    adapters: adapters as Record<string, AcquirerAdapter>,
    circuitBreaker,
    cfg: readFailoverEnv(),
  });
  return engine.createCharge(ctx);
}

export type { AttemptLogEntry } from "./failover-engine.js";
export {
  sandboxProvider,
  nexuspagProvider,
  gothampayProvider,
  smokepayProvider,
  kavropayProvider,
  profanuspayProvider,
  pixgateProvider,
};
export type { AcquirerId, AcquirerConfig, ChargeAttemptResult, CreateChargeContext };
