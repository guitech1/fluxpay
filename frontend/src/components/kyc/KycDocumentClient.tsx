"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { dashboardFetch } from "@/lib/dashboard-api";
import { Loader2, CheckCircle2, XCircle, Upload } from "lucide-react";

type OrgKyc = {
  kyc_required?: boolean;
  kyc_status?: string;
  kyc_rejection_reason?: string | null;
};

type DocSubmission = {
  id: string;
  status: string;
  rejection_reason?: string | null;
  created_at?: string;
} | null;

async function fileToDataUrl(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Cada imagem deve ter no maximo 5 MB.");
  }
  const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Use JPEG, PNG ou WebP.");
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Falha ao ler o arquivo."));
    reader.readAsDataURL(file);
  });
}

function FileSlot({
  label,
  hint,
  file,
  onPick,
  disabled,
}: {
  label: string;
  hint: string;
  file: File | null;
  onPick: (f: File | null) => void;
  disabled?: boolean;
}) {
  return (
    <label className="block card cursor-pointer hover:border-flux-red/40 transition-colors">
      <span className="text-sm font-medium">{label}</span>
      <span className="block text-xs text-flux-muted mt-1">{hint}</span>
      <div className="mt-3 flex items-center gap-2 text-sm text-flux-muted">
        <Upload className="w-4 h-4 shrink-0" />
        <span className="truncate">{file ? file.name : "Escolher arquivo"}</span>
      </div>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={disabled}
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

export function KycDocumentClient({ canStart }: { canStart: boolean }) {
  const [org, setOrg] = useState<OrgKyc | null>(null);
  const [submission, setSubmission] = useState<DocSubmission>(null);
  const [canOperate, setCanOperate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await dashboardFetch<{
        data: {
          organization: OrgKyc;
          document_submission: DocSubmission;
          can_operate: boolean;
        };
      }>("/kyc/status");
      setOrg(res.data.organization);
      setSubmission(res.data.document_submission);
      setCanOperate(res.data.can_operate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!front || !back || !selfie) {
      setError("Envie frente, verso e selfie com o documento.");
      return;
    }
    setSending(true);
    try {
      const [frontUrl, backUrl, selfieUrl] = await Promise.all([
        fileToDataUrl(front),
        fileToDataUrl(back),
        fileToDataUrl(selfie),
      ]);
      await dashboardFetch("/kyc/documents", {
        method: "POST",
        body: { front: frontUrl, back: backUrl, selfie: selfieUrl },
      });
      setFront(null);
      setBack(null);
      setSelfie(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao enviar documentos.");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center text-flux-muted gap-2 text-sm py-16">
        <Loader2 className="w-4 h-4 animate-spin" /> Carregando…
      </div>
    );
  }

  if (canOperate) {
    return (
      <div className="max-w-lg mx-auto text-center space-y-4 py-10">
        <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
        <h1 className="text-xl font-semibold">Conta verificada</h1>
        <p className="text-sm text-flux-muted">Você já pode usar todas as funções da FluxPay.</p>
        <Link href="/dashboard" className="btn-primary inline-flex">
          Ir ao painel
        </Link>
      </div>
    );
  }

  const pending = submission?.status === "pending" || org?.kyc_status === "pending";
  const rejected =
    org?.kyc_status === "rejected" || submission?.status === "rejected";

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Finalizar cadastro</h1>
        <p className="text-sm text-flux-muted">
          Envie foto da frente e do verso do documento e uma selfie segurando o documento. Nossa
          equipe analisa e libera sua conta.
        </p>
      </div>

      {pending && (
        <div className="card border-amber-500/25 bg-amber-500/10 text-sm text-amber-100 space-y-2">
          <p className="font-medium">Documentos em análise</p>
          <p className="text-amber-100/80">
            O painel fica disponível somente para consulta. Todas as operações permanecem bloqueadas até a
            aprovação documental.
          </p>
          <Link href="/dashboard" className="btn-secondary inline-flex text-sm">
            Voltar ao painel
          </Link>
        </div>
      )}

      {rejected && !pending && (
        <div className="card border-red-500/30 bg-red-500/10 text-sm text-red-100 flex gap-2">
          <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Verificação rejeitada</p>
            <p className="mt-1 opacity-90">
              {org?.kyc_rejection_reason ||
                submission?.rejection_reason ||
                "Envie novamente com documentos legíveis."}
            </p>
          </div>
        </div>
      )}

      {canStart && !pending && (
        <form onSubmit={submit} className="space-y-3">
          <FileSlot
            label="Documento — frente"
            hint="RG, CNH ou documento oficial"
            file={front}
            onPick={setFront}
            disabled={sending}
          />
          <FileSlot
            label="Documento — verso"
            hint="Outro lado do mesmo documento"
            file={back}
            onPick={setBack}
            disabled={sending}
          />
          <FileSlot
            label="Selfie com o documento"
            hint="Seu rosto e o documento na mesma foto"
            file={selfie}
            onPick={setSelfie}
            disabled={sending}
          />
          {error && (
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={sending}>
            {sending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Enviando…
              </>
            ) : (
              "Enviar para análise"
            )}
          </button>
        </form>
      )}

      {!canStart && !pending && (
        <p className="text-sm text-flux-muted text-center">
          Peça ao proprietário ou administrador da conta para enviar os documentos.
        </p>
      )}
    </div>
  );
}
