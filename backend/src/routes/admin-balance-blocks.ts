import { Router } from "express";
import { z } from "zod";
import { requireAdminRole, logAdminAction } from "../middleware/admin-auth.js";
import {
  getBlockedBalanceCents,
  setBlockedBalanceCents,
} from "../services/balance-blocks.js";

const router = Router();

router.get(
  "/organizations/:orgId/balance-block",
  async (req, res, next) => {
    try {
      const environment = req.platformAdmin!.environment;
      const amount_cents = await getBlockedBalanceCents(req.params.orgId, environment);
      res.json({
        data: {
          organization_id: req.params.orgId,
          environment,
          amount_cents,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  "/organizations/:orgId/balance-block",
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          amount_cents: z.number().int().min(0).max(50_000_000_000),
          reason: z.string().trim().min(5).max(500),
        })
        .parse(req.body);

      const environment = req.platformAdmin!.environment;
      const before = await getBlockedBalanceCents(req.params.orgId, environment);
      const after = await setBlockedBalanceCents({
        organizationId: req.params.orgId,
        environment,
        amountCents: body.amount_cents,
        adminUserId: req.platformAdmin!.userId,
      });

      await logAdminAction(req, {
        action: "organization.balance_block.set",
        targetType: "organization",
        targetId: req.params.orgId,
        targetLabel: req.params.orgId,
        reason: body.reason,
        stateBefore: { amount_cents: before, environment },
        stateAfter: { amount_cents: after.amount_cents, environment },
      });

      res.json({
        data: {
          organization_id: req.params.orgId,
          environment,
          amount_cents: after.amount_cents,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
