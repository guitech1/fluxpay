/**
 * Agrega MEDs (contestações PIX) de todas as adquirentes configuradas.
 *
 * Nexus-like (NexusPag / Gotham / Smoke / Profanus): GET /api/meds  (docs nexuspag.com/docs)
 * PixGate: postbacks + GET /api/stats/:id (dispute object) + saldo bloqueado.
 * Kavro: fora de escopo (pedido do usuário).
 */

export type AcquirerMedProvider =
  | "nexuspag"
  | "gothampay"
  | "smokepay"
  | "profanuspay"
  | "pixgate";

export type NormalizedMed = {
  provider: AcquirerMedProvider;
  provider_label: string;
  id: string;
  status: string | null;
  amount_cents: number | null;
  amount_raw: number | null;
  currency: string;
  reason: string | null;
  end_to_end_id: string | null;
  transaction_id: string | null;
  opened_at: string | null;
  resolved_at: string | null;
  funds_held: boolean | null;
  result: string | null;
  raw: unknown;
};

export type ProviderMedResult = {
  provider: AcquirerMedProvider;
  label: string;
  configured: boolean;
  ok: boolean;
  error?: string;
  summary?: Record<string, unknown> | null;
  meds: NormalizedMed[];
  latency_ms: number;
};

type NexusCfg = {
  id: Exclude<AcquirerMedProvider, "pixgate">;
  label: string;
  keyEnv: string;
  altKeyEnv?: string;
  baseEnv: string;
  defaultBase: string;
};

const NEXUS_FAMILY: NexusCfg[] = [
  {
    id: "nexuspag",
    label: "NexusPag",
    keyEnv: "NEXUSPAG_API_KEY",
    altKeyEnv: "PROFANUSPAY_API_KEY",
    baseEnv: "NEXUSPAG_BASE_URL",
    defaultBase: "https://nexuspag.com",
  },
  {
    id: "gothampay",
    label: "GothamPay",
    keyEnv: "GOTHAMPAY_API_KEY",
    baseEnv: "GOTHAMPAY_BASE_URL",
    defaultBase: "https://gothampay.com.br",
  },
  {
    id: "smokepay",
    label: "SmokePay",
    keyEnv: "SMOKEPAY_API_KEY",
    baseEnv: "SMOKEPAY_BASE_URL",
    defaultBase: "https://smokepay.com.br",
  },
  {
    id: "profanuspay",
    label: "ProfanusPay",
    keyEnv: "PROFANUSPAY_API_KEY",
    baseEnv: "PROFANUSPAY_BASE_URL",
    defaultBase: "https://nexuspag.com",
  },
];

function envKey(name: string): string | null {
  const v = process.env[name]?.trim();
  return v || null;
}

function resolveKey(cfg: NexusCfg): string | null {
  return envKey(cfg.keyEnv) || (cfg.altKeyEnv ? envKey(cfg.altKeyEnv) : null);
}

function toCents(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  if (Number.isInteger(n) && Math.abs(n) >= 1000) return Math.round(n);
  return Math.round(n * 100);
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const v = obj[k];
    if (v != null && String(v).trim()) return String(v).trim();
  }
  return null;
}

function extractArray(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];
  const o = data as Record<string, unknown>;
  for (const k of ["meds", "data", "items", "results", "disputes", "infractions"]) {
    if (Array.isArray(o[k])) return o[k] as unknown[];
  }
  if (o.data && typeof o.data === "object") {
    const d = o.data as Record<string, unknown>;
    for (const k of ["meds", "items", "results"]) {
      if (Array.isArray(d[k])) return d[k] as unknown[];
    }
  }
  return [];
}

function extractSummary(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  const summaryKeys = [
    "summary",
    "stats",
    "totals",
    "month",
    "taxa",
    "rate",
    "med_rate",
    "meds_count",
    "paid_count",
  ];
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(o)) {
    if (summaryKeys.includes(k) || k.endsWith("_count") || k.endsWith("_rate") || k.endsWith("_total")) {
      out[k] = o[k];
    }
  }
  if (o.summary && typeof o.summary === "object") {
    Object.assign(out, o.summary as object);
  }
  return Object.keys(out).length ? out : null;
}

