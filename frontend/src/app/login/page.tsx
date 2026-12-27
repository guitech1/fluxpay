"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Loader2, Eye, EyeOff, Mail, Lock } from "lucide-react";
import { authError } from "@/lib/labels";
import { TurnstileWidget, resetTurnstile } from "@/components/TurnstileWidget";
import { FluxMark } from "@/components/brand/FluxLogo";

function safeNext(value: string | null): string {
  if (!value) return "/dashboard";
  if (!value.startsWith("/dashboard") && !value.startsWith("/onboarding")) return "/dashboard";
  return value;
}

function WaveCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d");
    if (!g) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, id = 0;
    const size = () => {
      const r = Math.min(devicePixelRatio, 1.5);
      W = c.clientWidth;
      H = c.clientHeight;
      c.width = W * r;
      c.height = H * r;
      g.setTransform(r, 0, 0, r, 0, 0);
    };
    size();
    addEventListener("resize", size);
    const R: [number, number, number][] = [
      [0.14, 0.09, 0.22],
      [0.86, 0.12, -0.17],
    ];
    const draw = (ms: number) => {
      const t = ms / 1000;
      g.clearRect(0, 0, W, H);
      for (const [y, a, s] of R) {
        const Y = (i: number, u: number) =>
          H * y +
          Math.sin(u * 4.5 + t * s * 1.7) * H * a * 0.6 +
          (i / 24 - 0.5) * H * a * 1.5 * Math.sin(u * 3.4 + t * s + y * 9);
        for (let i = 0; i <= 24; i++) {
          g.beginPath();
          for (let x = -10; x <= W + 14; x += 12) g.lineTo(x, Y(i, x / W));
          g.strokeStyle = i % 12 ? "rgba(240,17,60,.16)" : "rgba(255,80,110,.6)";
          g.lineWidth = i % 12 ? 0.8 : 1.2;
          g.stroke();
        }
        g.fillStyle = "#fff";
        for (let n = 0; n < 3; n++) {
          const u = (t * (0.08 + n * 0.02) + n * 0.33) % 1;
          g.beginPath();
          g.arc(u * W, Y((n * 7 + 3) % 25, u), 2, 0, 7);
          g.fill();
        }
      }
      if (!still) id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(id);
      removeEventListener("resize", size);
    };
  }, []);
  return (
    <canvas
      ref={ref}
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      aria-hidden
    />
  );
}

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const siteKeyConfigured = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (siteKeyConfigured && !captchaToken) {
      setError("Complete a verificação de segurança antes de continuar.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });
    setLoading(false);
    if (error) {
      resetTurnstile();
      setCaptchaToken(null);
      setError(authError(error.message));
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <div className="relative isolate flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-[#070708] px-3 py-8 text-white">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: "radial-gradient(90% 45% at 50% 0, #f0113c2e, transparent)",
        }}
      />
      <WaveCanvas />
      <div className="relative z-10 w-full max-w-sm" style={{ animation: "lg-in .8s cubic-bezier(.2,.8,.2,1) both" }}>
        <div className="mb-6 flex items-center justify-center gap-3 text-[28px] font-semibold drop-shadow-[0_0_24px_#f0113c88]">
          <FluxMark className="h-10 w-10" />
          FluxPay
        </div>
        <div
          className="rounded-[28px] border border-white/10 px-4 py-6 shadow-[inset_0_1px_0_#ffffff38,inset_0_-1px_0_#ff8fa066,0_30px_60px_#000a,0_0_70px_#f0113c26]"
          style={{
            background: "linear-gradient(165deg,#ffffff12,#ffffff03 40%,#f0113c14)",
            backdropFilter: "blur(18px) saturate(1.5)",
            WebkitBackdropFilter: "blur(18px) saturate(1.5)",
          }}
        >
          <div
            className="mb-6 grid grid-cols-2 rounded-full border border-white/15 p-1.5"
            style={{ boxShadow: "inset 0 -2px 1px #ffd5dcaa, inset 0 -14px 22px #f0113c33" }}
          >
            <span className="rounded-full bg-[#14040899] py-2.5 text-center text-[15px] text-white shadow-[inset_0_1px_6px_#0008]">
              Entrar
            </span>
            <Link
              href="/signup"
              className="rounded-full py-2.5 text-center text-[15px] text-white/55 transition hover:text-white"
            >
              Criar conta
            </Link>
          </div>
          <h1 className="text-[28px] font-semibold tracking-tight">Bem-vindo de volta</h1>
          <p className="mb-5 mt-1 text-sm text-[#9a9a9f]">Acesse o painel da sua empresa</p>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <label className="flex h-14 items-center gap-2.5 rounded-2xl border border-white/10 bg-black/40 px-3.5 text-[#77777d] transition focus-within:border-[#f0113c] focus-within:text-[#f0113c] focus-within:shadow-[0_0_0_4px_#f0113c26,0_0_24px_#f0113c44]">
              <Mail className="h-[18px] w-[18px] shrink-0" />
              <input
                type="email"
                required
                className="min-w-0 flex-1 border-0 bg-transparent text-base text-white outline-none placeholder:text-white/30"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@empresa.com"
                autoComplete="email"
              />
            </label>
            <label className="flex h-14 items-center gap-2.5 rounded-2xl border border-white/10 bg-black/40 px-3.5 text-[#77777d] transition focus-within:border-[#f0113c] focus-within:text-[#f0113c] focus-within:shadow-[0_0_0_4px_#f0113c26,0_0_24px_#f0113c44]">
              <Lock className="h-[18px] w-[18px] shrink-0" />
              <input
                type={showPw ? "text" : "password"}
                required
                className="min-w-0 flex-1 border-0 bg-transparent text-base text-white outline-none placeholder:text-white/30"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha"
                autoComplete="current-password"
              />
              <button
                type="button"
                className="p-1 text-inherit"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Ocultar senha" : "Mostrar senha"}
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </label>
            <TurnstileWidget onToken={setCaptchaToken} />
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-sm text-red-200"
              >
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading || (siteKeyConfigured && !captchaToken)}
              className="relative mt-1 flex h-14 w-full items-center justify-center gap-2 overflow-hidden rounded-full text-base font-semibold text-white shadow-[inset_0_1px_0_#ffffff66,0_10px_30px_#f0113c66] disabled:opacity-45 disabled:shadow-none"
              style={{ background: "linear-gradient(180deg,#ff3358,#c4002a)" }}
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </div>
      </div>
      <style>{`@keyframes lg-in{from{opacity:0;transform:translateY(28px)}}`}</style>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
