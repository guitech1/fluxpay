"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const SESSION_HIDE_KEY = "fluxpay_install_hide_session";

function isStandaloneApp(): boolean {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia?.("(display-mode: standalone)").matches;
  const ios = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(mq || ios);
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/**
 * Banner de instalação do app (PWA).
 * - Instalado (standalone) → não aparece
 * - Não instalado → aparece de novo em toda visita (só some nesta sessão se clicar em "Agora não")
 */
export function InstallAppPrompt() {
  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isStandaloneApp()) {
      setVisible(false);
      return;
    }
    if (sessionStorage.getItem(SESSION_HIDE_KEY) === "1") return;

    setIosHint(isIos());
    setVisible(true);

    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setVisible(true);
    };
    const onInstalled = () => {
      setVisible(false);
      setDeferred(null);
      sessionStorage.removeItem(SESSION_HIDE_KEY);
    };

    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);

    // Reage se o usuário instalar / abrir em standalone depois
    const mq = window.matchMedia?.("(display-mode: standalone)");
    const onMq = () => {
      if (isStandaloneApp()) setVisible(false);
    };
    mq?.addEventListener?.("change", onMq);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
      mq?.removeEventListener?.("change", onMq);
    };
  }, []);

  async function install() {
    if (!deferred) {
      // iOS / browser sem prompt nativo: só mostra o dica
      setIosHint(true);
      return;
    }
    setBusy(true);
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") {
        setVisible(false);
      }
      setDeferred(null);
    } catch {
      /* usuário fechou o prompt do browser */
    } finally {
      setBusy(false);
    }
  }

  function hideForSession() {
    sessionStorage.setItem(SESSION_HIDE_KEY, "1");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-[4.75rem] lg:bottom-6 inset-x-3 sm:inset-x-auto sm:right-6 sm:left-auto z-[45] sm:max-w-sm"
      role="dialog"
      aria-label="Instalar aplicativo FluxPay"
    >
      <div className="rounded-2xl border border-white/15 bg-[#141414]/95 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.55)] p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-flux-red/15 border border-flux-red/30 flex items-center justify-center shrink-0">
            <Download className="w-5 h-5 text-flux-red" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">Instale o app FluxPay</p>
            <p className="text-xs text-flux-muted mt-1 leading-relaxed">
              Acesso rápido na tela inicial, experiência de aplicativo e notificações.
            </p>
          </div>
          <button
            type="button"
            onClick={hideForSession}
            className="text-flux-muted hover:text-white p-1 -m-1"
            aria-label="Fechar por agora"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {iosHint && !deferred ? (
          <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-xs text-flux-muted leading-relaxed">
            No iPhone/iPad: toque em{" "}
            <span className="inline-flex items-center gap-1 text-white font-medium">
              <Share className="w-3.5 h-3.5" /> Compartilhar
            </span>{" "}
            e depois em <span className="text-white font-medium">Adicionar à Tela de Início</span>.
          </div>
        ) : null}

        <div className="flex gap-2">
          <button
            type="button"
            className="btn-secondary !min-h-0 !py-2 text-xs flex-1"
            onClick={hideForSession}
          >
            Agora não
          </button>
          <button
            type="button"
            className="btn-primary !min-h-0 !py-2 text-xs flex-1"
            disabled={busy}
            onClick={() => void install()}
          >
            {busy ? "Abrindo…" : deferred ? "Instalar" : iosHint ? "Como instalar" : "Instalar"}
          </button>
        </div>
      </div>
    </div>
  );
}
