import type { Request, Response, NextFunction } from "express";
import { supabaseAdmin } from "../config/supabase.js";

/**
 * Bloqueia acoes sensiveis se a org exige KYC e ainda nao esta verified.
 * Fonte da verdade: organizations.kyc_required + kyc_status.
 */
export async function requireKycVerified(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const orgId =
      req.dashboardAuth?.organizationId ||
      (req as any).auth?.organizationId;

    if (!orgId) {
      next();
      return;
    }

    const { data: org } = await supabaseAdmin
      .from("organizations")
      .select("kyc_required, kyc_status")
      .eq("id", orgId)
      .maybeSingle();

    if (!org) {
      next();
      return;
    }

    if (org.kyc_required === true && org.kyc_status !== "verified") {
      res.status(403).json({
        error: {
          type: "kyc_required",
          message:
            "Finalize a verificacao de identidade para usar esta funcao. Envie seus documentos em Verificar identidade.",
        },
      });
      return;
    }

    next();
  } catch (err) {
    console.error("[requireKycVerified]", err);
    res.status(500).json({
      error: { type: "api_error", message: "Falha ao validar verificacao." },
    });
  }
}
