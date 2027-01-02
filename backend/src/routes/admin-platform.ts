import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../config/supabase.js";
import {
  requireAdminRole,
  logAdminAction,
} from "../middleware/admin-auth.js";
import {
  getMaintenanceSettings,
  invalidateMaintenanceCache,
} from "../middleware/maintenance.js";
import {
  getStopWithdrawalsSettings,
  setStopWithdrawals,
  STOP_WITHDRAWALS_MESSAGE,
} from "../services/payout-controls.js";
import {
  getDigitalWalletMaintenanceSettings,
  setDigitalWalletMaintenance,
  DIGITAL_WALLET_MAINTENANCE_MESSAGE,
} from "../services/digital-wallet-controls.js";
import {
  getGlobalPixGenerationLimit,
  setGlobalPixGenerationLimit,
  getOrgPixGenerationLimit,
  setOrgPixGenerationLimit,
  DEFAULT_PIX_LIMIT_MESSAGE,
} from "../services/pix-generation-limits.js";
import { retryDeliveryById } from "../services/webhooks.js";
import {
  getPaymentByProviderReference,
  markPixPaymentSucceeded,
} from "../services/payments.js";
import { backfillPayerNames } from "../services/backfill-payers.js";

const router = Router();
const reasonSchema = z.string().trim().min(10).max(500);

