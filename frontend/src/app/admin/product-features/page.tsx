"use client";

import { useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-api";

type Features = {
  card_charge_enabled: boolean;
  boleto_enabled: boolean;
  international_enabled: boolean;
};

export default function AdminProductFeaturesPage() {
  const [f, setF] = useState<Features | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await adminFetch<{ data: Features }>("/product-features");
    setF(res.data);
  }

  useEffect(() => {
    load().catch(() => setF({ card_charge_enabled: false, boleto_enabled: false, international_enabled: false }));
  }, []);

  async function save(patch: Partial<Features>) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await adminFetch<{ data: Features }>("/product-features", {
        method: "PUT",
        body: { ...patch, reason: "Toggle produto PixGate no painel admin" },
      });
      setF(res.data);
      setMsg("Salvo.");
    } catch (e: any) {
      setMsg(e?.message || "Falha ao salvar");
    } finally {
      setBusy(false);
    }
  }

  if (!f) return <div className="p-6 text-flux-muted">Carregando…</div>;

  return (
    <div className="space-y-6 p-1">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Produtos PixGate</h1>
        <p className="text-flux-muted mt-1 text-sm">
          Liberar cartão, boleto e carteira internacional para todos os lojistas. Sem liberação, só conta admin vê.
        </p>
      </div>
      <div className="card space-y-4">
        {(
          [
            ["card_charge_enabled", "Cobrar via cartão"],
            ["boleto_enabled", "Cobrar via boleto"],
            ["international_enabled", "Carteira internacional"],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium">{label}</div>
              <div className="text-xs text-flux-muted">
                {f[key] ? "Liberado para todos" : "Somente admin da plataforma"}
              </div>
            </div>
            <button
              className="btn-secondary text-sm"
              disabled={busy}
              onClick={() => save({ [key]: !f[key] })}
            >
              {f[key] ? "Desligar" : "Liberar"}
            </button>
          </div>
        ))}
        {msg && <div className="text-sm text-flux-muted">{msg}</div>}
      </div>
    </div>
  );
}
