/**
 * PixGate (app.pixgateip.com) — PIX cash-in adapter no mesmo contrato das outras adquirentes.
 * Auth: header Apikey. Webhook via postback URL (sem assinatura obrigatória na docs).
 * Evento PIX: transaction_paid (underscore). Card/boleto: transaction.paid (ponto).
 */
import type { PaymentStatus, PixDetails } from "../types/index.js";
import type { AcquirerAdapter, AcquirerHealthStatus } from "./types.js";

const base = () =>
  (process.env.PIXGATE_BASE_URL || "https://app.pixgateip.com").replace(/\/$/, "");
const apiKey = () => {
  const k = process.env.PIXGATE_API_KEY;
  if (!k) throw new Error("PixGate: PIXGATE_API_KEY ausente");
  return k;
};

function mapStatus(s: string): PaymentStatus {
  const u = String(s || "").toUpperCase();
  if (u === "PAID") return "succeeded";
  if (u === "CANCELLED" || u === "CANCELED" || u === "REFUSED") return "failed";
  if (u === "REVERSED" || u === "DISPUTED") return "failed";
  return "pending";
}

function onlyDigits(v: unknown): string {
  return String(v ?? "").replace(/\D/g, "");
}

function extractPayer(data: Record<string, unknown>): {
  payerName: string | null;
  payerDocument: string | null;
  payerBank: string | null;
} {
  const nested =
    data.payer && typeof data.payer === "object"
      ? (data.payer as Record<string, unknown>)
      : null;
  const name =
    (typeof data.payer_name === "string" && data.payer_name) ||
    (typeof data.payerName === "string" && data.payerName) ||
    (typeof nested?.name === "string" && nested.name) ||
    null;
  const doc =
    (typeof data.payer_document === "string" && data.payer_document) ||
    (typeof data.payerDocument === "string" && data.payerDocument) ||
    (typeof nested?.document === "string" && nested.document) ||
    null;
  const bank =
    (typeof data.payer_bank === "string" && data.payer_bank) ||
    (typeof data.payerBank === "string" && data.payerBank) ||
    (typeof data.bank_name === "string" && data.bank_name) ||
    (typeof nested?.bank_name === "string" && nested.bank_name) ||
    (typeof nested?.bank === "string" && nested.bank) ||
    null;
  return {
    payerName: name ? String(name).trim() || null : null,
    payerDocument: doc ? String(doc).trim() || null : null,
    payerBank: bank ? String(bank).trim() || null : null,
  };
}

