import { Router } from "express";
import { z } from "zod";
import { requireAdminRole, logAdminAction } from "../middleware/admin-auth.js";
import {
  getProductFeatures,
  setProductFeatures,
} from "../services/product-features.js";

const router = Router();

router.get("/product-features", async (_req, res, next) => {
  try {
    const data = await getProductFeatures();
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.put(
  "/product-features",
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          card_charge_enabled: z.boolean().optional(),
          boleto_enabled: z.boolean().optional(),
          international_enabled: z.boolean().optional(),
          reason: z.string().trim().min(5).max(500).optional(),
        })
        .parse(req.body);

      const before = await getProductFeatures();
      const after = await setProductFeatures(body);

      await logAdminAction(req, {
        action: "product_features.update",
        targetType: "platform",
        targetId: "product_features",
        targetLabel: "product_features",
        reason: body.reason || "Atualização de produtos PixGate",
        stateBefore: before,
        stateAfter: after,
      });

      res.json({ data: after });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
