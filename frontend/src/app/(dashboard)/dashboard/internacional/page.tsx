"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { dashboardFetch } from "@/lib/dashboard-api";

export default function InternacionalPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [currency, setCurrency] = useState("MXN");
  const [amount, setAmount] = useState("");
  const [name, setName] = useState("");
  const [document, setDocument] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [instruction, setInstruction] = useState<any>(null);

  useEffect(() => {
    dashboardFetch<{ data: { international: { accessible: boolean } } }>("/pixgate-products/features")
      .then((d) => setAllowed(Boolean(d?.data?.international?.accessible)))
      .catch(() => setAllowed(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    setInstruction(null);
    try {
      const major = Number(String(amount).replace(",", "."));
      const smallest = currency === "COP" ? Math.round(major) : Math.round(major * 100);
      const data = await dashboardFetch<any>("/pixgate-products/international", {
        method: "POST",
        body: {
          currency,
          amount: smallest,
          description: description || "Pagamento internacional",
          name: name.trim(),
          document: document.trim(),
          email: email || undefined,
        },
      });
      const prov = data?.data?.provider || data?.provider;
      setInstruction(prov?.instruction || null);
      setMsg("Cobrança internacional criada.");
    } catch (e: any) {
      setErr(e?.message || "Falha ao criar cobrança internacional.");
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
        <h1 className="text-xl font-semibold mb-2">Carteira internacional</h1>
        <p className="text-sm text-flux-muted">
          Este recurso ainda não foi liberado pelo administrador da FluxPay.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-lg space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Carteira internacional</h1>
        <p className="text-sm text-flux-muted mt-1">
          MXN, ARS, COP, USD (Equador) e VES via PixGate. Saldos separados do BRL.
        </p>
      </div>
      <form onSubmit={submit} className="card space-y-3">
        <div>
          <label className="label">Moeda</label>
          <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="MXN">MXN — México (SPEI)</option>
            <option value="ARS">ARS — Argentina</option>
            <option value="COP">COP — Colômbia</option>
            <option value="USD">USD — Equador</option>
            <option value="VES">VES — Venezuela</option>
          </select>
        </div>
        <div>
          <label className="label">Valor ({currency === "COP" ? "sem centavos" : "com centavos"})</label>
          <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </div>
        <div>
          <label className="label">Nome do pagador</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label className="label">Documento (RFC/CUIT/CC/CI…)</label>
          <input className="input" value={document} onChange={(e) => setDocument(e.target.value)} required />
        </div>
        <div>
          <label className="label">E-mail (recomendado)</label>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label">Descrição</label>
          <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        {err && <div className="text-sm text-red-400">{err}</div>}
        {msg && <div className="text-sm text-emerald-400">{msg}</div>}
        {instruction && (
          <pre className="text-xs bg-black/30 p-3 rounded-lg overflow-auto">
            {JSON.stringify(instruction, null, 2)}
          </pre>
        )}
        <button className="btn-primary" disabled={busy}>{busy ? "Criando…" : "Gerar cobrança"}</button>
      </form>
    </div>
  );
}
