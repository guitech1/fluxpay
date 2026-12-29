"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppLockGate } from "@/components/security/AppLockGate";

function isCarteiraDigitalRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  // Apenas a Carteira Digital (conta digital / KYC / Pix app-like).
  // /dashboard/wallet (extrato + saque) DEVE manter sidebar e bottom nav.
  return (
    pathname === "/dashboard/carteira" ||
    pathname.startsWith("/dashboard/carteira/")
  );
}

/**
 * Decide se o chrome do painel (Sidebar, Topbar, bottom nav, suporte)
 * aparece. Nas rotas da carteira digital renderiza só o conteúdo,
 * para ocupar a tela inteira no celular e no desktop.
 * Extrato/saque (/dashboard/wallet) fica com o chrome normal.
 */
export function DashboardChrome({
  sidebar,
  topbar,
  statusBanner,
  notificationBanner,
  mobileNav,
  supportWidget,
  userEmail,
  children,
}: {
  sidebar: ReactNode;
  topbar: ReactNode;
  statusBanner?: ReactNode;
  notificationBanner?: ReactNode;
  mobileNav: ReactNode;
  supportWidget: ReactNode;
  userEmail?: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const carteiraOnly = isCarteiraDigitalRoute(pathname);

  const body = carteiraOnly ? (
    <div className="min-h-[100dvh] bg-flux-black text-white">{children}</div>
  ) : (
    <div className="flex min-h-screen bg-flux-black">
      {sidebar}
      <div className="flex-1 flex flex-col min-w-0">
        {topbar}
        {statusBanner}
        {notificationBanner}
        <main className="flex-1 pb-20 lg:pb-0">
          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">{children}</div>
        </main>
      </div>
      {mobileNav}
      {supportWidget}
    </div>
  );

  return <AppLockGate userEmail={userEmail}>{body}</AppLockGate>;
}
