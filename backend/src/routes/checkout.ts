import { Router } from "express";
import { z } from "zod";
import { apiKeyAuth, requireSecretKey } from "../middleware/auth.js";
import {
  createCheckoutSession,
  getCheckoutSession,
  payCheckoutSessionWithPix,
  payCheckoutSessionWithCard,
  getCheckoutSessionStatus,
  simulateCheckoutPayment,
} from "../services/checkout.js";

const router = Router();

const createSessionSchema = z.object({
  amount: z.number().int().positive(),
  currency: z.string().length(3).optional(),
  customer_id: z.string().uuid().optional(),
  success_url: z.string().url(),
  cancel_url: z.string().url(),
  line_items: z
    .array(
      z.object({
        name: z.string(),
        amount: z.number().int().positive(),
        quantity: z.number().int().positive().optional(),
      })
    )
    .optional(),
  metadata: z.record(z.unknown()).optional(),
});

router.post("/sessions", apiKeyAuth, requireSecretKey, async (req, res, next) => {
  try {
    const body = createSessionSchema.parse(req.body);
    const session = await createCheckoutSession(
      req.auth!.organizationId,
      req.auth!.environment,
      body
    );
    res.status(201).json({ data: session });
  } catch (err) {
    next(err);
  }
});

router.get("/sessions/:id", async (req, res, next) => {
  try {
    const session = await getCheckoutSession(req.params.id);
    const meta = (session.metadata || {}) as Record<string, unknown>;
    const paymentMethod =
      meta.payment_method === "card" ? "card" : meta.payment_method === "boleto" ? "boleto" : "pix";
    res.json({
      data: {
        id: session.id,
        amount: session.amount,
        currency: session.currency,
        status: session.status,
        line_items: session.line_items,
        expires_at: session.expires_at,
        payment_method: paymentMethod,
        description:
          (typeof meta.description === "string" && meta.description) ||
          ((session.line_items as { name?: string }[] | null)?.[0]?.name) ||
          null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/sessions/:id/pay", async (req, res, next) => {
  try {
    const { payment } = await payCheckoutSessionWithPix(req.params.id);

    res.status(201).json({
      data: {
        payment_id: payment.id,
        status: payment.status,
        amount: payment.amount,
        currency: payment.currency,
        pix_copy_paste: payment.pix_copy_paste ?? null,
        pix_qr_code_base64: payment.pix_qr_code_base64 ?? null,
        expires_at: payment.expires_at ?? null,
        simulated: payment.provider === "sandbox",
      },
    });
  } catch (err) {
    next(err);
  }
});

/** Cliente final: tokeniza no browser e envia o token aqui. */
router.post("/sessions/:id/pay-card", async (req, res, next) => {
  try {
    const body = z
      .object({
        token: z.string().min(8),
        nome: z.string().min(3).max(120),
        cpf: z.string().min(11).max(18),
        installments: z.number().int().min(1).max(12).optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
      })
      .parse(req.body);

    const result = await payCheckoutSessionWithCard(req.params.id, body);
    const st = String(result.payment?.status || "").toLowerCase();
    const provider = result.provider as Record<string, unknown> | null;
    const refused =
      provider?.refused === true || st === "failed" || st === "cancelled";
    const paid = st === "succeeded" || provider?.paid === true;

    res.status(paid ? 200 : 201).json({
      data: {
        status: paid ? "paid" : refused ? "refused" : "pending",
        payment_id: result.payment?.id ?? null,
        message: refused
          ? String(provider?.message || "Cartão recusado.")
          : paid
            ? "Pagamento aprovado."
            : "Pagamento em análise.",
        success_url: result.success_url,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/sessions/:id/simulate-payment", async (req, res, next) => {
  try {
    res.json({ data: await simulateCheckoutPayment(req.params.id) });
  } catch (err) {
    next(err);
  }
});

router.get("/sessions/:id/status", async (req, res, next) => {
  try {
    res.json({ data: await getCheckoutSessionStatus(req.params.id) });
  } catch (err) {
    next(err);
  }
});

export default router;
