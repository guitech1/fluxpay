"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dashboardFetch } from "@/lib/dashboard-api";

const DISMISS_KEY = "fluxpay_kyc_banner_dismissed";

/**
 * Banner no painel até a aprovação documental do KYC.
 * "Agora não" só esconde o banner nesta sessão de navegação (sessionStorage);
 * as funções continuam bloqueadas no backend.
 */
export function KycGateBanner({
  kycStatus,
  rejectionReason,
}: {
  kycStatus?: string | null;
  rejectionReason?: string | null;
}) {
  const [dismissed, setDismissed] = useState(true);
  const [canOperate, setCanOperate] = useState(false);
  const [gateStatus, setGateStatus] = useState(kycStatus);
  const [gateRejectionReason, setGateRejectionReason] = useState(rejectionReason);

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  useEffect(() => {
    dashboardFetch<{
      data: {
        can_operate: boolean;
        organization: { kyc_status?: string | null; kyc_rejection_reason?: string | null };
        document_submission: { status?: string | null; rejection_reason?: string | null } | null;
      };
    }>("/kyc/status")
      .then((res) => {
        setCanOperate(res.data.can_operate);
        setGateStatus(
          res.data.can_operate
            ? "verified"
            : res.data.document_submission?.status === "pending"
              ? "pending"
              : res.data.document_submission?.status === "rejected"
                ? "rejected"
                : "none"
        );
        setGateRejectionReason(
          res.data.document_submission?.rejection_reason ||
          res.data.organization.kyc_rejection_reason ||
          null
        );
      })
      .catch(() => setCanOperate(false));
  }, []);

  if (canOperate) return null;

  const pending = gateStatus === "pending";
  const rejected = gateStatus === "rejected";

  if (dismissed && !pending && !rejected) {
    return (
      <div className="border-b border-flux-border bg-flux-dark/80 px-4 lg:px-8 py-2 text-xs text-flux-muted flex items-center justify-between gap-3">
        <span>Conta ainda não verificada — painel somente para consulta; operações bloqueadas.</span>
        <Link href="/verificar-identidade" className="text-flux-red hover:underline shrink-0">
          Finalizar cadastro
        </Link>
      </div>
    );
  }

  if (pending) {
    return (
      <div
        role="status"
        className="border-b border-amber-500/20 bg-amber-500/10 px-4 lg:px-8 py-3 text-sm text-amber-100"
      >
        Documentos em análise. O painel fica somente para consulta; todas as operações liberam após a aprovação.
      </div>
    );
  }

  if (rejected) {
    return (
      <div
        role="status"
        className="border-b border-red-500/20 bg-red-500/10 px-4 lg:px-8 py-3 text-sm text-red-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
      >
        <span>
          Verificação rejeitada
          {gateRejectionReason ? `: ${gateRejectionReason}` : "."} Envie os documentos novamente.
        </span>
        <Link href="/verificar-identidade" className="btn-secondary text-xs px-3 py-1.5 shrink-0">
          Reenviar documentos
        </Link>
      </div>
    );
  }

  // none / sem envio — oferta Continuar / Agora não
  return (
    <div
      role="status"
      className="border-b border-flux-red/20 bg-flux-red/10 px-4 lg:px-8 py-3 text-sm text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div>
        <p className="font-medium">Finalize seu cadastro</p>
        <p className="text-flux-muted text-xs mt-0.5">
          Envie frente, verso e selfie com o documento para liberar as operações da conta.
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          className="btn-ghost text-xs px-3 py-1.5"
          onClick={() => {
            try {
              sessionStorage.setItem(DISMISS_KEY, "1");
            } catch {
              /* ignore */
            }
            setDismissed(true);
          }}
        >
          Agora não
        </button>
        <Link href="/verificar-identidade" className="btn-primary text-xs px-3 py-1.5">
          Continuar
        </Link>
      </div>
    </div>
  );
}
