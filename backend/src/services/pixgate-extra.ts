/**
 * PixGate — cartão, boleto e pagamentos internacionais (fora do failover PIX).
 * Só deve ser chamado quando a feature estiver liberada pelo ADM.
 */
import { AppError } from "../middleware/error.js";
import { pixgateBaseUrl, pixgateHeaders } from "../providers/pixgate.js";

function ensureConfigured() {
  if (!process.env.PIXGATE_API_KEY) {
    throw new AppError(503, "provider_unavailable", "PixGate não configurada.");
  }
}

export async function pixgateCreateCardCharge(input: {
  token: string;
  valor: number;
  nome: string;
  cpf: string;
  installments?: number;
  email?: string;
  phone?: string;
  descricao?: string;
  postback?: string;
}): Promise<Record<string, unknown>> {
  ensureConfigured();
  const res = await fetch(`${pixgateBaseUrl()}/api/v1/card`, {
    method: "POST",
    headers: pixgateHeaders(),
    body: JSON.stringify({
      token: input.token,
      valor: input.valor,
      nome: input.nome,
      cpf: input.cpf.replace(/\D/g, ""),
      installments: input.installments ?? 1,
      email: input.email,
      phone: input.phone?.replace(/\D/g, ""),
      descricao: input.descricao,
      postback: input.postback,
    }),
    signal: AbortSignal.timeout(30000),
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !data) {
    throw new AppError(
      res.status >= 400 && res.status < 500 ? 400 : 502,
      "provider_error",
      (data?.message as string) || `Cartão recusado/falhou (HTTP ${res.status}).`
    );
  }
  return data;
}

export async function pixgateCreateBoletoCharge(input: {
  valor: number;
  nome: string;
  cpf: string;
  email?: string;
  phone?: string;
  descricao?: string;
  postback?: string;
  address?: Record<string, string>;
}): Promise<Record<string, unknown>> {
  ensureConfigured();
  const res = await fetch(`${pixgateBaseUrl()}/api/v1/boleto`, {
    method: "POST",
    headers: pixgateHeaders(),
    body: JSON.stringify({
      valor: input.valor,
      nome: input.nome,
      cpf: input.cpf.replace(/\D/g, ""),
      email: input.email,
      phone: input.phone?.replace(/\D/g, ""),
      descricao: input.descricao,
      postback: input.postback,
      address: input.address,
    }),
    signal: AbortSignal.timeout(30000),
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !data) {
    throw new AppError(
      res.status >= 400 && res.status < 500 ? 400 : 502,
      "provider_error",
      (data?.message as string) || `Boleto recusado (HTTP ${res.status}).`
    );
  }
  return data;
}

export async function pixgateCreateGlobalCashin(input: {
  currency: string;
  amount: number;
  description: string;
  name: string;
  document: string;
  method?: string;
  email?: string;
  phone?: string;
  document_type?: string;
  bank_code?: string;
  instruction_type?: string;
  reference?: string;
  postback?: string;
}): Promise<Record<string, unknown>> {
  ensureConfigured();
  const res = await fetch(`${pixgateBaseUrl()}/api/v1/global/cashin`, {
    method: "POST",
    headers: pixgateHeaders(),
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(30000),
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !data) {
    throw new AppError(
      res.status >= 400 && res.status < 500 ? 400 : 502,
      "provider_error",
      (data?.message as string) || `Cobrança internacional falhou (HTTP ${res.status}).`
    );
  }
  return data;
}

export async function pixgateListGlobalMethods(): Promise<unknown> {
  ensureConfigured();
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