router.get("/webhooks", async (_req, res, next) => {
  try {
    const [deliveries, providerEvents] = await Promise.all([
      supabaseAdmin
        .from("webhook_deliveries")
        .select(
          "id, status, attempt_count, next_retry_at, response_status, created_at, webhook_endpoint_id, webhook_events(type, organization_id)"
        )
        .order("created_at", { ascending: false })
        .limit(100),
      supabaseAdmin
        .from("provider_events")
        .select(
          "id, provider, provider_event_id, event_type, organization_id, payment_id, signature_valid, processed_at, processing_error, received_at"
        )
        .order("received_at", { ascending: false })
        .limit(100),
    ]);

    res.json({
      data: {
        deliveries: deliveries.data || [],
        provider_events: providerEvents.data || [],
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  "/webhooks/deliveries/:id/retry",
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z.object({ reason: reasonSchema }).parse(req.body);
      await retryDeliveryById(req.params.id);
      await logAdminAction(req, {
        action: "webhook.delivery.retry",
        targetType: "webhook_delivery",
        targetId: req.params.id,
        targetLabel: req.params.id,
        reason: body.reason,
        stateAfter: { retried: true, delivery_id: req.params.id },
      });
      res.json({ data: { id: req.params.id, retried: true } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/webhooks/provider-events/:id/reprocess",
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z.object({ reason: reasonSchema }).parse(req.body);
      const { data: event, error } = await supabaseAdmin
        .from("provider_events")
        .select("id, provider, provider_event_id, event_type, payload, processed_at")
        .eq("id", req.params.id)
        .maybeSingle();

      if (error) throw error;
      if (!event) {
        res.status(404).json({ error: { type: "not_found", message: "Evento nao encontrado." } });
        return;
      }

      const payload = (event.payload || {}) as {
        txid?: string;
        external_id?: string | null;
        status?: string;
      };
      const payment = await getPaymentByProviderReference({
        txid: payload.txid,
        externalId: payload.external_id || null,
      });

      if (!payment) {
        res.status(409).json({
          error: { type: "invalid_request", message: "Pagamento correspondente nao encontrado." },
        });
        return;
      }

      await markPixPaymentSucceeded(payment);
      await supabaseAdmin
        .from("provider_events")
        .update({
          processed_at: new Date().toISOString(),
          processing_error: null,
          payment_id: payment.id,
          organization_id: payment.organization_id,
          environment: payment.environment,
        })
        .eq("id", event.id);

      await logAdminAction(req, {
        action: "provider_event.reprocess",
        targetType: "provider_event",
        targetId: event.id,
        targetLabel: event.provider_event_id,
        reason: body.reason,
        stateBefore: { processed_at: event.processed_at },
        stateAfter: { payment_id: payment.id },
      });

      res.json({ data: { event_id: event.id, payment_id: payment.id } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/payments/backfill-payers",
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          reason: reasonSchema,
          limit: z.number().int().min(1).max(100).optional(),
        })
        .parse(req.body);

      const result = await backfillPayerNames(body.limit ?? 50);

      await logAdminAction(req, {
        action: "payments.backfill_payers",
        targetType: "payments",
        targetId: "bulk",
        targetLabel: "payer_name backfill",
        reason: body.reason,
        stateAfter: result as unknown as Record<string, unknown>,
      });

      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.get("/security", async (req, res, next) => {
  try {
    const environment = req.platformAdmin!.environment;
    const { data: logs, error } = await supabaseAdmin
      .from("api_logs")
      .select("id, method, path, status_code, duration_ms, ip_address, organization_id, created_at")
      .eq("environment", environment)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw error;
    res.json({ data: logs || [] });
  } catch (err) {
    next(err);
  }
});

router.get("/audit", async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("admin_audit_log")
      .select(
        "id, admin_email, action, target_type, target_id, target_label, reason, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw error;
    res.json({ data: data || [] });
  } catch (err) {
    next(err);
  }
});

router.get("/settings", async (_req, res, next) => {
  try {
    const [maintenance, stop_withdrawals, pix_generation_limit, digital_wallet_maintenance] =
      await Promise.all([
        getMaintenanceSettings(true),
        getStopWithdrawalsSettings(true),
        getGlobalPixGenerationLimit(true),
        getDigitalWalletMaintenanceSettings(true),
      ]);
    res.json({
      data: {
        maintenance,
        stop_withdrawals,
        pix_generation_limit,
        digital_wallet_maintenance,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put("/settings/maintenance", requireAdminRole("superadmin"), async (req, res, next) => {
  try {
    const body = z
      .object({
        enabled: z.boolean(),
        message: z.string().max(500).optional(),
        scope: z.enum(["all", "api", "dashboard"]).optional(),
        allow_admins: z.boolean().optional(),
        reason: reasonSchema,
      })
      .parse(req.body);

    const before = await getMaintenanceSettings(true);

    const { data: value, error } = await supabaseAdmin
      .from("platform_settings")
      .upsert(
        {
          key: "maintenance",
          value: {
            enabled: body.enabled,
            message: body.message ?? before.message,
            scope: body.scope ?? before.scope,
            allow_admins: body.allow_admins ?? before.allow_admins,
          },
        },
        { onConflict: "key" }
      )
      .select("value")
      .single();

    if (error) throw error;

    invalidateMaintenanceCache();

    await logAdminAction(req, {
      action: body.enabled ? "maintenance.enable" : "maintenance.disable",
      targetType: "platform_settings",
      targetId: "maintenance",
      targetLabel: "maintenance",
      reason: body.reason,
      stateBefore: before as unknown as Record<string, unknown>,
      stateAfter: (value?.value || {}) as Record<string, unknown>,
    });

    res.json({ data: value?.value || body });
  } catch (err) {
    next(err);
  }
});

router.put(
  "/settings/stop-withdrawals",
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          enabled: z.boolean(),
          message: z.string().max(200).optional(),
          reason: reasonSchema,
        })
        .parse(req.body);

      const before = await getStopWithdrawalsSettings(true);
      const value = await setStopWithdrawals({
        enabled: body.enabled,
        message: body.message || STOP_WITHDRAWALS_MESSAGE,
      });

      await logAdminAction(req, {
        action: body.enabled ? "stop_withdrawals.enable" : "stop_withdrawals.disable",
        targetType: "platform_settings",
        targetId: "stop_withdrawals",
        targetLabel: "stop_withdrawals",
        reason: body.reason,
        stateBefore: before as unknown as Record<string, unknown>,
        stateAfter: value as unknown as Record<string, unknown>,
      });

      res.json({ data: value });
    } catch (err) {
      next(err);
    }
  }
);

/** Manutenção só da Carteira Digital. */
router.put(
  "/settings/digital-wallet-maintenance",
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          enabled: z.boolean(),
          message: z.string().max(200).optional(),
          reason: reasonSchema,
        })
        .parse(req.body);

      const before = await getDigitalWalletMaintenanceSettings(true);
      const value = await setDigitalWalletMaintenance({
        enabled: body.enabled,
        message: body.message || DIGITAL_WALLET_MAINTENANCE_MESSAGE,
      });

      await logAdminAction(req, {
        action: body.enabled
          ? "digital_wallet_maintenance.enable"
          : "digital_wallet_maintenance.disable",
        targetType: "platform_settings",
        targetId: "digital_wallet_maintenance",
        targetLabel: "digital_wallet_maintenance",
        reason: body.reason,
        stateBefore: before as unknown as Record<string, unknown>,
        stateAfter: value as unknown as Record<string, unknown>,
      });

      res.json({ data: value });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  "/settings/pix-generation-limit",
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          enabled: z.boolean(),
          max_amount_cents: z.number().int().min(0).max(50_000_000_00),
          message: z.string().max(280).optional(),
          reason: reasonSchema,
        })
        .parse(req.body);

      const before = await getGlobalPixGenerationLimit(true);
      const value = await setGlobalPixGenerationLimit({
        enabled: body.enabled,
        max_amount_cents: body.max_amount_cents,
        message: body.message || DEFAULT_PIX_LIMIT_MESSAGE,
      });

      await logAdminAction(req, {
        action: body.enabled ? "pix_generation_limit.enable" : "pix_generation_limit.disable",
        targetType: "platform_settings",
        targetId: "pix_generation_limit",
        targetLabel: "pix_generation_limit",
        reason: body.reason,
        stateBefore: before as unknown as Record<string, unknown>,
        stateAfter: value as unknown as Record<string, unknown>,
      });

      res.json({ data: value });
    } catch (err) {
      next(err);
    }
  }
);

router.get("/organizations/:orgId/pix-generation-limit", async (req, res, next) => {
  try {
    const value = await getOrgPixGenerationLimit(req.params.orgId, true);
    res.json({
      data: {
        organization_id: req.params.orgId,
        ...value,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put(
  "/organizations/:orgId/pix-generation-limit",
  requireAdminRole("superadmin", "admin"),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          enabled: z.boolean(),
          max_amount_cents: z.number().int().min(0).max(50_000_000_00),
          message: z.string().max(280).optional(),
          reason: reasonSchema,
        })
        .parse(req.body);

      const before = await getOrgPixGenerationLimit(req.params.orgId, true);
      const value = await setOrgPixGenerationLimit({
        organizationId: req.params.orgId,
        enabled: body.enabled,
        max_amount_cents: body.max_amount_cents,
        message: body.message || DEFAULT_PIX_LIMIT_MESSAGE,
      });

      await logAdminAction(req, {
        action: body.enabled
          ? "organization.pix_generation_limit.enable"
          : "organization.pix_generation_limit.disable",
        targetType: "organization",
        targetId: req.params.orgId,
        targetLabel: req.params.orgId,
        reason: body.reason,
        stateBefore: before as unknown as Record<string, unknown>,
        stateAfter: value as unknown as Record<string, unknown>,
      });

      res.json({
        data: {
          organization_id: req.params.orgId,
          ...value,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
