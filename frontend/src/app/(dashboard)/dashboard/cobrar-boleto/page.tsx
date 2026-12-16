"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { dashboardFetch } from "@/lib/dashboard-api";

export default function CobrarBoletoPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [amount, setAmount] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [boleto, setBoleto] = useState<{ line?: string; pdf?: string } | null>(null);

  useEffect(() => {
    dashboardFetch<{ data: { boleto: { accessible: boolean } } }>("/pixgate-products/features")
      .then((d) => setAllowed(Boolean(d?.data?.boleto?.accessible)))
      .catch(() => setAllowed(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    setBoleto(null);
    try {
      const cents = Math.round(Number(String(amount).replace(",", ".")) * 100);
      const data = await dashboardFetch<any>("/pixgate-products/boleto", {
        method: "POST",
        body: { amount_cents: cents, nome: nome.trim(), cpf },
      });
      const b = data?.data?.boleto || data?.boleto;
      setBoleto(b || null);
      setMsg("Boleto gerado.");
    } catch (e: any) {
      setErr(e?.message || "Falha ao gerar boleto.");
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
        <h1 className="text-xl font-semibold mb-2">Cobrar via boleto</h1>
        <p className="text-sm text-flux-muted">
          Este recurso ainda não foi liberado pelo administrador da FluxPay.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-lg space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Cobrar via boleto</h1>
        <p className="text-sm text-flux-muted mt-1">Gere um boleto para o pagador.</p>
      </div>
      <form onSubmit={submit} className="card space-y-3">
        <div>
          <label className="label">Valor (R$)</label>
          <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </div>
        <div>
          <label className="label">Nome do pagador</label>
          <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} required />
        </div>
        <div>
          <label className="label">CPF</label>
          <input className="input" value={cpf} onChange={(e) => setCpf(e.target.value)} required />
        </div>
        {err && <div className="text-sm text-red-400">{err}</div>}
        {msg && <div className="text-sm text-emerald-400">{msg}</div>}
        {boleto?.line && (
          <div className="text-xs font-mono break-all bg-black/30 p-3 rounded-lg">
            {boleto.line}
            {boleto.pdf && (
              <a className="block mt-2 text-flux-red underline" href={boleto.pdf} target="_blank" rel="noreferrer">
                Abrir PDF
              </a>
            )}
          </div>
        )}
        <button className="btn-primary" disabled={busy}>{busy ? "Gerando…" : "Gerar boleto"}</button>
      </form>
    </div>
  );
}
