import { Router } from "express";
import { platformAdminAuth } from "../middleware/admin-auth.js";
import orgsRouter from "./admin-orgs.js";
import usersPayRouter from "./admin-users-pay.js";
import platformRouter from "./admin-platform.js";
import acquirersRouter from "./admin-acquirers.js";
import controlRoomRouter from "./admin-control-room.js";
import adminPushRouter from "./admin-push.js";
import adminProductFeaturesRouter from "./admin-product-features.js";
import adminBalanceBlocksRouter from "./admin-balance-blocks.js";
import adminSentinelRouter from "./admin-sentinel.js";

const router = Router();
router.use(platformAdminAuth);
router.use(orgsRouter);
router.use(usersPayRouter);
router.use(platformRouter);
router.use(acquirersRouter);
router.use(controlRoomRouter);
router.use(adminPushRouter);
router.use(adminProductFeaturesRouter);
router.use(adminBalanceBlocksRouter);
router.use(adminSentinelRouter);

export default router;