export const pixgateProvider: AcquirerAdapter = {
  id: "pixgate",
  name: "pixgate",
  isConfigured: () => Boolean(process.env.PIXGATE_API_KEY),
  getLimits: () => ({ minAmountCents: 100, maxAmountCents: 0 }),
  getConfiguredCost: () => ({
    percent: Number(process.env.PIXGATE_COST_PERCENT || 2.99) || 2.99,
    fixedCents: Number(process.env.PIXGATE_COST_FIXED_CENTS || 0) || 0,
  }),

  async healthCheck() {
    const t0 = Date.now();
    if (!this.isConfigured()) {
      return { status: "unconfigured" as AcquirerHealthStatus, latencyMs: 0 };
    }
    try {
      const res = await fetch(`${base()}/api/getBalance`, {
        headers: { Apikey: apiKey() },
        signal: AbortSignal.timeout(8000),
      });
      const ms = Date.now() - t0;
      if (res.status === 401 || res.status === 403) {
        return { status: "down" as AcquirerHealthStatus, message: "auth", latencyMs: ms };
      }
      return {
        status: (res.status >= 500 ? "degraded" : "healthy") as AcquirerHealthStatus,
        latencyMs: ms,
      };
    } catch (e) {
      return {
        status: "down" as AcquirerHealthStatus,
        message: e instanceof Error ? e.message : "rede",
        latencyMs: Date.now() - t0,
      };
    }
  },

  async createPayment(params) {
    if (params.currency !== "BRL") throw new Error("PixGate: apenas BRL");
    if (params.amount < 100) throw new Error("PixGate: mínimo R$ 1,00");

    const meta = (params.metadata || {}) as Record<string, unknown>;
    const nome =
      (typeof meta.payer_name === "string" && meta.payer_name.trim()) ||
      (typeof meta.customer_name === "string" && meta.customer_name.trim()) ||
      (typeof meta.nome === "string" && meta.nome.trim()) ||
      "Pagador FluxPay";
    const cpf =
      onlyDigits(meta.payer_document) ||
      onlyDigits(meta.customer_document) ||
      onlyDigits(meta.cpf) ||
      "00000000000";

    const body: Record<string, unknown> = {
      nome,
      cpf,
      valor: Math.round(params.amount) / 100,
    };
    if (params.description) body.descricao = params.description;
    if (typeof meta.email === "string" && meta.email) body.email = meta.email;
    if (typeof meta.telefone === "string" || typeof meta.phone === "string") {
      body.telefone = onlyDigits(meta.telefone ?? meta.phone);
    }
    // Rota dedicada SEM assinatura (PixGate não assina postback).
    // Nunca mandar para /v1/webhooks/provider (exige HMAC das outras adquirentes).
    if (params.webhookUrl) {
      try {
        const u = new URL(params.webhookUrl);
        u.pathname = "/v1/webhooks/pixgate";
        u.search = "";
        body.postback = u.toString();
      } catch {
        const origin = String(params.webhookUrl).replace(/\/v1\/webhooks.*$/i, "");
        body.postback = `${origin}/v1/webhooks/pixgate`;
      }
    }

    const attemptTimeoutMs = Math.max(
      500,
      Number(process.env.FLUXPAY_ACQUIRER_ATTEMPT_TIMEOUT_MS || 8000) || 8000
    );
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), attemptTimeoutMs);
    let res: Response;
    try {
      res = await fetch(`${base()}/api/v1/cashin`, {
        method: "POST",
        headers: {
          Apikey: apiKey(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch (err) {
      clearTimeout(to);
      const amb = err instanceof Error && err.name === "AbortError";
      const e = new Error(amb ? "timeout" : "rede") as Error & {
        retryable?: boolean;
        ambiguous?: boolean;
      };
      e.retryable = true;
      e.ambiguous = amb;
      throw e;
    } finally {
      clearTimeout(to);
    }

    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !data || !data.id) {
      const e = new Error(`HTTP ${res.status}`) as Error & {
        retryable?: boolean;
        statusCode?: number;
        ambiguous?: boolean;
      };
      e.statusCode = res.status;
      e.retryable = res.status === 429 || res.status >= 500;
      e.ambiguous = false;
      throw e;
    }

    const pixCode = String(data.pix || data.pix_copia_cola || "");
    const id = String(data.id);
    const payer = extractPayer(data);

    const pix: PixDetails = {
      txid: id,
      copyPaste: pixCode,
      qrCodeBase64: "",
      expiresAt: "",
      feeAmountCents: 0,
      netAmountCents: params.amount,
      payerName: payer.payerName,
      payerDocument: payer.payerDocument,
    };

    return {
      providerPaymentId: id,
      status: mapStatus(String(data.status || "PENDING")),
      rawResponse: data,
      pix,
    };
  },

  async getPayment(ref: string) {
    const res = await fetch(`${base()}/api/stats/${encodeURIComponent(ref)}`, {
      headers: { Apikey: apiKey() },
      signal: AbortSignal.timeout(15000),
    });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !data) throw new Error(`HTTP ${res.status}`);
    const payer = extractPayer(data);
    return {
      status: mapStatus(String(data.status || "PENDING")),
      providerPaymentId: String(data.id || ref),
      rawResponse: data,
      pix: {
        txid: String(data.id || ref),
        copyPaste: "",
        qrCodeBase64: "",
        expiresAt: "",
        feeAmountCents: 0,
        netAmountCents: 0,
        payerName: payer.payerName,
        payerDocument: payer.payerDocument,
        paidAt: typeof data.paid_at === "string" ? data.paid_at : null,
      } satisfies PixDetails,
    };
  },

  async refundPayment(): Promise<{
    providerRefundId: string;
    status: import("../types/index.js").RefundStatus;
    rawResponse?: unknown;
  }> {
    throw new Error("PixGate: reembolso não suportado via adapter");
  },
};

/** Helpers usados pelo webhook e por card/boleto/global. */
export function pixgateHeaders(): Record<string, string> {
  return { Apikey: apiKey(), "Content-Type": "application/json" };
}

export function pixgateBaseUrl(): string {
  return base();
}

export function mapPixgateStatus(s: string): PaymentStatus {
  return mapStatus(s);
}

export function extractPixgatePayer(data: Record<string, unknown>) {
  return extractPayer(data);
}
