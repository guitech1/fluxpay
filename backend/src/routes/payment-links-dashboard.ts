import { Router } from "express";
import { z } from "zod";
import { sessionAuth, requireRole } from "../middleware/session-auth.js";
import { AppError } from "../middleware/error.js";
import { requireKycVerified } from "../middleware/require-kyc.js";
import { createPaymentLink, createCardCheckoutLink, listPaymentLinks } from "../services/payment-links.js";
import { getProductFeatures, canAccessProduct } from "../services/product-features.js";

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

router.post(
  "/payment-links",
  requireRole("owner", "admin", "developer"),
  requireKycVerified,
  async (req, res, next) => {
    try {
      const schema = z.object({
        amount: z.number().int().min(100, "O valor minimo e R$ 1,00."),
        description: z.string().max(200).optional(),
        expires_in_minutes: z.number().int().min(5).max(10080).optional(),
      });
      const body = schema.parse(req.body);
      const link = await createPaymentLink(
        req.dashboardAuth!.organizationId,
        req.dashboardAuth!.environment,
        body
      );
      res.status(201).json({ data: link });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/payment-links/card",
  requireRole("owner", "admin", "developer"),
  requireKycVerified,
  async (req, res, next) => {
    try {
      const features = await getProductFeatures();
      if (!canAccessProduct(features.card_charge_enabled, await isPlatformAdminUser(req))) {
        throw new AppError(403, "forbidden", "Cobrança via cartão ainda não está liberada.");
      }
      const schema = z.object({
        amount: z.number().int().min(100, "O valor minimo e R$ 1,00."),
        description: z.string().max(200).optional(),
        expires_in_minutes: z.number().int().min(5).max(10080).optional(),
      });
      const body = schema.parse(req.body);
      const link = await createCardCheckoutLink(
        req.dashboardAuth!.organizationId,
        req.dashboardAuth!.environment,
        body
      );
      res.status(201).json({ data: link });
    } catch (err) {
      next(err);
    }
  }
);

router.get("/payment-links", requireRole("owner", "admin", "developer", "viewer"), async (req, res, next) => {
  try {
    const links = await listPaymentLinks(
      req.dashboardAuth!.organizationId,
      req.dashboardAuth!.environment,
      40
    );
    res.json({ data: links });
  } catch (err) {
    next(err);
  }
});

export default router;
