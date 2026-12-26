"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Fingerprint, Loader2, KeyRound, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  biometricsSupported,
  hasBiometricCredential,
  isAppUnlocked,
  markAppLocked,
  markAppUnlocked,
  registerBiometric,
  verifyBiometric,
} from "@/lib/app-lock";
import { FluxMark } from "@/components/brand/FluxLogo";

type Mode = "choose" | "password" | "setup";

/**
 * Bloqueio obrigatório: digital ou senha da conta.
 * Não há opção de desativar neste aparelho.
 */
export function AppLockGate({
  children,
  userEmail,
}: {
  children: ReactNode;
  userEmail?: string | null;
}) {
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [mode, setMode] = useState<Mode>("choose");
  const [email, setEmail] = useState(userEmail || "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bioOk, setBioOk] = useState(false);
  const [hasCred, setHasCred] = useState(false);

  const refresh = useCallback(() => {
    const unlocked = isAppUnlocked();
    setBioOk(biometricsSupported());
    setHasCred(hasBiometricCredential());
    setLocked(!unlocked);
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt && Date.now() - hiddenAt > 60_000) {
        markAppLocked();
        setLocked(true);
        setMode("choose");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refresh]);

  useEffect(() => {
    if (userEmail) setEmail(userEmail);
    else {
      const supabase = createClient();
      void supabase.auth.getUser().then(({ data }) => {
        if (data.user?.email) setEmail(data.user.email);
      });
    }
  }, [userEmail]);

  async function unlockWithBio() {
    setBusy(true);
    setError(null);
    try {
      if (!hasBiometricCredential()) {
        setMode("setup");
        setBusy(false);
        return;
      }
      const ok = await verifyBiometric();
      if (!ok) {
        setError("Não foi possível validar a digital. Tente de novo ou use a senha.");
        setBusy(false);
        return;
      }
      markAppUnlocked();
      setLocked(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha na biometria.");
    } finally {
      setBusy(false);
    }
  }

  async function setupBio() {
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.id || !user.email) {
        setError("Sessão inválida. Entre de novo.");
        setBusy(false);
        return;
      }
      await registerBiometric(user.id, user.email);
      markAppUnlocked();
      setHasCred(true);
      setLocked(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível ativar a digital.");
    } finally {
      setBusy(false);
    }
  }

  async function unlockWithPassword() {
    if (!email || password.length < 6) {
      setError("Informe a senha da conta.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (authError) {
        setError("Senha incorreta.");
        setBusy(false);
        return;
      }
      markAppUnlocked();
      setPassword("");
      setLocked(false);
    } catch {
      setError("Não foi possível validar a senha.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    const supabase = createClient();
    markAppLocked();
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  if (!ready) {
    return (
      <div className="min-h-[100dvh] bg-flux-black flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-flux-red" />
      </div>
    );
  }

  if (!locked) return <>{children}</>;

  return (
    <div className="fixed inset-0 z-[100] bg-flux-black text-white flex flex-col overflow-hidden">
      {/* Fundo animado */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[120%] h-[50%] rounded-full bg-flux-red/20 blur-[100px] lp-pulse-glow" />
        <div
          className="absolute bottom-0 right-[-20%] w-[70%] h-[40%] rounded-full bg-flux-red/10 blur-[90px] lp-pulse-glow"
          style={{ animationDelay: "1.4s" }}
        />
        <div className="absolute inset-0 opacity-[0.07]" style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, #FC0019 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }} />
      </div>

      <div className="relative flex-1 flex flex-col items-center justify-center px-6 pt-10 pb-8">
        {/* Ícone com anéis */}
        <div className="relative mb-8 animate-flux-fade-up">
          <div className="absolute inset-0 -m-4 rounded-full border border-flux-red/20 scale-110 lp-pulse-glow" />
          <div
            className="absolute inset-0 -m-8 rounded-full border border-flux-red/10 scale-125 lp-pulse-glow"
            style={{ animationDelay: "0.6s" }}
          />
          <div className="w-20 h-20 rounded-full bg-flux-red/15 border border-flux-red/30 flex items-center justify-center shadow-[0_0_40px_rgba(252,0,25,0.25)]">
            {mode === "password" ? (
              <KeyRound className="w-9 h-9 text-flux-red" />
            ) : (
              <Fingerprint className="w-9 h-9 text-flux-red" />
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 mb-2 animate-flux-fade-up" style={{ animationDelay: "0.05s" }}>
          <FluxMark className="w-5 h-5" />
          <span className="text-xs font-medium tracking-[0.2em] text-flux-muted uppercase">
            Segurança FluxPay
          </span>
        </div>

        {mode === "choose" && (
          <div className="w-full max-w-sm flex flex-col items-center animate-flux-fade-up" style={{ animationDelay: "0.1s" }}>
            <h1 className="text-2xl font-semibold text-center leading-tight mb-2">
              Desbloqueie o painel
            </h1>
            <p className="text-sm text-flux-muted text-center mb-8 max-w-xs">
              Entre com a digital ou com a senha da conta.
            </p>

            {(hasCred || bioOk) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void unlockWithBio()}
                className="btn-primary w-full max-w-sm h-12 text-base disabled:opacity-60"
              >
                {busy ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Aguarde…
                  </span>
                ) : hasCred ? (
                  <>
                    <Fingerprint className="w-4 h-4" />
                    Usar digital
                  </>
                ) : (
                  <>
                    <Shield className="w-4 h-4" />
                    Ativar digital neste aparelho
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError(null);
                setMode("password");
              }}
              className="mt-4 text-sm font-medium text-flux-muted hover:text-white transition-colors"
            >
              Usar senha da conta
            </button>
          </div>
        )}

        {mode === "setup" && (
          <div className="w-full max-w-sm flex flex-col items-center animate-flux-fade-up">
            <h1 className="text-2xl font-semibold text-center mb-2">Ativar digital</h1>
            <p className="text-sm text-flux-muted text-center mb-8 max-w-xs">
              Na próxima vez você entra só com a digital deste celular.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void setupBio()}
              className="btn-primary w-full max-w-sm h-12 disabled:opacity-60"
            >
              {busy ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Registrando…
                </span>
              ) : (
                <>
                  <Fingerprint className="w-4 h-4" />
                  Registrar digital
                </>
              )}
            </button>
            <button
              type="button"
              className="mt-4 text-sm text-flux-muted hover:text-white transition-colors"
              onClick={() => setMode("password")}
            >
              Prefiro usar senha
            </button>
          </div>
        )}

        {mode === "password" && (
          <div className="w-full max-w-sm flex flex-col items-center animate-flux-fade-up">
            <h1 className="text-2xl font-semibold text-center mb-2">Senha da conta</h1>
            <p className="text-sm text-flux-muted text-center mb-6 break-all">{email}</p>
            <div className="w-full space-y-3">
              <input
                type="password"
                autoComplete="current-password"
                placeholder="Sua senha"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void unlockWithPassword();
                }}
                className="input"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void unlockWithPassword()}
                className="btn-primary w-full h-12 disabled:opacity-60"
              >
                {busy ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Validando…
                  </span>
                ) : (
                  "Entrar"
                )}
              </button>
              <button
                type="button"
                className="w-full text-sm text-flux-muted hover:text-white transition-colors"
                onClick={() => {
                  setError(null);
                  setMode("choose");
                }}
              >
                Voltar
              </button>
            </div>
          </div>
        )}

        {error && (
          <p
            className="mt-6 text-sm text-red-400 text-center max-w-sm animate-flux-fade-up"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>

      <div className="relative px-6 pb-10 text-center">
        {email && (
          <p className="text-sm text-flux-muted mb-2 break-all">{email}</p>
        )}
        <button
          type="button"
          onClick={() => void logout()}
          className="text-sm font-medium text-flux-red hover:text-white transition-colors underline underline-offset-2"
        >
          Encerrar sessão
        </button>
      </div>
    </div>
  );
}
