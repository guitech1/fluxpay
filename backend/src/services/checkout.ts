import { v4 as uuidv4 } from "uuid";
import { supabaseAdmin } from "../config/supabase.js";
import { env } from "../config/env.js";
import { AppError } from "../middleware/error.js";
import { createPayment, markPixPaymentSucceeded } from "./payments.js";
import type { CreateCheckoutSessionInput, Environment, Payment } from "../types/index.js";

export async function createCheckoutSession(
  organizationId: string,
  environment: Environment,
  input: CreateCheckoutSessionInput & { expires_in_minutes?: number }
) {
  if (!input.amount || input.amount <= 0) {
    throw new AppError(400, "validation_error", "Informe um valor valido para a cobranca.");
  }
  if (!input.success_url || !input.cancel_url) {
    throw new AppError(400, "validation_error", "Informe as URLs de retorno (sucesso e cancelamento).");
  }

  const minutes = input.expires_in_minutes ?? 30;
  const safeMinutes = Math.min(Math.max(minutes, 5), 10080);
  const expiresAt = new Date(Date.now() + safeMinutes * 60 * 1000);

  const { data, error } = await supabaseAdmin
    .from("checkout_sessions")
    .insert({
      id: uuidv4(),
      organization_id: organizationId,
      environment,
      customer_id: input.customer_id || null,
      amount: input.amount,
      currency: (input.currency || "BRL").toUpperCase(),
      status: "open",
      success_url: input.success_url,
      cancel_url: input.cancel_url,
      line_items: input.line_items || [],
      metadata: input.metadata || {},
      expires_at: expiresAt.toISOString(),
    })
    .select()
    .single();

  if (error) {
    throw new AppError(500, "api_error", "Nao foi possivel criar a sessao de checkout.");
  }

  const checkoutUrl = `${env.FRONTEND_URL}/checkout/${data.id}`;

  return {
    ...data,
    url: checkoutUrl,
  };
}

