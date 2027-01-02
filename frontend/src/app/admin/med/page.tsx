"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { adminFetch } from "@/lib/admin-api";
import { formatDate } from "@/lib/utils";

type MerchantMedRow = {
  id: string;
  organization_id: string;
  withdrawal_id: string | null;
  reason: string;
  phone: string;
  email: string;
  status: string;
  created_at: string;
  admin_notes?: string | null;
  organizations?: { name?: string } | null;
};

type AcquirerMed = {
  provider: string;
  provider_label: string;
  id: string;
  status: string | null;
  amount_cents: number | null;
  amount_raw: number | null;
  currency: string;
  reason: string | null;
  end_to_end_id: string | null;
  transaction_id: string | null;
  opened_at: string | null;
  resolved_at: string | null;
  funds_held: boolean | null;
  result: string | null;
};

type ProviderResult = {
  provider: string;
  label: string;
  configured: boolean;
  ok: boolean;
  error?: string;
  summary?: Record<string, unknown> | null;
  meds: AcquirerMed[];
  latency_ms: number;
};

type AcquirerPayload = {
  providers: ProviderResult[];
  meds: AcquirerMed[];
  fetched_at: string;
};

const REASON: Record<string, string> = {
  fraud: "Fraude",
  wrong_amount: "Valor enviado errado",
  no_agreement: "Vendedor não entrou em acordo",
};

function formatBrl(cents: number | null, raw: number | null): string {
  if (cents != null && Number.isFinite(cents)) {
    return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }
  if (raw != null && Number.isFinite(raw)) {
    return raw.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }
  return "—";
}