function normalizeNexusMed(
  provider: AcquirerMedProvider,
  label: string,
  row: unknown
): NormalizedMed | null {
  if (!row || typeof row !== "object") return null;
  const o = row as Record<string, unknown>;
  const id =
    pickString(o, ["id", "med_id", "dispute_id", "infraction_id", "protocol", "protocol_id"]) ||
    pickString(o, ["transaction_id", "payment_id", "txid"]);
  if (!id) return null;

  const amountRaw =
    o.amount ?? o.value ?? o.valor ?? o.disputed_amount ?? o.amount_cents ?? null;

  return {
    provider,
    provider_label: label,
    id: String(id),
    status: pickString(o, ["status", "state", "situation", "resultado", "result"]),
    amount_cents: toCents(amountRaw),
    amount_raw: amountRaw != null && Number.isFinite(Number(amountRaw)) ? Number(amountRaw) : null,
    currency: pickString(o, ["currency", "moeda"]) || "BRL",
    reason: pickString(o, ["reason", "motivo", "description", "details", "cause"]),
    end_to_end_id: pickString(o, [
      "end_to_end_id",
      "end2end",
      "e2e_id",
      "e2eid",
      "gateway_e2eid",
      "original_end_to_end_id",
    ]),
    transaction_id: pickString(o, ["transaction_id", "payment_id", "txid", "pix_id", "charge_id"]),
    opened_at: pickString(o, ["opened_at", "created_at", "data_abertura", "createdAt"]),
    resolved_at: pickString(o, ["resolved_at", "closed_at", "finished_at", "updated_at"]),
    funds_held:
      typeof o.funds_held === "boolean"
        ? o.funds_held
        : typeof o.blocked === "boolean"
          ? o.blocked
          : null,
    result: pickString(o, ["result", "resultado", "outcome", "decision"]),
    raw: row,
  };
}

