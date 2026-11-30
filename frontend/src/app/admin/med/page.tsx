"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { adminFetch } from "@/lib/admin-api";
import { formatDate } from "@/lib/utils";

type MedRow = {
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

const REASON: Record<string, string> = {
  fraud: "Fraude",
  wrong_amount: "Valor enviado errado",
  no_agreement: "Vendedor não entrou em acordo",
};

export default function AdminMedPage() {
  const [rows, setRows] = useState<MedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const json = await adminFetch<{ data: MedRow[] }>("/med");
      setRows(json.data || []);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">MED · Contestação Pix</h1>
          <p className="text-flux-muted mt-1 text-sm">
            Solicitações abertas pelos lojistas na carteira digital.
          </p>
        </div>
        <button type="button" className="btn-secondary text-sm" onClick={reload}>
          Atualizar
        </button>
      </div>

      {loading ? (
        <div className="card flex justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-flux-muted" />
        </div>
      ) : error ? (
        <div className="card text-red-300 text-sm">{error}</div>
      ) : rows.length === 0 ? (
        <div className="card text-flux-muted text-sm">Nenhuma solicitação MED.</div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-flux-muted border-b border-flux-border bg-flux-gray/30">
                  <th className="px-5 py-3">Quando</th>
                  <th className="px-5 py-3">Conta</th>
                  <th className="px-5 py-3">Motivo</th>
                  <th className="px-5 py-3">Contato</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-flux-border">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 text-flux-muted">{formatDate(r.created_at)}</td>
                    <td className="px-5 py-3">
                      {r.organizations?.name || r.organization_id.slice(0, 8)}
                      {r.withdrawal_id && (
                        <div className="text-xs text-flux-muted font-mono">
                          tx {r.withdrawal_id.slice(0, 8)}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3">{REASON[r.reason] || r.reason}</td>
                    <td className="px-5 py-3">
                      <div>{r.phone}</div>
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
