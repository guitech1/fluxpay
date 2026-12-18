"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, CreditCard, ShieldCheck, CheckCircle2, XCircle, Clock } from "lucide-react";
import { dashboardFetch } from "@/lib/dashboard-api";

declare global {
  interface Window {
    PagueX?: (pk: string) => {
      mount: (sel: string) => void;
      createToken: () => Promise<{ token: string }>;
    };
  }
}

const PK =
  process.env.NEXT_PUBLIC_PAGUEX_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_PIXGATE_PUBLISHABLE_KEY ||
  "";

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

export default function CobrarCartaoPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [amount, setAmount] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [installments, setInstallments] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "approved" | "refused" | "pending">("idle");
  const [sdkReady, setSdkReady] = useState(false);
  const pxRef = useRef<ReturnType<NonNullable<typeof window.PagueX>> | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    dashboardFetch<{ data: { card_charge: { accessible: boolean } } }>("/pixgate-products/features")
      .then((d) => setAllowed(Boolean(d?.data?.card_charge?.accessible)))
      .catch(() => setAllowed(false));
  }, []);

  useEffect(() => {
    if (allowed !== true) return;
    if (!PK) {
      setErr("Chave pública do cartão não configurada (NEXT_PUBLIC_PAGUEX_PUBLISHABLE_KEY).");
      return;
    }
    const script = document.createElement("script");
    script.src = "https://app.pague-x.com.br/paguex.js";
    script.async = true;
    script.onload = () => {
      try {
        if (!window.PagueX) {
          setErr("SDK de cartão indisponível.");
          return;
        }
        const px = window.PagueX(PK);
        pxRef.current = px;
        if (!mounted.current) {
          px.mount("#flux-card-field");
          mounted.current = true;
        }
        setSdkReady(true);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Falha ao iniciar o campo de cartão.");
      }
    };
    script.onerror = () => setErr("Não foi possível carregar o SDK de cartão.");
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, [allowed]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    setStatus("idle");
    try {
      if (!pxRef.current) throw new Error("Campo de cartão ainda não está pronto.");
      const { token } = await pxRef.current.createToken();
      if (!token) throw new Error("Não foi possível tokenizar o cartão.");

      const cents = Math.round(Number(String(amount).replace(",", ".")) * 100);
      if (!Number.isFinite(cents) || cents < 100) throw new Error("Valor mínimo: R$ 1,00.");

      const data = await dashboardFetch<any>("/pixgate-products/card", {
        method: "POST",
        body: {
          amount_cents: cents,
          token,
          nome: nome.trim(),
          cpf: onlyDigits(cpf),
          installments,
          email: email.trim() || undefined,
        },
      });

      const payment = data?.data?.payment || data?.payment;
      const provider = data?.data?.provider || data?.provider;
      const st = String(payment?.status || provider?.status || "").toUpperCase();
      const refused = Boolean(provider?.refused) || st === "CANCELLED" || st === "FAILED";
      const paid =
        st === "SUCCEEDED" ||
        st === "PAID" ||
        provider?.paid === true ||
        payment?.status === "succeeded";

      if (refused) {
        setStatus("refused");
        setErr(
          (provider?.message as string) ||
            "Cartão recusado. Peça ao pagador para tentar outro cartão."
        );
      } else if (paid) {
        setStatus("approved");
        setMsg("Pagamento aprovado.");
      } else {
        setStatus("pending");
        setMsg("Pagamento em análise. O status será atualizado automaticamente.");
      }
    } catch (e: any) {
      setStatus("refused");
      setErr(e?.message || "Falha ao processar o cartão.");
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
                <h1 className="text-xl font-semibold tracking-tight mt-1">Pagamento no cartão</h1>
                <p className="text-xs text-flux-muted mt-1">
                  Dados do cartão protegidos · não passam pelo nosso servidor
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-flux-red/15 border border-flux-red/30 flex items-center justify-center">
                <CreditCard className="w-5 h-5 text-flux-red" />
              </div>
            </div>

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
                <label className="label">Nome do titular</label>
                <input
                  className="input"
                  autoComplete="cc-name"
                  placeholder="Como está no cartão"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label">CPF do titular</label>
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
                <input
                  className="input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cliente@email.com"
                />
              </div>

              <div>
                <label className="label">Cartão</label>
                <div
                  id="flux-card-field"
                  className="min-h-[48px] rounded-lg border border-flux-border bg-flux-gray px-3 py-2.5"
                />
                {!sdkReady && (
                  <p className="text-[11px] text-flux-muted mt-1.5 inline-flex items-center gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin" /> Preparando campo seguro…
                  </p>
                )}
              </div>

              <div>
                <label className="label">Parcelas</label>
                <select
                  className="input"
                  value={installments}
                  onChange={(e) => setInstallments(Number(e.target.value))}
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? "À vista" : `${n}x`}
                    </option>
                  ))}
                </select>
              </div>

              {err && (
                <div className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-sm text-red-300 flex items-start gap-2">
                  <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{err}</span>
                </div>
              )}
              {msg && status === "approved" && (
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{msg}</span>
                </div>
              )}
              {msg && status === "pending" && (
                <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-200 flex items-start gap-2">
                  <Clock className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{msg}</span>
                </div>
              )}

              <button type="submit" className="btn-primary w-full" disabled={busy || !sdkReady}>
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Processando…
                  </>
                ) : (
                  "Pagar com cartão"
                )}
              </button>

              <p className="text-[11px] text-center text-flux-muted flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Dados do cartão tokenizados no navegador
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
