/**
 * Produtos PixGate além do PIX roteado: cartão, boleto e carteira internacional.
 */
import { AppError } from "../middleware/error.js";
import { supabaseAdmin } from "../config/supabase.js";
import {
  pixgateBaseUrl,
  pixgateHeaders,
  mapPixgateStatus,
  extractPixgatePayer,
} from "../providers/pixgate.js";
import type { Environment } from "../types/index.js";

function onlyDigits(v: unknown): string {
  return String(v ?? "").replace(/\D/g, "");
}

function webhookUrl(kind: string): string {
  const base = (process.env.BACKEND_PUBLIC_URL || process.env.API_PUBLIC_URL || "").replace(
    /\/$/,
    ""
  );
  if (!base) return "";
  return `${base}/v1/webhooks/pixgate?provider=pixgate&kind=${encodeURIComponent(kind)}`;
}

async function insertPaymentRow(params: {
  organizationId: string;
  environment: Environment;
  amountCents: number;
  currency: string;
  paymentType: string;
  description?: string;
  providerPaymentId: string;
  status: string;
  metadata?: Record<string, unknown>;
  pixCopyPaste?: string | null;
  boleto?: Record<string, unknown> | null;
}) {
  const row: Record<string, unknown> = {
    organization_id: params.organizationId,
    environment: params.environment,
    amount: params.amountCents,
    currency: params.currency,
    status: params.status,
    payment_type: params.paymentType,
    provider: "pixgate",
    provider_txid: params.providerPaymentId,
    provider_external_id: params.providerPaymentId,
    description: params.description || null,
    metadata: params.metadata || {},
  };
  if (params.pixCopyPaste) row.pix_copy_paste = params.pixCopyPaste;
  if (params.boleto) row.metadata = { ...(params.metadata || {}), boleto: params.boleto };

  const { data, error } = await supabaseAdmin
    .from("payments")
    .insert(row)
    .select("*")
    .single();
  if (error) {
    console.error("[pixgate-products] insert payment:", error.message);
    throw new AppError(500, "api_error", "Não foi possível registrar a cobrança.");
  }
  return data;
}

