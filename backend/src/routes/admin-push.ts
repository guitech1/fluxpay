import { Router } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { requireAdminRole, logAdminAction } from "../middleware/admin-auth.js";
import { broadcastPush } from "../services/push.js";

const router = Router();

const broadcastLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      type: "rate_limit_error",
      message: "Muitos envios de notificação. Aguarde um minuto.",
    },
  },
});

/**
 * Envia notificação push para TODOS os dispositivos inscritos
 * ou apenas para um user_id específico.
 */
router.post(
  "/push/broadcast",
  broadcastLimiter,
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          title: z.string().trim().min(1).max(120),
          body: z.string().trim().min(1).max(500),
          user_id: z.string().uuid().optional().nullable(),
          url: z.string().max(500).optional().nullable(),
        })
        .parse(req.body);

      const result = await broadcastPush({
        title: body.title,
        body: body.body,
        userId: body.user_id || undefined,
        url: body.url || "/dashboard",
      });

      await logAdminAction(req, {
        action: body.user_id ? "push.broadcast.user" : "push.broadcast.all",
        targetType: body.user_id ? "user" : "platform",
        targetId: body.user_id || undefined,
        targetLabel: body.title,
        reason: body.body.slice(0, 200),
        stateAfter: { sent: result.sent, targets: result.targets },
      });

      res.json({
        data: {
          sent: result.sent,
          targets: result.targets,
          scope: body.user_id ? "user" : "all",
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