export default function AdminMedPage() {
  const [tab, setTab] = useState<"acquirers" | "merchant">("acquirers");
  const [merchantRows, setMerchantRows] = useState<MerchantMedRow[]>([]);
  const [acq, setAcq] = useState<AcquirerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterProvider, setFilterProvider] = useState<string>("all");

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [merchantJson, acqJson] = await Promise.all([
        adminFetch<{ data: MerchantMedRow[] }>("/med"),
        adminFetch<{ data: AcquirerPayload }>("/med/acquirers"),
      ]);
      setMerchantRows(merchantJson.data || []);
      setAcq(acqJson.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  async function setStatus(id: string, status: string) {
    await adminFetch(`/med/${id}`, {
      method: "PATCH",
      body: { status },
    });
    await reload();
  }

  const filteredMeds =
    !acq?.meds
      ? []
      : filterProvider === "all"
        ? acq.meds
        : acq.meds.filter((m) => m.provider === filterProvider);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">MED · Contestação Pix</h1>
          <p className="text-flux-muted mt-1 text-sm">
            MEDs das adquirentes (API ao vivo) e solicitações dos lojistas.
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary text-sm inline-flex items-center gap-2"
          onClick={reload}
          disabled={loading}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Atualizar
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={tab === "acquirers" ? "btn-primary text-sm" : "btn-secondary text-sm"}
          onClick={() => setTab("acquirers")}
        >
          MEDs das adquirentes
          {acq ? ` (${acq.meds.length})` : ""}
        </button>
        <button
          type="button"
          className={tab === "merchant" ? "btn-primary text-sm" : "btn-secondary text-sm"}
          onClick={() => setTab("merchant")}
        >
          Solicitações dos lojistas ({merchantRows.length})
        </button>
      </div>

      {error && <div className="card text-red-300 text-sm">{error}</div>}

      {loading && !acq ? (
        <div className="card flex justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-flux-muted" />
        </div>
      ) : tab === "acquirers" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(acq?.providers || []).map((p) => (
              <div key={p.provider} className="card p-4 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{p.label}</span>
                  <span
                    className={
                      !p.configured
                        ? "text-xs text-flux-muted"
                        : p.ok
                          ? "text-xs text-emerald-400"
                          : "text-xs text-red-400"
                    }
                  >
                    {!p.configured ? "sem API key" : p.ok ? "ok" : "erro"}
                  </span>
                </div>
                <div className="text-xs text-flux-muted">
                  {p.configured
                    ? `${p.meds.length} MED(s) · ${p.latency_ms}ms`
                    : "Configure a chave de ambiente"}
                </div>
                {p.error && (
                  <div className="text-xs text-red-300/90 break-words line-clamp-3">{p.error}</div>
                )}
                {p.summary && p.summary.blocked_balance != null && (
                  <div className="text-xs text-amber-300">
                    Bloqueado: {String(p.summary.blocked_balance)}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs text-flux-muted">Filtrar:</span>
            <button
              type="button"
              className={filterProvider === "all" ? "btn-primary text-xs" : "btn-secondary text-xs"}
              onClick={() => setFilterProvider("all")}
            >
              Todas
            </button>
            {(acq?.providers || [])
              .filter((p) => p.configured)
              .map((p) => (
                <button
                  key={p.provider}
                  type="button"
                  className={
                    filterProvider === p.provider ? "btn-primary text-xs" : "btn-secondary text-xs"
                  }
                  onClick={() => setFilterProvider(p.provider)}
                >
                  {p.label}
                </button>
              ))}
            {acq?.fetched_at && (
              <span className="text-xs text-flux-muted ml-auto">
                Atualizado {formatDate(acq.fetched_at)}
              </span>
            )}
          </div>

          {filteredMeds.length === 0 ? (
            <div className="card text-flux-muted text-sm">
              Nenhum MED retornado pelas adquirentes neste momento.
            </div>
          ) : (
            <div className="card overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-flux-muted border-b border-white/5">
                      <th className="px-5 py-3 font-medium">Adquirente</th>
                      <th className="px-5 py-3 font-medium">ID</th>
                      <th className="px-5 py-3 font-medium">Valor</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">Motivo</th>
                      <th className="px-5 py-3 font-medium">E2E</th>
                      <th className="px-5 py-3 font-medium">Aberto em</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMeds.map((m, i) => (
                      <tr
                        key={`${m.provider}-${m.id}-${i}`}
                        className="border-b border-white/5 hover:bg-white/[0.02]"
                      >
                        <td className="px-5 py-3 font-medium">{m.provider_label}</td>
                        <td className="px-5 py-3 font-mono text-xs">{m.id.slice(0, 16)}</td>
                        <td className="px-5 py-3">
                          {formatBrl(m.amount_cents, m.amount_raw)}
                        </td>
                        <td className="px-5 py-3">
                          <span className="inline-flex items-center gap-1">
                            {m.status || "—"}
                            {m.funds_held ? (
                              <span className="text-[10px] text-amber-400">retido</span>
                            ) : null}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-flux-muted max-w-[180px] truncate">
                          {m.reason || m.result || "—"}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-flux-muted">
                          {m.end_to_end_id ? m.end_to_end_id.slice(0, 18) : "—"}
                        </td>
                        <td className="px-5 py-3 text-flux-muted whitespace-nowrap">
                          {m.opened_at ? formatDate(m.opened_at) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : loading && merchantRows.length === 0 ? (
        <div className="card flex justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-flux-muted" />
        </div>
      ) : merchantRows.length === 0 ? (
        <div className="card text-flux-muted text-sm">Nenhuma solicitação MED de lojista.</div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-flux-muted border-b border-white/5">
                  <th className="px-5 py-3 font-medium">Org</th>
                  <th className="px-5 py-3 font-medium">Motivo</th>
                  <th className="px-5 py-3 font-medium">Contato</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {merchantRows.map((r) => (
                  <tr key={r.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <div className="font-medium">
                        {r.organizations?.name || r.organization_id.slice(0, 8)}
                      </div>
                      <div className="text-xs text-flux-muted">{formatDate(r.created_at)}</div>
                    </td>
                    <td className="px-5 py-3">{REASON[r.reason] || r.reason}</td>
                    <td className="px-5 py-3">
                      <div className="text-xs">{r.phone}</div>
                      <div className="text-xs text-flux-muted">{r.email}</div>
                    </td>
                    <td className="px-5 py-3">{r.status}</td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-1">
                        {r.status !== "in_progress" && (
                          <button
                            type="button"
                            className="btn-secondary text-xs"
                            onClick={() => setStatus(r.id, "in_progress")}
                          >
                            Em andamento
                          </button>
                        )}
                        {r.status !== "closed" && (
                          <button
                            type="button"
                            className="btn-primary text-xs"
                            onClick={() => setStatus(r.id, "closed")}
                          >
                            Encerrar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
