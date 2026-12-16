"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { dashboardFetch } from "@/lib/dashboard-api";

export default function CobrarCartaoPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [amount, setAmount] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [token, setToken] = useState("");
  const [installments, setInstallments] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    dashboardFetch<{ data: { card_charge: { accessible: boolean } } }>("/pixgate-products/features")
      .then((d) => setAllowed(Boolean(d?.data?.card_charge?.accessible)))
      .catch(() => setAllowed(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const cents = Math.round(Number(String(amount).replace(",", ".")) * 100);
      const data = await dashboardFetch<any>("/pixgate-products/card", {
        method: "POST",
        body: {
          amount_cents: cents,
          token: token.trim(),
          nome: nome.trim(),
          cpf,
          installments,
        },
      });
      const st = data?.data?.payment?.status || data?.payment?.status;
      setMsg(st === "succeeded" || st === "PAID" ? "Pagamento aprovado." : "Cobrança registrada.");
    } catch (e: any) {
      setErr(e?.message || "Falha ao cobrar.");
    } finally {
      setBusy(false);
    }
  }

  if (allowed === null) {
    return (
      <div className="p-6 text-flux-muted flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Carregando…
      </div>
    );
  }
  if (!allowed) {
    return (
      <div className="p-6 max-w-lg">
        <h1 className="text-xl font-semibold mb-2">Cobrar via cartão</h1>
        <p className="text-sm text-flux-muted">
          Este recurso ainda não foi liberado pelo administrador da FluxPay.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-lg space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Cobrar via cartão</h1>
        <p className="text-sm text-flux-muted mt-1">
          Processado pela PixGate (token Pague-X). Não envie o número do cartão — só o token.
        </p>
      </div>
      <form onSubmit={submit} className="card space-y-3">
        <div>
          <label className="label">Valor (R$)</label>
          <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </div>
        <div>
          <label className="label">Nome no cartão</label>
          <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} required />
        </div>
        <div>
          <label className="label">CPF</label>
          <input className="input" value={cpf} onChange={(e) => setCpf(e.target.value)} required />
        </div>
        <div>
          <label className="label">Token do cartão (Pague-X)</label>
          <input className="input font-mono text-xs" value={token} onChange={(e) => setToken(e.target.value)} required placeholder="token do createToken()" />
        </div>
        <div>
          <label className="label">Parcelas</label>
          <select className="input" value={installments} onChange={(e) => setInstallments(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n}x</option>
            ))}
          </select>
        </div>
        {err && <div className="text-sm text-red-400">{err}</div>}
        {msg && <div className="text-sm text-emerald-400">{msg}</div>}
        <button className="btn-primary" disabled={busy}>{busy ? "Processando…" : "Cobrar"}</button>
      </form>
    </div>
  );
}
