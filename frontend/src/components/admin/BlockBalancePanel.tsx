"use client";

import { useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-api";
import { formatCurrency } from "@/lib/utils";
import { ReasonDialog } from "./common";

/**
 * ADM define quantos centavos ficam bloqueados na conta.
 * No painel do lojista aparece só "Saldo bloqueado" + valor — sem citar ADM.
 */
export function BlockBalancePanel({
  organizationId,
  canAct,
}: {
  organizationId: string;
  canAct: boolean;
}) {
  const [amountCents, setAmountCents] = useState(0);
  const [inputReais, setInputReais] = useState("0,00");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    adminFetch<{ data: { amount_cents: number } }>(
      `/organizations/${organizationId}/balance-block`
    )
      .then((res) => {
        if (cancelled) return;
        const cents = Number((res as any)?.data?.amount_cents ?? 0);
        setAmountCents(cents);
        setInputReais((cents / 100).toFixed(2).replace(".", ","));
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Falha ao carregar");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  function parseReaisToCents(v: string): number {
    const n = Number(String(v).replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, ""));
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n * 100);
  }

  async function save(reason: string) {
    setErr(null);
    setMsg(null);
    const cents = parseReaisToCents(inputReais);
    const res = await adminFetch<{ data: { amount_cents: number } }>(
      `/organizations/${organizationId}/balance-block`,
      {
        method: "PUT",
        body: { amount_cents: cents, reason },
      }
    );
    const next = Number((res as any)?.data?.amount_cents ?? cents);
    setAmountCents(next);
    setInputReais((next / 100).toFixed(2).replace(".", ","));
    setMsg(`Saldo bloqueado atualizado: ${formatCurrency(next)}.`);
  }

  return (
    <div className="card space-y-3">
      <div>
        <h2 className="font-medium">Saldo bloqueado</h2>
        <p className="text-sm text-flux-muted mt-1">
          Valor que a conta não consegue sacar. No painel do lojista aparece só o número em vermelho.
        </p>
      </div>
      {loading ? (
        <p className="text-sm text-flux-muted">Carregando…</p>
      ) : (
        <>
          <p className="text-sm">
            Atual: <strong className="text-red-400">{formatCurrency(amountCents)}</strong>
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-xs text-flux-muted mb-1">Valor (R$)</label>
              <input
                className="input w-40"
                value={inputReais}
                onChange={(e) => setInputReais(e.target.value)}
                disabled={!canAct}
              />
            </div>
            {canAct && (
              <button type="button" className="btn-secondary text-sm" onClick={() => setOpen(true)}>
                Salvar bloqueio
              </button>
            )}
          </div>
        </>
      )}
      {msg && <p className="text-sm text-emerald-300">{msg}</p>}
      {err && <p className="text-sm text-red-300">{err}</p>}
      {open && (
        <ReasonDialog
          title="Definir saldo bloqueado"
          description="Informe o motivo. O lojista não vê este texto — só o valor bloqueado."
          confirmLabel="Confirmar"
          onClose={() => setOpen(false)}
          onConfirm={async (reason) => {
            await save(reason);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
