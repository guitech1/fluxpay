"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Wrench } from "lucide-react";
import { WalletNav } from "./WalletNav";
import { AnalysisWaiting } from "./AnalysisWaiting";
import { dashboardFetch } from "@/lib/dashboard-api";

export type WalletKycState = "none" | "needs_kyc" | "in_review" | "approved";

function isCadastroPath(pathname: string): boolean {
  return pathname === "/dashboard/carteira/cadastro" || pathname.endsWith("/carteira/cadastro");
}

function isCarteiraRoot(pathname: string): boolean {
  return pathname === "/dashboard/carteira" || pathname === "/dashboard/wallet";
}

function applyWalletTheme(theme: "dark" | "light") {
  if (typeof document === "undefined") return;
  const root = document.querySelector(".fxb") as HTMLElement | null;
  if (root) root.setAttribute("data-theme", theme);
  document.documentElement.classList.toggle("light", theme === "light");
}

/**
 * Shell client da carteira.
 * No mobile o chrome do dashboard some — o botão voltar PRECISA ficar fixo no topo.
 * Também respeita a manutenção global da carteira digital.
 */
export function CarteiraShell({
  walletKycState,
  theme = "dark",
  children,
}: {
  walletKycState: WalletKycState;
  theme?: "dark" | "light";
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const [maintenance, setMaintenance] = useState<{
    loading: boolean;
    enabled: boolean;
    message: string;
  }>({
    loading: true,
    enabled: false,
    message: "Carteira digital em manutenção.",
  });

  const needsCadastro = walletKycState === "none" || walletKycState === "needs_kyc";
  const inReview = walletKycState === "in_review";
  const approved = walletKycState === "approved";

  useEffect(() => {
    applyWalletTheme(theme);
    return () => {
      document.documentElement.classList.remove("light");
    };
  }, [theme]);

  // Verifica status de manutenção da carteira digital
  useEffect(() => {
    let cancelled = false;

    async function checkMaintenance() {
      try {
        const res = await dashboardFetch<{ data: { enabled: boolean; message: string } }>(
          "/digital-account/maintenance"
        );
        if (cancelled) return;
        setMaintenance({
          loading: false,
          enabled: Boolean(res?.data?.enabled),
          message: res?.data?.message || "Carteira digital em manutenção.",
        });
      } catch {
        if (cancelled) return;
        // Em caso de erro na consulta, não bloqueia (fail-open para não trancar usuários por falha de rede)
        setMaintenance({
          loading: false,
          enabled: false,
          message: "Carteira digital em manutenção.",
        });
      }
    }

    checkMaintenance();
    // Re-checa a cada 20s enquanto a página estiver aberta
    const interval = setInterval(checkMaintenance, 20_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (maintenance.enabled || maintenance.loading) return;
    if (needsCadastro) {
      if (isCadastroPath(pathname)) return;
      router.replace("/dashboard/carteira/cadastro");
      return;
    }
    if (inReview) {
      if (isCadastroPath(pathname) || isCarteiraRoot(pathname)) return;
      router.replace("/dashboard/carteira");
    }
  }, [needsCadastro, inReview, pathname, router, maintenance.enabled, maintenance.loading]);

  const backHref =
    isCarteiraRoot(pathname) || isCadastroPath(pathname) ? "/dashboard" : "/dashboard/carteira";

  const backLabel =
    isCarteiraRoot(pathname) || isCadastroPath(pathname) ? "Painel" : "Carteira";

  // Tela de manutenção da carteira digital
  if (maintenance.enabled) {
    return (
      <>
        <header
          className="fxb-sticky-bar"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 50,
            marginBottom: "0.75rem",
            paddingTop: "0.35rem",
            paddingBottom: "0.35rem",
            background: "var(--fx-bg, #0a0a0c)",
            borderBottom: "1px solid var(--fx-line, rgba(255,255,255,0.08))",
          }}
        >
          <div className="fxb-head fxb-rise" style={{ marginBottom: 0 }}>
            <Link
              href="/dashboard"
              className="fxb-back"
              aria-label="Voltar para o Painel"
              style={{ minWidth: 44, minHeight: 44 }}
            >
              <ArrowLeft size={18} />
            </Link>
            <div className="fxb-head-text">
              <h1 style={{ fontSize: "1.15rem" }}>Carteira Digital</h1>
              <p style={{ fontSize: "0.75rem", opacity: 0.7, marginTop: 2 }}>Em manutenção</p>
            </div>
          </div>
        </header>

        <div className="fxb-page" style={{ paddingTop: "2.5rem" }}>
          <div
            className="fxb-empty fxb-rise"
            style={{
              textAlign: "center",
              padding: "2.5rem 1.25rem",
              borderRadius: 16,
              background: "var(--fx-card, rgba(255,255,255,0.04))",
              border: "1px solid var(--fx-line, rgba(255,255,255,0.08))",
            }}
          >
            <span
              className="fxb-round fxb-round--lg"
              style={{ margin: "0 auto 1rem", display: "flex", width: 56, height: 56 }}
            >
              <Wrench size={26} />
            </span>
            <h3 style={{ fontSize: "1.15rem", marginBottom: 8 }}>Carteira em manutenção</h3>
            <p style={{ opacity: 0.8, maxWidth: 360, margin: "0 auto 1.25rem" }}>
              {maintenance.message}
            </p>
            <Link href="/dashboard" className="fxb-link-pill" style={{ display: "inline-flex" }}>
              Voltar ao painel
            </Link>
          </div>
        </div>
      </>
    );
  }

  // Ainda carregando o status de manutenção — evita flash da carteira
  if (maintenance.loading) {
    return (
      <div className="fxb-page" style={{ paddingTop: "3rem", textAlign: "center", opacity: 0.6 }}>
        <p>Carregando…</p>
      </div>
    );
  }

  return (
    <>
      <header
        className="fxb-sticky-bar"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          marginBottom: "0.75rem",
          paddingTop: "0.35rem",
          paddingBottom: "0.35rem",
          background: "var(--fx-bg, #0a0a0c)",
          borderBottom: "1px solid var(--fx-line, rgba(255,255,255,0.08))",
        }}
      >
        <div className="fxb-head fxb-rise" style={{ marginBottom: 0 }}>
          <Link
            href={backHref}
            className="fxb-back"
            aria-label={`Voltar para ${backLabel}`}
            style={{ minWidth: 44, minHeight: 44 }}
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="fxb-head-text">
            <h1 style={{ fontSize: "1.15rem" }}>Carteira Digital</h1>
            <p style={{ fontSize: "0.75rem", opacity: 0.7, marginTop: 2 }}>Toque na seta para voltar</p>
          </div>
        </div>
      </header>

      {approved ? <WalletNav /> : null}

      {inReview && isCarteiraRoot(pathname) ? (
        <div className="fxb-page">
          <AnalysisWaiting />
        </div>
      ) : (
        <div className="fxb-page">{children}</div>
      )}
    </>
  );
}
