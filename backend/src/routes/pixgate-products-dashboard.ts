import { Router } from "express";
import { z } from "zod";
import { sessionAuth, requireRole } from "../middleware/session-auth.js";
import { AppError } from "../middleware/error.js";
import {
  getProductFeatures,
  canAccessProduct,
} from "../services/product-features.js";
import {
  createPixgateCardCharge,
  createPixgateBoletoCharge,
  createPixgateGlobalCharge,
  listPixgateGlobalMethods,
} from "../services/pixgate-products.js";

const router = Router();
router.use(sessionAuth);

async function isPlatformAdminUser(req: any): Promise<boolean> {
  const userId = req.dashboardAuth?.userId;
  if (!userId) return false;
  try {
    const { supabaseAdmin } = await import("../config/supabase.js");
    const { data } = await supabaseAdmin
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    return Boolean(data);
  } catch {
    return false;
  }
}

router.get("/features", async (req, res, next) => {
  try {
    const features = await getProductFeatures();
    const admin = await isPlatformAdminUser(req);
    res.json({
      data: {
        card_charge: {
          enabled: features.card_charge_enabled,
          accessible: canAccessProduct(features.card_charge_enabled, admin),
        },
        boleto: {
          enabled: features.boleto_enabled,
          accessible: canAccessProduct(features.boleto_enabled, admin),
        },
        international: {
          enabled: features.international_enabled,
          accessible: canAccessProduct(features.international_enabled, admin),
        },
        is_platform_admin: admin,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/card", requireRole("owner", "admin"), async (req, res, next) => {
  try {
    const features = await getProductFeatures();
    if (!canAccessProduct(features.card_charge_enabled, await isPlatformAdminUser(req))) {
      throw new AppError(403, "forbidden", "Cobrança via cartão ainda não está liberada.");
    }
    const body = z
      .object({
        amount_cents: z.number().int().positive(),
        token: z.string().min(8),
        nome: z.string().min(3).max(120),
        cpf: z.string().min(11).max(18),
        installments: z.number().int().min(1).max(12).optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        description: z.string().max(200).optional(),
      })
      .parse(req.body);

    const result = await createPixgateCardCharge({
      organizationId: req.dashboardAuth!.organizationId,
      environment: req.dashboardAuth!.environment,
      amountCents: body.amount_cents,
      token: body.token,
      nome: body.nome,
      cpf: body.cpf,
      installments: body.installments,
      email: body.email,
      phone: body.phone,
      description: body.description,
    });
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

router.post("/boleto", requireRole("owner", "admin"), async (req, res, next) => {
  try {
    const features = await getProductFeatures();
    if (!canAccessProduct(features.boleto_enabled, await isPlatformAdminUser(req))) {
      throw new AppError(403, "forbidden", "Cobrança via boleto ainda não está liberada.");
    }
    const body = z
      .object({
        amount_cents: z.number().int().positive(),
        nome: z.string().min(3).max(120),
        cpf: z.string().min(11).max(18),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        description: z.string().max(200).optional(),
        address: z
          .object({
            zipCode: z.string().optional(),
            street: z.string().optional(),
            number: z.string().optional(),
            neighborhood: z.string().optional(),
            city: z.string().optional(),
            state: z.string().optional(),
          })
          .optional(),
      })
      .parse(req.body);

    const result = await createPixgateBoletoCharge({
      organizationId: req.dashboardAuth!.organizationId,
      environment: req.dashboardAuth!.environment,
      amountCents: body.amount_cents,
      nome: body.nome,
      cpf: body.cpf,
      email: body.email,
      phone: body.phone,
      description: body.description,
      address: body.address as Record<string, string> | undefined,
    });
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

router.get("/international/methods", async (req, res, next) => {
  try {
    const features = await getProductFeatures();
    if (!canAccessProduct(features.international_enabled, await isPlatformAdminUser(req))) {
      throw new AppError(403, "forbidden", "Pagamentos internacionais ainda não estão liberados.");
    }
    const methods = await listPixgateGlobalMethods();
    res.json({ data: methods });
  } catch (err) {
    next(err);
  }
});

router.post("/international", requireRole("owner", "admin"), async (req, res, next) => {
  try {
    const features = await getProductFeatures();
    if (!canAccessProduct(features.international_enabled, await isPlatformAdminUser(req))) {
      throw new AppError(403, "forbidden", "Pagamentos internacionais ainda não estão liberados.");
    }
    const body = z
      .object({
        currency: z.enum(["MXN", "ARS", "COP", "USD", "VES"]),
        amount: z.number().int().positive(),
        description: z.string().min(1).max(255),
        name: z.string().min(2).max(120),
        document: z.string().min(3).max(40),
        document_type: z.string().max(10).optional(),
        method: z.string().max(40).optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        bank_code: z.string().optional(),
        reference: z.string().max(100).optional(),
      })
      .parse(req.body);

    const result = await createPixgateGlobalCharge({
      organizationId: req.dashboardAuth!.organizationId,
      environment: req.dashboardAuth!.environment,
      currency: body.currency,
      amountSmallestUnit: body.amount,
      description: body.description,
      name: body.name,
      document: body.document,
      documentType: body.document_type,
      method: body.method,
      email: body.email,
      phone: body.phone,
      bankCode: body.bank_code,
      reference: body.reference,
    });
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
