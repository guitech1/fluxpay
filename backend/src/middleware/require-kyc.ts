import type { Request, Response, NextFunction } from "express";
import { supabaseAdmin } from "../config/supabase.js";

/**
 * Bloqueia qualquer operacao sem KYC documental aprovado.
 * Ausencia de contexto, erro de consulta ou organizacao inexistente bloqueiam (fail closed).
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
      res.status(403).json({
        error: {
          type: "kyc_required",
          message: "Nao foi possivel confirmar a verificacao da conta. Envie seus documentos para analise.",
        },
      });
      return;
    }

    const { data: org, error } = await supabaseAdmin
      .from("organizations")
      .select("kyc_status")
      .eq("id", orgId)
      .maybeSingle();

    if (error || !org || org.kyc_status !== "verified") {
      res.status(403).json({
        error: {
          type: "kyc_required",
          message:
            "Sua conta esta em modo de consulta. Envie frente, verso e selfie do documento e aguarde a aprovacao para liberar as operacoes.",
        },
      });
      return;
    }

    next();
  } catch (err) {
    console.error("[requireKycVerified]", err);
    res.status(503).json({
      error: { type: "kyc_check_unavailable", message: "Nao foi possivel validar o KYC. Operacao bloqueada por seguranca." },
    });
  }
}
