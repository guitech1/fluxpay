"use client";

import { useEffect, useState } from "react";
import { Loader2, FileText, Copy, Check, ExternalLink } from "lucide-react";
import { dashboardFetch } from "@/lib/dashboard-api";

function onlyDigits(v: string) {
  return v.replace(/\D/g, "");
}

function formatCpf(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

type BoletoInfo = {
  line?: string;
  barcode?: string;
  pdf?: string;
  expires?: string;
};

export default function CobrarBoletoPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [amount, setAmount] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [boleto, setBoleto] = useState<BoletoInfo | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    dashboardFetch<{ data: { boleto: { accessible: boolean } } }>("/pixgate-products/features")
      .then((d) => setAllowed(Boolean(d?.data?.boleto?.accessible)))
      .catch(() => setAllowed(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setBoleto(null);
    try {
      const cents = Math.round(Number(String(amount).replace(",", ".")) * 100);
      if (!Number.isFinite(cents) || cents < 100) throw new Error("Valor mínimo: R$ 1,00.");
      const data = await dashboardFetch<any>("/pixgate-products/boleto", {
        method: "POST",
        body: {
          amount_cents: cents,
          nome: nome.trim(),
          cpf: onlyDigits(cpf),
          email: email.trim() || undefined,
          descricao: description.trim() || undefined,
        },
      });
      const b = (data?.data?.boleto || data?.boleto || {}) as BoletoInfo;
      if (!b.line && !b.pdf) {
        throw new Error("Boleto gerado, mas sem linha digitável. Tente novamente.");
      }
      setBoleto(b);
    } catch (e: any) {
      setErr(e?.message || "Falha ao gerar boleto.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLine() {
    if (!boleto?.line) return;
    await navigator.clipboard.writeText(boleto.line);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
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
        <h1 className="text-xl font-semibold mb-2">Receber no boleto</h1>
        <p className="text-sm text-flux-muted">
          Este recurso ainda não foi liberado pelo administrador da FluxPay.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] flex items-start justify-center px-4 py-6">
      <div className="w-full max-w-md">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#1a1a1a] to-[#0d0d0d] shadow-2xl">
          <div className="absolute top-0 left-0 right-0 h-[2px] overflow-hidden bg-flux-red/20">
            <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-flux-red to-transparent animate-flux-line" />
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-flux-muted">FluxPay</p>
                <h1 className="text-xl font-semibold tracking-tight mt-1">Boleto bancário</h1>
                <p className="text-xs text-flux-muted mt-1">Gere o boleto e envie a linha digitável ou o PDF</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-flux-red/15 border border-flux-red/30 flex items-center justify-center">
                <FileText className="w-5 h-5 text-flux-red" />
              </div>
            </div>

            {!boleto ? (
              <form onSubmit={submit} className="space-y-3.5">
                <div>
                  <label className="label">Valor (R$)</label>
                  <input
                    className="input text-lg font-semibold"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="label">Nome do pagador</label>
                  <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} required />
                </div>
                <div>
                  <label className="label">CPF</label>
                  <input
                    className="input"
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(e) => setCpf(formatCpf(e.target.value))}
                    required
                  />
                </div>
                <div>
                  <label className="label">E-mail (opcional)</label>
                  <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <label className="label">Descrição (opcional)</label>
                  <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                {err && <div className="text-sm text-red-400">{err}</div>}
                <button type="submit" className="btn-primary w-full" disabled={busy}>
                  {busy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Gerando…
                    </>
                  ) : (
                    "Gerar boleto"
                  )}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-3">
                  <p className="text-sm font-medium text-emerald-300">Boleto gerado</p>
                  {boleto.expires && (
                    <p className="text-xs text-flux-muted">Vencimento: {boleto.expires}</p>
                  )}
                  {boleto.line && (
                    <div>
                      <p className="text-xs text-flux-muted mb-1">Linha digitável</p>
                      <p className="text-xs font-mono break-all text-white leading-relaxed">{boleto.line}</p>
                      <button
                        type="button"
                        onClick={() => void copyLine()}
                        className="btn-secondary !min-h-0 !py-1.5 !px-3 text-xs mt-2 inline-flex items-center gap-1.5"
                      >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? "Copiado" : "Copiar linha"}
                      </button>
                    </div>
                  )}
                  {boleto.barcode && (
                    <div>
                      <p className="text-xs text-flux-muted mb-1">Código de barras</p>
                      <p className="text-[11px] font-mono break-all text-flux-muted">{boleto.barcode}</p>
                    </div>
                  )}
                  {boleto.pdf && (
                    <a
                      href={boleto.pdf}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary !min-h-0 !py-2 text-sm inline-flex items-center gap-2 w-full justify-center"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Abrir boleto em PDF
                    </a>
                  )}
                </div>
                <button type="button" className="btn-secondary w-full text-sm" onClick={() => setBoleto(null)}>
                  Gerar outro boleto
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
