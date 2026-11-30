import { Router } from "express";
import { z } from "zod";
import { platformAdminAuth, requirePlatformRole } from "../middleware/admin-auth.js";
import { listAllMedRequests, updateMedRequestStatus } from "../services/med-requests.js";

const router = Router();
router.use(platformAdminAuth);

router.get("/med", requirePlatformRole("superadmin", "admin", "support"), async (req, res, next) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const data = await listAllMedRequests({ status, limit: 100 });
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.patch(
  "/med/:id",
  requirePlatformRole("superadmin", "admin", "support"),
  async (req, res, next) => {
    try {
      const schema = z.object({
        status: z.enum(["open", "in_progress", "closed"]),
        admin_notes: z.string().max(2000).optional().nullable(),
      });
      const body = schema.parse(req.body);
      const row = await updateMedRequestStatus({
        id: req.params.id,
        status: body.status,
        adminNotes: body.admin_notes,
      });
      res.json({ data: row });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
