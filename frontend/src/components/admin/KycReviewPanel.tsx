"use client";

import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-api";
import { formatDate } from "@/lib/utils";

type Submission = {
  id: string;
  organization_id: string;
  status: string;
  created_at: string;
  organizations?: { id: string; name: string; kyc_status: string; kyc_required: boolean } | null;
};
type Detail = {
  submission: { id: string; status: string; created_at: string; rejection_reason?: string | null };
  organization: { id: string; name?: string; kyc_status: string };
  images: { front_url: string | null; back_url: string | null; selfie_url: string | null };
};

export function KycReviewPanel() {
  const [items, setItems] = useState<Submission[]>([]);
  const [selected, setSelected] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminFetch<{ data: Submission[] }>("/kyc/submissions?limit=100");
      setItems(result.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível carregar a fila KYC.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  async function openSubmission(id: string) {
    setError(null);
    setSelected(null);
    try {
      const result = await adminFetch<{ data: Detail }>(`/kyc/submissions/${id}`);
      setSelected(result.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível abrir os documentos.");
    }
  }

  async function review(action: "approve" | "reject") {
    if (!selected) return;
    let body: Record<string, string> = {};
    if (action === "reject") {
      const reason = window.prompt("Motivo da rejeição (mín. 5 caracteres)");
      if (!reason || reason.trim().length < 5) return;
      body = { reason: reason.trim() };
    } else {
      const note = window.prompt("Observação da aprovação (opcional)") || "";
      body = { note };
    }
    setBusy(true);
    setError(null);
    try {
      await adminFetch(`/kyc/submissions/${selected.submission.id}/${action}`, { method: "POST", body });
      setSelected(null);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao analisar KYC.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.5fr)] gap-6">
      <section className="card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-medium">Envios aguardando análise</h2>
            <p className="text-sm text-flux-muted">{items.length} pendente(s)</p>
          </div>
          <button className="btn-secondary text-sm" onClick={() => void reload()}>Atualizar</button>
        </div>
        {loading ? <p className="text-sm text-flux-muted">Carregando…</p> : items.length === 0 ? (
          <p className="text-sm text-flux-muted">Nenhum envio pendente.</p>
        ) : items.map((item) => (
          <button key={item.id} onClick={() => void openSubmission(item.id)}
            className="w-full text-left rounded-lg border border-flux-border p-3 hover:border-flux-red/60">
            <div className="font-medium">{item.organizations?.name || item.organization_id}</div>
            <div className="text-xs text-flux-muted mt-1">Enviado em {formatDate(item.created_at)}</div>
            <div className="text-xs text-flux-muted mt-1 font-mono">{item.id.slice(0, 8)}</div>
          </button>
        ))}
      </section>

      <section className="card space-y-4">
        <h2 className="font-medium">Análise documental</h2>
        {!selected ? <p className="text-sm text-flux-muted">Selecione um envio para visualizar frente, verso e selfie.</p> : (
          <>
            <div className="text-sm text-flux-muted">Conta: {selected.organization.name || selected.organization.id} · Enviado em {formatDate(selected.submission.created_at)}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {([
                ["Frente", selected.images.front_url],
                ["Verso", selected.images.back_url],
                ["Selfie", selected.images.selfie_url],
              ] as const).map(([label, url]) => (
                <div key={label} className="space-y-2">
                  <div className="text-sm font-medium">{label}</div>
                  {url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={label} className="w-full aspect-[4/3] object-contain rounded-lg bg-black/30" /></a> : <div className="aspect-[4/3] rounded-lg bg-black/20 flex items-center justify-center text-xs text-flux-muted">Imagem indisponível</div>}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary text-sm" disabled={busy || selected.submission.status !== "pending"} onClick={() => void review("approve")}>Aprovar KYC</button>
              <button className="btn-secondary text-sm" disabled={busy || selected.submission.status !== "pending"} onClick={() => void review("reject")}>Rejeitar</button>
            </div>
          </>
        )}
      </section>
      {error && <p className="lg:col-span-2 text-sm text-red-300">{error}</p>}
    </div>
  );
}
