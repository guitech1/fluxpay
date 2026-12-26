"use client";

import { use, useEffect, useRef, useState } from "react";
import {
  Loader2,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";
import { FluxLogo } from "@/components/brand/FluxLogo";
import { formatCurrency } from "@/lib/utils";

declare global {
  interface Window {
    PagueX?: (pk: string) => {
      mount: (sel: string) => void;
      createToken: () => Promise<{ token: string }>;
    };
  }
}

const API = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
const PK =
  process.env.NEXT_PUBLIC_PAGUEX_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_PIXGATE_PUBLISHABLE_KEY ||
  "";

const CARD_FIELD_ID = "flux-card-field-public";
const CARD_FIELD_SEL = `#${CARD_FIELD_ID}`;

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

type SessionPublic = {
  id: string;
  amount: number;
  currency: string;
  status: string;
  payment_method?: string;
  description?: string | null;
  expires_at?: string | null;
};

export default function CardCheckoutPublicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [session, setSession] = useState<SessionPublic | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [installments, setInstallments] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<"idle" | "paid" | "refused" | "pending">("idle");
  const [sdkReady, setSdkReady] = useState(false);
  const pxRef = useRef<ReturnType<NonNullable<typeof window.PagueX>> | null>(null);
  const fieldMounted = useRef(false);
  const scriptRef = useRef<HTMLScriptElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API}/v1/checkout/sessions/${id}`);
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error?.message || "Cobrança não encontrada.");
        if (cancelled) return;
        const data = json.data as SessionPublic;
        if (data.status === "complete") {
          setOutcome("paid");
        } else if (data.status === "expired") {
          setLoadErr("Esta cobrança expirou. Peça um novo link ao vendedor.");
        }
        setSession(data);
      } catch (e: any) {
        if (!cancelled) setLoadErr(e?.message || "Não foi possível abrir o checkout.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  /** Carrega o SDK uma vez e monta o campo quando o container existir. */
  useEffect(() => {
    if (!session || session.status !== "open") return;
    if (outcome === "paid") return;
    if (!PK) {
      setErr("Checkout de cartão indisponível no momento.");
      return;
    }

    let cancelled = false;

    function ensureMount() {
      if (cancelled || !window.PagueX) return;
      const el = document.getElementById(CARD_FIELD_ID);
      if (!el) return;
      try {
        if (!pxRef.current) {
          pxRef.current = window.PagueX(PK);
        }
        // Sempre monta de novo se o container foi recriado (Strict Mode / re-render).
        if (!fieldMounted.current || el.childElementCount === 0) {
          pxRef.current.mount(CARD_FIELD_SEL);
          fieldMounted.current = true;
        }
        setSdkReady(true);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Falha ao iniciar o campo de cartão.");
        setSdkReady(false);
      }
    }

    function onReady() {
      if (cancelled) return;
      // Espera o React pintar o #flux-card-field-public.
      requestAnimationFrame(() => {
        requestAnimationFrame(ensureMount);
      });
    }

    if (window.PagueX) {
      onReady();
    } else if (!scriptRef.current) {
      const script = document.createElement("script");
      script.src = "https://app.pague-x.com.br/paguex.js";
      script.async = true;
      script.onload = onReady;
      script.onerror = () => {
        if (!cancelled) setErr("Não foi possível carregar o campo de cartão.");
      };
      document.body.appendChild(script);
      scriptRef.current = script;
    } else {
      // Script já pedido; tenta de novo quando o form reaparecer.
      onReady();
    }

    return () => {
      cancelled = true;
      // Não remove o script global (evita reload). Só marca o campo como desmontado
      // para forçar mount() na próxima vez que o container existir.
      fieldMounted.current = false;
      setSdkReady(false);
    };
  }, [session, outcome]);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      if (!window.PagueX || !PK) {
        throw new Error("Campo de cartão ainda não está pronto.");
      }

      // Garante instância + mount imediatamente antes de tokenizar.
      if (!pxRef.current) {
        pxRef.current = window.PagueX(PK);
      }
      const el = document.getElementById(CARD_FIELD_ID);
      if (!el) throw new Error("Campo de cartão não encontrado na página.");
      if (!fieldMounted.current || el.childElementCount === 0) {
        pxRef.current.mount(CARD_FIELD_SEL);
        fieldMounted.current = true;
      }

      const { token } = await pxRef.current.createToken();
      if (!token) throw new Error("Não foi possível tokenizar o cartão.");

      const res = await fetch(`${API}/v1/checkout/sessions/${id}/pay-card`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          nome: nome.trim(),
          cpf: onlyDigits(cpf),
          installments,
          email: email.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error?.message || "Falha ao processar o cartão.");
      }
      const st = json?.data?.status as string;
      if (st === "paid") {
        setOutcome("paid");
        const success = json?.data?.success_url as string | null;
        if (success) {
          setTimeout(() => {
            window.location.href = success;
          }, 1800);
        }
      } else if (st === "refused") {
        setOutcome("refused");
        setErr(json?.data?.message || "Cartão recusado.");
      } else {
        setOutcome("pending");
      }
    } catch (e: any) {
      setOutcome("refused");
      setErr(e?.message || "Falha ao processar o cartão.");
    } finally {
      setBusy(false);
    }
  }

  if (loadErr) {
    return (
      <Shell>
        <p className="text-sm text-red-300 text-center">{loadErr}</p>
      </Shell>
    );
  }

  if (!session) {
    return (
      <Shell>
        <div className="flex justify-center text-flux-muted gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando…
        </div>
      </Shell>
    );
  }

  if (outcome === "paid") {
    return (
      <Shell>
        <div className="text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
          <h1 className="text-lg font-semibold">Pagamento aprovado</h1>
          <p className="text-sm text-flux-muted">Obrigado. Você já pode fechar esta página.</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-5">
        <div className="text-center">
          <p className="text-[11px] uppercase tracking-[0.18em] text-flux-muted">Pagamento seguro</p>
          <p className="text-2xl font-semibold tracking-tight mt-2">
            {formatCurrency(session.amount)}
          </p>
          {session.description && (
            <p className="text-sm text-flux-muted mt-1">{session.description}</p>
          )}
        </div>

        <form onSubmit={pay} className="space-y-3.5">
          <div>
            <label className="label">Nome no cartão</label>
            <input
              className="input"
              autoComplete="cc-name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
            />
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
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Cartão</label>
            <div
              id={CARD_FIELD_ID}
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
          {outcome === "pending" && (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-200 flex items-start gap-2">
              <Clock className="w-4 h-4 mt-0.5 shrink-0" />
              <span>Pagamento em análise. Aguarde a confirmação.</span>
            </div>
          )}

          <button type="submit" className="btn-primary w-full" disabled={busy || !sdkReady}>
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Processando…
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4" /> Pagar {formatCurrency(session.amount)}
              </>
            )}
          </button>

          <p className="text-[11px] text-center text-flux-muted flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Dados do cartão não passam pelo servidor da loja
          </p>
        </form>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-flux-black text-white flex flex-col">
      <header className="border-b border-flux-border">
        <div className="max-w-md mx-auto px-5 h-14 flex items-center justify-between">
          <FluxLogo markClassName="w-7 h-7" textClassName="text-base" />
        </div>
        <div className="relative h-[2px] w-full overflow-hidden bg-flux-red/15">
          <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-flux-red to-transparent animate-flux-line" />
        </div>
      </header>
      <main className="flex-1 flex items-start justify-center px-4 py-8">
        <div className="w-full max-w-md relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#1a1a1a] to-[#0d0d0d] shadow-2xl p-6 sm:p-7">
          {children}
        </div>
      </main>
    </div>
  );
}
