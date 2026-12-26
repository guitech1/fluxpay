import { Router } from "express";
import { z } from "zod";
import { sessionAuth, requireRole } from "../middleware/session-auth.js";
import {
  getOrganizationKyc,
  getLatestVerification,
  startKycVerification,
  refreshKycFromProvider,
} from "../services/kyc.js";
import {
  submitKycDocuments,
  getLatestDocumentSubmission,
} from "../services/kyc-documents.js";

const router = Router();

router.use(sessionAuth);

router.get("/status", requireRole("owner", "admin", "developer", "viewer"), async (req, res, next) => {
  try {
    const orgId = req.dashboardAuth!.organizationId;
    const org = await getOrganizationKyc(orgId);
    const documentSubmission = await getLatestDocumentSubmission(orgId);

    // PIX KYC legado so refresca se ainda estiver pending por provider
    let verification = await getLatestVerification(orgId);
    if (org.kyc_status === "pending" && verification?.status === "pending") {
      try {
        const refreshed = await refreshKycFromProvider(orgId);
        verification = refreshed.verification;
      } catch {
        /* ignore */
      }
    }

    res.json({
      data: {
        organization: org,
        verification,
        document_submission: documentSubmission
          ? {
              id: documentSubmission.id,
              status: documentSubmission.status,
              rejection_reason: documentSubmission.rejection_reason,
              created_at: documentSubmission.created_at,
              reviewed_at: documentSubmission.reviewed_at,
            }
          : null,
        can_operate: org.kyc_required !== true || org.kyc_status === "verified",
      },
    });
  } catch (err) {
    next(err);
  }
});

/** Envio documental: frente, verso, selfie (data URLs base64). */
router.post("/documents", requireRole("owner", "admin"), async (req, res, next) => {
  try {
    const body = z
      .object({
        front: z.string().min(100),
        back: z.string().min(100),
        selfie: z.string().min(100),
      })
      .parse(req.body);

    const result = await submitKycDocuments({
      organizationId: req.dashboardAuth!.organizationId,
      userId: req.dashboardAuth!.userId,
      front: body.front,
      back: body.back,
      selfie: body.selfie,
    });

    res.status(201).json({
      data: {
        organization: result.organization,
        submission: result.submission,
      },
    });
  } catch (err) {
    next(err);
  }
});

/** Legado: PIX R$ 2 (mantido, mas a UI principal usa documentos). */
router.post("/start", requireRole("owner", "admin"), async (req, res, next) => {
  try {
    const body = z
      .object({
        document: z.string().min(11).max(20),
        document_type: z.enum(["CPF", "CNPJ"]),
      })
      .parse(req.body);

    const result = await startKycVerification({
      organizationId: req.dashboardAuth!.organizationId,
      userId: req.dashboardAuth!.userId,
      document: body.document,
      documentType: body.document_type,
    });

    res.status(result.reused ? 200 : 201).json({
      data: {
        organization: result.organization,
        verification: result.verification,
        reused: result.reused,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