export async function createPixgateCardCharge(params: {
  organizationId: string;
  environment: Environment;
  amountCents: number;
  token: string;
  nome: string;
  cpf: string;
  installments?: number;
  email?: string;
  phone?: string;
  description?: string;
}) {
  if (!process.env.PIXGATE_API_KEY) {
    throw new AppError(503, "provider_unavailable", "PixGate não configurada.");
  }
  if (params.amountCents < 100) {
    throw new AppError(400, "validation_error", "Valor mínimo R$ 1,00.");
  }

  const body: Record<string, unknown> = {
    token: params.token,
    valor: params.amountCents / 100,
    nome: params.nome.trim(),
    cpf: onlyDigits(params.cpf),
    installments: params.installments || 1,
  };
  if (params.email) body.email = params.email;
  if (params.phone) body.phone = onlyDigits(params.phone);
  if (params.description) body.descricao = params.description;
  const pb = webhookUrl("card");
  if (pb) body.postback = pb;

  const res = await fetch(`${pixgateBaseUrl()}/api/v1/card`, {
    method: "POST",
    headers: pixgateHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data || !data.id) {
    const msg =
      (data && typeof data.message === "string" && data.message) ||
      `Falha no cartão (HTTP ${res.status})`;
    throw new AppError(res.status >= 400 && res.status < 500 ? 400 : 502, "provider_error", msg);
  }

  const status = mapPixgateStatus(String(data.status || "PENDING"));
  const refused = data.refused === true || status === "failed";
  const payment = await insertPaymentRow({
    organizationId: params.organizationId,
    environment: params.environment,
    amountCents: params.amountCents,
    currency: "BRL",
    paymentType: "card",
    description: params.description,
    providerPaymentId: String(data.id),
    status: refused ? "failed" : status,
    metadata: {
      method: "card",
      installments: data.installments ?? params.installments ?? 1,
      raw_status: data.status,
    },
  });

  return { payment, provider: data };
}

export async function createPixgateBoletoCharge(params: {
  organizationId: string;
  environment: Environment;
  amountCents: number;
  nome: string;
  cpf: string;
  email?: string;
  phone?: string;
  description?: string;
  address?: Record<string, string>;
}) {
  if (!process.env.PIXGATE_API_KEY) {
    throw new AppError(503, "provider_unavailable", "PixGate não configurada.");
  }
  if (params.amountCents < 100) {
    throw new AppError(400, "validation_error", "Valor mínimo R$ 1,00.");
  }

  const body: Record<string, unknown> = {
    nome: params.nome.trim(),
    cpf: onlyDigits(params.cpf),
    valor: params.amountCents / 100,
  };
  if (params.email) body.email = params.email;
  if (params.phone) body.phone = onlyDigits(params.phone);
  if (params.description) body.descricao = params.description;
  if (params.address) body.address = params.address;
  const pb = webhookUrl("boleto");
  if (pb) body.postback = pb;

  const res = await fetch(`${pixgateBaseUrl()}/api/v1/boleto`, {
    method: "POST",
    headers: pixgateHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data || !data.id) {
    const msg =
      (data && typeof data.message === "string" && data.message) ||
      `Falha no boleto (HTTP ${res.status})`;
    throw new AppError(res.status >= 400 && res.status < 500 ? 400 : 502, "provider_error", msg);
  }

  const boleto = (data.boleto || {}) as Record<string, unknown>;
  const payment = await insertPaymentRow({
    organizationId: params.organizationId,
    environment: params.environment,
    amountCents: params.amountCents,
    currency: "BRL",
    paymentType: "boleto",
    description: params.description,
    providerPaymentId: String(data.id),
    status: "pending",
    metadata: { method: "boleto", boleto },
    boleto,
  });

  return { payment, provider: data, boleto };
}

export async function createPixgateGlobalCharge(params: {
  organizationId: string;
  environment: Environment;
  currency: string;
  amountSmallestUnit: number;
  description: string;
  name: string;
  document: string;
  documentType?: string;
  method?: string;
  email?: string;
  phone?: string;
  bankCode?: string;
  reference?: string;
}) {
  if (!process.env.PIXGATE_API_KEY) {
    throw new AppError(503, "provider_unavailable", "PixGate não configurada.");
  }
  const currency = params.currency.toUpperCase();
  if (!["MXN", "ARS", "COP", "USD", "VES"].includes(currency)) {
    throw new AppError(400, "validation_error", "Moeda internacional não suportada.");
  }

  const body: Record<string, unknown> = {
    currency,
    amount: Math.round(params.amountSmallestUnit),
    description: params.description.slice(0, 255),
    name: params.name.trim(),
    document: params.document.trim(),
  };
  if (params.method) body.method = params.method;
  if (params.email) body.email = params.email;
  if (params.phone) body.phone = onlyDigits(params.phone);
  if (params.documentType) body.document_type = params.documentType;
  if (params.bankCode) body.bank_code = params.bankCode;
  if (params.reference) body.reference = params.reference.slice(0, 100);
  const pb = webhookUrl("global");
  if (pb) body.postback = pb;

  const res = await fetch(`${pixgateBaseUrl()}/api/v1/global/cashin`, {
    method: "POST",
    headers: pixgateHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data || !data.id) {
    const msg =
      (data && typeof data.message === "string" && data.message) ||
      `Falha no pagamento internacional (HTTP ${res.status})`;
    throw new AppError(res.status >= 400 && res.status < 500 ? 400 : 502, "provider_error", msg);
  }

  const payment = await insertPaymentRow({
    organizationId: params.organizationId,
    environment: params.environment,
    amountCents: Math.round(Number(data.amount) || params.amountSmallestUnit),
    currency,
    paymentType: "international",
    description: params.description,
    providerPaymentId: String(data.id),
    status: mapPixgateStatus(String(data.status || "PENDING")),
    metadata: {
      method: data.method || params.method || null,
      instruction: data.instruction || null,
      fee: data.fee,
      net: data.net,
      decimals: data.decimals,
      country: data.country,
      reference: data.reference || params.reference || null,
    },
  });

  return { payment, provider: data };
}

export async function listPixgateGlobalMethods() {
  if (!process.env.PIXGATE_API_KEY) {
    throw new AppError(503, "provider_unavailable", "PixGate não configurada.");
  }
  const res = await fetch(`${pixgateBaseUrl()}/api/v1/global/methods`, {
    headers: pixgateHeaders(),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new AppError(502, "provider_error", "Não foi possível listar métodos internacionais.");
  }
  return data;
}

export { extractPixgatePayer, mapPixgateStatus };
