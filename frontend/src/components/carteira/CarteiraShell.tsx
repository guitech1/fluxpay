"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { WalletNav } from "./WalletNav";
import { AnalysisWaiting } from "./AnalysisWaiting";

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

  const needsCadastro = walletKycState === "none" || walletKycState === "needs_kyc";
  const inReview = walletKycState === "in_review";
  const approved = walletKycState === "approved";

  useEffect(() => {
    applyWalletTheme(theme);
    return () => {
      document.documentElement.classList.remove("light");
    };
  }, [theme]);

  useEffect(() => {
    if (needsCadastro) {
      if (isCadastroPath(pathname)) return;
      router.replace("/dashboard/carteira/cadastro");
      return;
    }
    if (inReview) {
      if (isCadastroPath(pathname) || isCarteiraRoot(pathname)) return;
      router.replace("/dashboard/carteira");
    }
  }, [needsCadastro, inReview, pathname, router]);

  const backHref =
    isCarteiraRoot(pathname) || isCadastroPath(pathname) ? "/dashboard" : "/dashboard/carteira";

  const backLabel =
    isCarteiraRoot(pathname) || isCadastroPath(pathname) ? "Painel" : "Carteira";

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
