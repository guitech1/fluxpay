"use client";

import { useEffect, useState } from "react";
import { adminFetch } from "./common";

type LimitData = {
  organization_id?: string;
  enabled: boolean;
  max_amount_cents: number;
  message: string;
  updated_at?: string | null;
};

const DEFAULT_MSG =
  "Limite de geracao de PIX no momento: R$ {limit}. Aguarde e tente novamente em breve.";

export function PixGenerationLimitPanel({
  organizationId,
  canAct,
}: {
  organizationId: string;
  canAct: boolean;
}) {
  const [data, setData] = useState<LimitData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reais, setReais] = useState("50,00");
  const [message, setMessage] = useState(DEFAULT_MSG);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{ data: LimitData }>(
        `/organizations/${organizationId}/pix-generation-limit`
      );
      const d = (res as any)?.data || res;
      setData(d);
      const cents = Number(d.max_amount_cents) || 0;
      setReais(
        (cents / 100).toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      );
      setMessage(d.message || DEFAULT_MSG);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar limite");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  function parseReaisToCents(v: string): number {
    const n = Number(
      String(v)
        .replace(/\s/g, "")
        .replace(/R\$\s?/i, "")
        .replace(/\./g, "")
        .replace(",", ".")
    );
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n * 100);
  }

  async function save(enabled: boolean) {
    if (!canAct) return;
    const reason = window.prompt(
      enabled
        ? "Motivo para aplicar o limite de PIX nesta conta (mín. 10 caracteres)"
        : "Motivo para remover o limite desta conta (mín. 10 caracteres)"
    );
    if (!reason || reason.trim().length < 10) {
      setError("Informe um motivo com pelo menos 10 caracteres.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await adminFetch<{ data: LimitData }>(
        `/organizations/${organizationId}/pix-generation-limit`,
        {
          method: "PUT",
          body: {
            enabled,
            max_amount_cents: parseReaisToCents(reais),
            message: message.trim() || DEFAULT_MSG,
            reason: reason.trim(),
          },
        }
      );
      const d = (res as any)?.data || res;
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="card text-sm text-flux-muted">Carregando limite de PIX…</div>;
  }

  return (
    <div className="card space-y-3 border-sky-500/15">
      <div>
        <div className="font-medium">Limite de geração de PIX (esta conta)</div>
        <p className="text-sm text-flux-muted mt-1">
          Se ativo, prevalece sobre o limite global da plataforma. Valores acima do teto são
          bloqueados com a mensagem configurada.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm space-y-1">
          <span className="text-flux-muted">Teto (R$)</span>
          <input
            className="input w-full"
            value={reais}
            onChange={(e) => setReais(e.target.value)}
            disabled={!canAct || saving}
            placeholder="50,00"
          />
        </label>
        <label className="text-sm space-y-1 sm:col-span-2">
          <span className="text-flux-muted">Mensagem (use {"{limit}"} para o valor)</span>
          <input
            className="input w-full"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            disabled={!canAct || saving}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">
          Status:{" "}
          <strong className={data?.enabled ? "text-amber-400" : ""}>
            {data?.enabled ? "ATIVO" : "INATIVO"}
          </strong>
        </span>
        {canAct && (
          <>
            <button
              type="button"
              className="btn-secondary text-sm"
              disabled={saving}
              onClick={() => save(true)}
            >
              {data?.enabled ? "Atualizar limite" : "Ativar limite"}
            </button>
            {data?.enabled && (
              <button
                type="button"
                className="btn-secondary text-sm"
                disabled={saving}
                onClick={() => save(false)}
              >
                Desativar
              </button>
            )}
          </>
        )}
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