async function fetchNexusFamilyMeds(cfg: NexusCfg): Promise<ProviderMedResult> {
  const t0 = Date.now();
  const apiKey = resolveKey(cfg);
  if (!apiKey) {
    return {
      provider: cfg.id,
      label: cfg.label,
      configured: false,
      ok: true,
      meds: [],
      latency_ms: Date.now() - t0,
    };
  }

  const base = (envKey(cfg.baseEnv) || cfg.defaultBase).replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/api/meds`, {
      method: "GET",
      headers: {
        "x-api-key": apiKey,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(20_000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        provider: cfg.id,
        label: cfg.label,
        configured: true,
        ok: false,
        error: `HTTP ${res.status}: ${JSON.stringify(data).slice(0, 300)}`,
        meds: [],
        latency_ms: Date.now() - t0,
      };
    }
    const rows = extractArray(data);
    const meds = rows
      .map((r) => normalizeNexusMed(cfg.id, cfg.label, r))
      .filter((m): m is NormalizedMed => Boolean(m));

    return {
      provider: cfg.id,
      label: cfg.label,
      configured: true,
      ok: true,
      summary: extractSummary(data),
      meds,
      latency_ms: Date.now() - t0,
    };
  } catch (err) {
    return {
      provider: cfg.id,
      label: cfg.label,
      configured: true,
      ok: false,
      error: err instanceof Error ? err.message : "erro desconhecido",
      meds: [],
      latency_ms: Date.now() - t0,
    };
  }
}

async function fetchPixgateMeds(): Promise<ProviderMedResult> {
  const t0 = Date.now();
  const apiKey = envKey("PIXGATE_API_KEY");
  if (!apiKey) {
    return {
      provider: "pixgate",
      label: "PixGate",
      configured: false,
      ok: true,
      meds: [],
      latency_ms: Date.now() - t0,
    };
  }

  const base = (envKey("PIXGATE_BASE_URL") || "https://app.pixgateip.com").replace(/\/$/, "");
  const meds: NormalizedMed[] = [];
  const summary: Record<string, unknown> = {};

  try {
    const balRes = await fetch(`${base}/api/getBalance`, {
      headers: { Apikey: apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    const bal = (await balRes.json().catch(() => null)) as Record<string, unknown> | null;
    if (balRes.ok && bal) {
      summary.balance = bal.balance;
      summary.blocked_balance = bal.blocked_balance;
      summary.card_balance = bal.card_balance;
    }
  } catch (err) {
    summary.balance_error = err instanceof Error ? err.message : "balance_failed";
  }

  try {
    const { supabaseAdmin } = await import("../config/supabase.js");
    const { data: disputes } = await supabaseAdmin
      .from("disputes")
      .select(
        "id, payment_id, amount, currency, status, reason, provider_dispute_id, evidence_due_by, created_at, updated_at, metadata"
      )
      .order("created_at", { ascending: false })
      .limit(100);

    for (const d of disputes || []) {
      const meta = (d.metadata || {}) as Record<string, unknown>;
      const providerHint = String(meta.provider || meta.acquirer || "").toLowerCase();
      if (providerHint && providerHint !== "pixgate" && !providerHint.includes("pix")) {
        continue;
      }
      meds.push({
        provider: "pixgate",
        provider_label: "PixGate",
        id: String(d.provider_dispute_id || d.id),
        status: d.status || null,
        amount_cents: d.amount != null ? Number(d.amount) : null,
        amount_raw: d.amount != null ? Number(d.amount) / 100 : null,
        currency: d.currency || "BRL",
        reason: d.reason || null,
        end_to_end_id: (meta.end_to_end_id as string) || (meta.end2end as string) || null,
        transaction_id: d.payment_id || null,
        opened_at: d.created_at || null,
        resolved_at: d.updated_at || null,
        funds_held: d.status === "needs_response" || d.status === "under_review",
        result: null,
        raw: d,
      });
    }

    const { data: payments } = await supabaseAdmin
      .from("payments")
      .select(
        "id, amount, currency, status, provider, provider_payment_id, end_to_end_id, created_at, updated_at, metadata"
      )
      .in("status", ["disputed", "reversed", "chargeback"])
      .order("updated_at", { ascending: false })
      .limit(50);

    const seen = new Set(meds.map((m) => m.transaction_id).filter(Boolean));
    for (const p of payments || []) {
      const prov = String(p.provider || "").toLowerCase();
      if (prov && prov !== "pixgate") continue;
      if (seen.has(p.id)) continue;
      meds.push({
        provider: "pixgate",
        provider_label: "PixGate",
        id: String(p.provider_payment_id || p.id),
        status: p.status || null,
        amount_cents: p.amount != null ? Number(p.amount) : null,
        amount_raw: p.amount != null ? Number(p.amount) / 100 : null,
        currency: p.currency || "BRL",
        reason: null,
        end_to_end_id: p.end_to_end_id || null,
        transaction_id: p.id,
        opened_at: p.updated_at || p.created_at || null,
        resolved_at: null,
        funds_held: p.status === "disputed",
        result: null,
        raw: p,
      });
    }
  } catch (err) {
    summary.db_error = err instanceof Error ? err.message : "db_failed";
  }

  return {
    provider: "pixgate",
    label: "PixGate",
    configured: true,
    ok: true,
    summary,
    meds,
    latency_ms: Date.now() - t0,
  };
}

export async function listAllAcquirerMeds(): Promise<{
  providers: ProviderMedResult[];
  meds: NormalizedMed[];
  fetched_at: string;
}> {
  const results = await Promise.all([
    ...NEXUS_FAMILY.map((cfg) => fetchNexusFamilyMeds(cfg)),
    fetchPixgateMeds(),
  ]);

  const meds = results.flatMap((r) => r.meds);
  meds.sort((a, b) => {
    const ta = a.opened_at ? Date.parse(a.opened_at) : 0;
    const tb = b.opened_at ? Date.parse(b.opened_at) : 0;
    return tb - ta;
  });

  return {
    providers: results,
    meds,
    fetched_at: new Date().toISOString(),
  };
}
