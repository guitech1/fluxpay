"use client";

import { useEffect, useState } from "react";
import { Loader2, CreditCard, Copy, Check, Link2 } from "lucide-react";
import { dashboardFetch } from "@/lib/dashboard-api";

export default function CobrarCartaoPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [link, setLink] = useState<{ url: string; amount: number; description: string } | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    dashboardFetch<{ data: { card_charge: { accessible: boolean } } }>("/pixgate-products/features")
      .then((d) => setAllowed(Boolean(d?.data?.card_charge?.accessible)))
      .catch(() => setAllowed(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setLink(null);
    try {
      const cents = Math.round(Number(String(amount).replace(",", ".")) * 100);
      if (!Number.isFinite(cents) || cents < 100) throw new Error("Valor mínimo: R$ 1,00.");

      const data = await dashboardFetch<{
        data: { url: string; amount: number; description: string };
      }>("/payment-links/card", {
        method: "POST",
        body: {
          amount: cents,
          description: description.trim() || undefined,
        },
      });

      setLink({
        url: data.data.url,
        amount: data.data.amount,
        description: data.data.description,
      });
    } catch (e: any) {
      setErr(e?.message || "Falha ao criar o link de cartão.");
    } finally {
      setBusy(false);
    }
  }

  async function copyUrl() {
    if (!link?.url) return;
    await navigator.clipboard.writeText(link.url);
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
        <h1 className="text-xl font-semibold mb-2">Receber no cartão</h1>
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
                <h1 className="text-xl font-semibold tracking-tight mt-1">Checkout no cartão</h1>
                <p className="text-xs text-flux-muted mt-1">
                  Você define o valor. O cliente preenche o cartão no link.
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-flux-red/15 border border-flux-red/30 flex items-center justify-center">
                <CreditCard className="w-5 h-5 text-flux-red" />
              </div>
            </div>

            {!link ? (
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
                  <label className="label">Descrição (opcional)</label>
                  <input
                    className="input"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ex.: Pedido 1042"
                  />
                </div>
                {err && <div className="text-sm text-red-400">{err}</div>}
                <button type="submit" className="btn-primary w-full" disabled={busy}>
                  {busy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Gerando link…
                    </>
                  ) : (
                    <>
                      <Link2 className="w-4 h-4" /> Gerar link para o cliente
                    </>
                  )}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-2">
                  <p className="text-sm font-medium text-emerald-300">Link pronto</p>
                  <p className="text-xs text-flux-muted">
                    {(link.amount / 100).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                    {link.description ? ` · ${link.description}` : ""}
                  </p>
                  <p className="text-xs font-mono break-all text-white leading-relaxed">{link.url}</p>
                  <button
                    type="button"
                    onClick={() => void copyUrl()}
                    className="btn-primary !min-h-0 !py-2 text-sm w-full inline-flex items-center justify-center gap-2"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? "Copiado" : "Copiar link"}
                  </button>
                </div>
                <button
                  type="button"
                  className="btn-secondary w-full text-sm"
                  onClick={() => {
                    setLink(null);
                    setAmount("");
                    setDescription("");
                  }}
                >
                  Gerar outro link
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
