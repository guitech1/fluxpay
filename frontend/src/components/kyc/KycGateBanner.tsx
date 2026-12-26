"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const DISMISS_KEY = "fluxpay_kyc_banner_dismissed";

/**
 * Banner no painel quando KYC é obrigatório e ainda não verified.
 * "Agora não" só esconde o banner nesta sessão de navegação (sessionStorage);
 * as funções continuam bloqueadas no backend.
 */
export function KycGateBanner({
  kycRequired,
  kycStatus,
  rejectionReason,
}: {
  kycRequired?: boolean;
  kycStatus?: string | null;
  rejectionReason?: string | null;
}) {
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  if (kycRequired !== true || kycStatus === "verified") return null;

  const pending = kycStatus === "pending";
  const rejected = kycStatus === "rejected";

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
        Documentos em análise. Você pode navegar no painel; cobranças, links e saques liberam após a
        aprovação.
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
          {rejectionReason ? `: ${rejectionReason}` : "."} Envie os documentos novamente.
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
