import { Router } from "express";
import { requireAdminRole } from "../middleware/admin-auth.js";
import { getAdminSentinelSnapshot } from "../services/admin-sentinel.js";
import type { Environment } from "../types/index.js";

const router = Router();

router.get("/antifraud/sentinel", requireAdminRole("superadmin", "admin", "support"), async (req, res, next) => {
  try {
    const environment = (req.platformAdmin?.environment || "live") as Environment;
    res.json({ data: await getAdminSentinelSnapshot(environment) });
  } catch (err) { next(err); }
});

export default router;
