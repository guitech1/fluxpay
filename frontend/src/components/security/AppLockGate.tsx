"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Fingerprint, Loader2, KeyRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  biometricsSupported,
  hasBiometricCredential,
  isAppLockEnabled,
  isAppUnlocked,
  markAppLocked,
  markAppUnlocked,
  registerBiometric,
  setAppLockEnabled,
  verifyBiometric,
} from "@/lib/app-lock";

type Mode = "choose" | "password" | "setup";

/**
 * Tela de bloqueio estilo banco: digital ou senha da conta.
 * Envolve o painel quando o bloqueio está ativo e a sessão ainda não desbloqueou.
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
    const enabled = isAppLockEnabled();
    const unlocked = isAppUnlocked();
    setBioOk(biometricsSupported());
    setHasCred(hasBiometricCredential());
    setLocked(enabled && !unlocked);
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    // Bloqueia de novo ao voltar pro app depois de um tempo em background
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt && Date.now() - hiddenAt > 60_000 && isAppLockEnabled()) {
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
      <div className="min-h-[100dvh] bg-white flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!locked) return <>{children}</>;

  return (
    <div className="fixed inset-0 z-[100] bg-white text-slate-900 flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-6 pt-10 pb-8">
        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-6">
          {mode === "password" ? (
            <KeyRound className="w-8 h-8 text-slate-600" />
          ) : (
            <Fingerprint className="w-8 h-8 text-slate-600" />
          )}
        </div>

        {mode === "choose" && (
          <>
            <h1 className="text-2xl font-semibold text-center leading-tight mb-2">
              {hasCred || bioOk
                ? "Entre no app com a sua digital"
                : "Desbloqueie para continuar"}
            </h1>
            <p className="text-sm text-slate-500 text-center mb-8 max-w-xs">
              Proteção estilo banco para quem usa a FluxPay instalada no celular.
            </p>

            {(hasCred || bioOk) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void unlockWithBio()}
                className="w-full max-w-sm h-12 rounded-full bg-[#3b5bdb] text-white font-medium text-base disabled:opacity-60"
              >
                {busy ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Aguarde…
                  </span>
                ) : hasCred ? (
                  "Usar digital"
                ) : (
                  "Ativar digital neste aparelho"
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
              className="mt-4 text-sm font-medium text-[#3b5bdb]"
            >
              Usar senha da conta
            </button>
          </>
        )}

        {mode === "setup" && (
          <>
            <h1 className="text-2xl font-semibold text-center mb-2">Ativar digital</h1>
            <p className="text-sm text-slate-500 text-center mb-8 max-w-xs">
              Na próxima vez você entra só com a digital deste celular.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void setupBio()}
              className="w-full max-w-sm h-12 rounded-full bg-[#3b5bdb] text-white font-medium disabled:opacity-60"
            >
              {busy ? "Registrando…" : "Registrar digital"}
            </button>
            <button
              type="button"
              className="mt-4 text-sm text-[#3b5bdb]"
              onClick={() => setMode("password")}
            >
              Prefiro usar senha
            </button>
          </>
        )}

        {mode === "password" && (
          <>
            <h1 className="text-2xl font-semibold text-center mb-2">Senha da conta</h1>
            <p className="text-sm text-slate-500 text-center mb-6">{email}</p>
            <div className="w-full max-w-sm space-y-3">
              <input
                type="password"
                autoComplete="current-password"
                placeholder="Sua senha"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void unlockWithPassword();
                }}
                className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none focus:border-[#3b5bdb]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void unlockWithPassword()}
                className="w-full h-12 rounded-full bg-[#3b5bdb] text-white font-medium disabled:opacity-60"
              >
                {busy ? "Validando…" : "Entrar"}
              </button>
              <button
                type="button"
                className="w-full text-sm text-[#3b5bdb]"
                onClick={() => {
                  setError(null);
                  setMode("choose");
                }}
              >
                Voltar
              </button>
            </div>
          </>
        )}

        {error && (
          <p className="mt-6 text-sm text-red-600 text-center max-w-sm" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="px-6 pb-10 text-center">
        {email && <p className="text-sm text-slate-500 mb-2">{email}</p>}
        <button
          type="button"
          onClick={() => void logout()}
          className="text-sm font-medium text-[#3b5bdb] underline underline-offset-2"
        >
          Encerrar sessão
        </button>
        {isAppLockEnabled() && (
          <button
            type="button"
            className="block mx-auto mt-4 text-xs text-slate-400"
            onClick={() => {
              setAppLockEnabled(false);
              markAppUnlocked();
              setLocked(false);
            }}
          >
            Desativar bloqueio neste aparelho
          </button>
        )}
      </div>
    </div>
  );
}