export async function getCheckoutSession(sessionId: string) {
  const { data, error } = await supabaseAdmin
    .from("checkout_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();

  if (error || !data) {
    throw new AppError(404, "not_found", "Cobranca nao encontrada ou ja finalizada.");
  }

  if (data.status === "open" && data.expires_at && new Date(data.expires_at) < new Date()) {
    await supabaseAdmin
      .from("checkout_sessions")
      .update({ status: "expired" })
      .eq("id", sessionId);
    data.status = "expired";
  }

  return data;
}


/** Checkout publico tambem respeita o KYC da organizacao que criou a cobranca. */
async function assertCheckoutOrganizationKyc(organizationId: string): Promise<void> {
  const { data: org, error } = await supabaseAdmin
    .from("organizations")
    .select("kyc_status")
    .eq("id", organizationId)
    .maybeSingle();

  if (error || !org || org.kyc_status !== "verified") {
    throw new AppError(
      403,
      "kyc_required",
      "Esta cobranca esta indisponivel porque a conta do vendedor ainda nao concluiu a verificacao documental."
    );
  }
}

export async function payCheckoutSessionWithPix(
  sessionId: string
): Promise<{ session: Record<string, unknown>; payment: Payment }> {
  const session = await getCheckoutSession(sessionId);
  await assertCheckoutOrganizationKyc(session.organization_id);

  if (session.status !== "open") {
    throw new AppError(409, "invalid_request", "Esta sessao de checkout nao esta mais aberta.");
  }

  if (session.payment_id) {
    const { data: existing } = await supabaseAdmin
      .from("payments")
      .select("*")
      .eq("id", session.payment_id)
      .maybeSingle();

    const stillValid =
      existing &&
      existing.status === "pending" &&
      (!existing.expires_at || new Date(existing.expires_at) > new Date());

    if (existing && (stillValid || existing.status === "succeeded")) {
      return { session, payment: existing as Payment };
    }
  }

  const remainingSeconds = session.expires_at
    ? Math.floor((new Date(session.expires_at as string).getTime() - Date.now()) / 1000)
    : null;

  if (remainingSeconds !== null && remainingSeconds < 60) {
    throw new AppError(
      409,
      "invalid_request",
      "Esta cobranca esta prestes a expirar. Peca um novo link ao vendedor."
    );
  }

  const payment = await createPayment(session.organization_id, session.environment as Environment, {
    amount: session.amount,
    currency: session.currency,
    customer_id: session.customer_id || undefined,
    description: `Checkout ${session.id}`,
    payment_method: { type: "pix" },
    metadata: { checkout_session_id: session.id },
    expires_in_seconds: remainingSeconds ?? undefined,
  });

  await supabaseAdmin
    .from("checkout_sessions")
    .update({ payment_id: payment.id })
    .eq("id", session.id);

  return { session, payment };
}

export async function simulateCheckoutPayment(sessionId: string): Promise<{ status: string }> {
  const session = await getCheckoutSession(sessionId);
  await assertCheckoutOrganizationKyc(session.organization_id);

  if (session.environment !== "test" || !session.payment_id) {
    throw new AppError(404, "not_found", "Recurso nao encontrado.");
  }

  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("*")
    .eq("id", session.payment_id)
    .maybeSingle();

  if (!payment || payment.provider !== "sandbox" || payment.environment !== "test") {
    throw new AppError(404, "not_found", "Recurso nao encontrado.");
  }

  if (payment.status === "succeeded") {
    return { status: "succeeded" };
  }

  if (payment.status !== "pending") {
    throw new AppError(409, "invalid_request", "Esta cobranca nao esta mais pendente.");
  }

  await markPixPaymentSucceeded(payment as Payment);

  await supabaseAdmin
    .from("checkout_sessions")
    .update({ status: "complete" })
    .eq("id", session.id);

  return { status: "succeeded" };
}

export async function getCheckoutSessionStatus(sessionId: string) {
  const session = await getCheckoutSession(sessionId);

  let paymentStatus: string | null = null;

  if (session.payment_id) {
    const { data: payment } = await supabaseAdmin
      .from("payments")
      .select("status")
      .eq("id", session.payment_id)
      .maybeSingle();

    paymentStatus = payment?.status ?? null;

    if (paymentStatus === "succeeded" && session.status === "open") {
      await supabaseAdmin
        .from("checkout_sessions")
        .update({ status: "complete" })
        .eq("id", session.id);
      session.status = "complete";
    }
  }

  return {
    id: session.id,
    status: session.status as string,
    payment_status: paymentStatus,
    success_url: session.success_url as string | null,
  };
}

export async function payCheckoutSessionWithCard(
  sessionId: string,
  input: {
    token: string;
    nome: string;
    cpf: string;
    installments?: number;
    email?: string;
    phone?: string;
  }
) {
  const session = await getCheckoutSession(sessionId);
  await assertCheckoutOrganizationKyc(session.organization_id);

  if (session.status !== "open") {
    throw new AppError(409, "invalid_request", "Esta sessão de checkout não está mais aberta.");
  }

  const meta = (session.metadata || {}) as Record<string, unknown>;
  if (meta.payment_method !== "card") {
    throw new AppError(400, "invalid_request", "Esta cobrança não é de cartão.");
  }

  if (session.payment_id) {
    const { data: existing } = await supabaseAdmin
      .from("payments")
      .select("id, status")
      .eq("id", session.payment_id)
      .maybeSingle();
    if (existing?.status === "succeeded") {
      throw new AppError(409, "invalid_request", "Esta cobrança já foi paga.");
    }
  }

  const { createPixgateCardCharge } = await import("./pixgate-products.js");
  const description =
    (typeof meta.description === "string" && meta.description) ||
    ((session.line_items as { name?: string }[] | null)?.[0]?.name) ||
    "Pagamento no cartão";

  const result = await createPixgateCardCharge({
    organizationId: session.organization_id as string,
    environment: session.environment as Environment,
    amountCents: session.amount as number,
    token: input.token,
    nome: input.nome,
    cpf: input.cpf,
    installments: input.installments,
    email: input.email,
    phone: input.phone,
    description,
  });

  const paymentId = result.payment?.id as string | undefined;
  const paid = result.payment?.status === "succeeded";

  if (paymentId) {
    await supabaseAdmin
      .from("checkout_sessions")
      .update({
        payment_id: paymentId,
        status: paid ? "complete" : session.status,
      })
      .eq("id", session.id);
  }

  return {
    session_id: session.id,
    payment: result.payment,
    provider: result.provider,
    success_url: session.success_url as string | null,
  };
}
