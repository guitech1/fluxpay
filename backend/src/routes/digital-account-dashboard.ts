import { Router } from "express";
import { z } from "zod";
import { sessionAuth, requireRole } from "../middleware/session-auth.js";
import {
  setPixPin,
  verifyPixPin,
  setThemePreference,
  getDigitalAccountSummary,
} from "../services/digital-account.js";
import {
  createMedRequest,
  listMedRequestsForOrg,
} from "../services/med-requests.js";
import {
  assertDigitalWalletAllowed,
  getDigitalWalletMaintenanceSettings,
} from "../services/digital-wallet-controls.js";
import { supabaseAdmin } from "../config/supabase.js";

const router = Router();
router.use(sessionAuth);

/** Status de manutenção — sempre responde (para o painel mostrar o aviso). */
router.get("/maintenance", requireRole("owner", "admin", "developer", "viewer"), async (_req, res, next) => {
  try {
    const s = await getDigitalWalletMaintenanceSettings();
    res.json({
      data: {
        enabled: s.enabled,
        message: s.message,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/summary", requireRole("owner", "admin", "developer", "viewer"), async (req, res, next) => {
  try {
    const maint = await getDigitalWalletMaintenanceSettings();
    if (maint.enabled) {
      res.status(503).json({
        error: {
          type: "service_unavailable",
          message: maint.message,
        },
        data: {
          maintenance: true,
          message: maint.message,
        },
      });
      return;
    }
    const summary = await getDigitalAccountSummary(req.dashboardAuth!.organizationId);
    res.json({ data: summary });
  } catch (err) {
    next(err);
  }
});

router.post("/pix-pin", requireRole("owner", "admin"), async (req, res, next) => {
  try {
    await assertDigitalWalletAllowed();
    const schema = z.object({
      pix_pin: z.string().min(4).max(8),
      pix_pin_confirmation: z.string().min(4).max(8),
    });
    const body = schema.parse(req.body);
    await setPixPin({
      organizationId: req.dashboardAuth!.organizationId,
      userId: req.dashboardAuth!.userId,
      pixPin: body.pix_pin,
      pixPinConfirmation: body.pix_pin_confirmation,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

router.post("/pix-pin/verify", requireRole("owner", "admin"), async (req, res, next) => {
  try {
    await assertDigitalWalletAllowed();
    const schema = z.object({ pix_pin: z.string().min(4).max(8) });
    const body = schema.parse(req.body);
    await verifyPixPin({
      organizationId: req.dashboardAuth!.organizationId,
      pixPin: body.pix_pin,
    });
    res.json({ data: { valid: true } });
  } catch (err) {
    next(err);
  }
});

router.patch("/theme", requireRole("owner", "admin", "developer", "viewer"), async (req, res, next) => {
  try {
    await assertDigitalWalletAllowed();
    const schema = z.object({ theme: z.enum(["dark", "light"]) });
    const body = schema.parse(req.body);
    await setThemePreference({
      organizationId: req.dashboardAuth!.organizationId,
      theme: body.theme,
    });
    res.json({ data: { theme: body.theme } });
  } catch (err) {
    next(err);
  }
});

router.get("/med/transactions", requireRole("owner", "admin", "developer", "viewer"), async (req, res, next) => {
  try {
    await assertDigitalWalletAllowed();
    const orgId = req.dashboardAuth!.organizationId;
    const env = req.dashboardAuth!.environment;

    const { data, error } = await supabaseAdmin
      .from("withdrawal_requests")
      .select(
        "id, amount, net, fee, currency, status, pix_key, pix_key_type, created_at, provider_reference"
      )
      .eq("organization_id", orgId)
      .eq("environment", env)
      .in("status", ["completed", "processing", "approved", "pending"])
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      console.error("[med/transactions]", error.message, { orgId, env });
      throw error;
    }

    const rows = (data || []).map((row: Record<string, unknown>) => ({
      ...row,
      amount: Number(row.amount ?? 0),
      net: Number(row.net ?? row.amount ?? 0),
      fee: Number(row.fee ?? 0),
    }));

    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

router.get("/med", requireRole("owner", "admin", "developer", "viewer"), async (req, res, next) => {
  try {
    await assertDigitalWalletAllowed();
    const rows = await listMedRequestsForOrg({
      organizationId: req.dashboardAuth!.organizationId,
      environment: req.dashboardAuth!.environment,
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

router.post("/med", requireRole("owner", "admin"), async (req, res, next) => {
  try {
    await assertDigitalWalletAllowed();
    const schema = z.object({
      withdrawal_id: z.string().uuid(),
      reason: z.enum(["fraud", "wrong_amount", "no_agreement"]),
      phone: z.string().min(8).max(20),
      email: z.string().email().optional(),
    });
    const body = schema.parse(req.body);

    let email = body.email;
    if (!email) {
      const { data: user } = await supabaseAdmin.auth.admin.getUserById(
        req.dashboardAuth!.userId
      );
      email = user?.user?.email || undefined;
    }
    if (!email) {
      res.status(400).json({
        error: { type: "validation_error", message: "E-mail da conta não encontrado." },
      });
      return;
    }

    const row = await createMedRequest({
      organizationId: req.dashboardAuth!.organizationId,
      environment: req.dashboardAuth!.environment,
      withdrawalId: body.withdrawal_id,
      reason: body.reason,
      phone: body.phone,
      email,
      requestedBy: req.dashboardAuth!.userId,
    });

    res.status(201).json({
      data: row,
      message: "Recebemos sua solicitação! Nossa equipe entrará em contato.",
    });
  } catch (err) {
    next(err);
  }
});

export default router;
