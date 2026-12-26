"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { authError } from "@/lib/labels";
import { FluxLogo } from "@/components/brand/FluxLogo";
import { TurnstileWidget, resetTurnstile } from "@/components/TurnstileWidget";

function onlyDigits(v: string): string {
  return v.replace(/\D/g, "");
}

function formatCpf(v: string): string {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Validação básica de CPF (dígitos verificadores). */
function isValidCpf(raw: string): boolean {
  const cpf = onlyDigits(raw);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(cpf[i]) * (10 - i);
  let d1 = (sum * 10) % 11;
  if (d1 === 10) d1 = 0;
  if (d1 !== Number(cpf[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(cpf[i]) * (11 - i);
  let d2 = (sum * 10) % 11;
  if (d2 === 10) d2 = 0;
  return d2 === Number(cpf[10]);
}

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const siteKeyConfigured = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const name = fullName.trim();
    if (name.length < 3) {
      setError("Informe seu nome completo.");
      return;
    }
    if (!isValidCpf(cpf)) {
      setError("Informe um CPF válido.");
      return;
    }
    if (password.length < 8) {
      setError("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (!acceptedPrivacy) {
      setError("Aceite a Política de Privacidade para criar a conta.");
      return;
    }
    if (siteKeyConfigured && !captchaToken) {
      setError("Complete a verificação de segurança antes de continuar.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const cpfDigits = onlyDigits(cpf);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          cpf: cpfDigits,
          privacy_accepted_at: new Date().toISOString(),
        },
        ...(captchaToken ? { captchaToken } : {}),
      },
    });
    setLoading(false);

    if (error) {
      resetTurnstile();
      setCaptchaToken(null);
      const msg = error.message || "";
      if (/users_cpf_unique|duplicate key.*cpf/i.test(msg)) {
        setError("Este CPF já está cadastrado.");
      } else {
        setError(authError(msg));
      }
      return;
    }

    if (data.user?.id) {
      await supabase
        .from("users")
        .update({ full_name: name, cpf: cpfDigits })
        .eq("id", data.user.id);
    }

    if (data.session) {
      window.location.href = "/onboarding";
      return;
    }

    setDone(true);
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-flux-black px-4">
        <div className="card max-w-sm text-center">
          <h1 className="text-lg font-semibold mb-2">Confira seu e-mail</h1>
          <p className="text-sm text-flux-muted">
            Enviamos um link de confirmação para <strong className="text-white">{email}</strong>.
            Depois de confirmar, faça login para continuar.
          </p>
          <Link href="/login" className="btn-secondary inline-block mt-6">
            Ir para o login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-flux-black surface-grid px-4 py-10">
      <div className="w-full max-w-sm">
        <FluxLogo className="justify-center w-full mb-8" />

        <div className="card">
          <h1 className="text-lg font-semibold mb-1">Criar conta</h1>
          <p className="text-sm text-flux-muted mb-6">Comece a usar a FluxPay</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Nome completo</label>
              <input
                required
                className="input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Como no documento"
                autoComplete="name"
              />
            </div>
            <div>
              <label className="label">CPF</label>
              <input
                required
                className="input"
                value={cpf}
                onChange={(e) => setCpf(formatCpf(e.target.value))}
                placeholder="000.000.000-00"
                inputMode="numeric"
                autoComplete="off"
              />
            </div>
            <div>
              <label className="label">E-mail</label>
              <input
                type="email"
                required
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@empresa.com"
                autoComplete="email"
              />
            </div>
            <div>
              <label className="label">Senha</label>
              <input
                type="password"
                required
                minLength={8}
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                autoComplete="new-password"
              />
            </div>

            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={acceptedPrivacy}
                onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 rounded border-flux-border bg-flux-gray text-flux-red focus:ring-flux-red/40"
              />
              <span className="text-sm text-flux-muted leading-snug">
                Li e aceito a{" "}
                <Link
                  href="/privacidade"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-flux-red hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  Política de Privacidade
                </Link>
              </span>
            </label>

            <TurnstileWidget onToken={setCaptchaToken} />

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={
                loading ||
                !acceptedPrivacy ||
                (siteKeyConfigured && !captchaToken)
              }
              className="btn-primary w-full"
            >
              {loading ? "Criando..." : "Criar conta"}
            </button>
          </form>
        </div>

        <p className="text-sm text-flux-muted text-center mt-6">
          Já tem conta?{" "}
          <Link href="/login" className="text-flux-red hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}
