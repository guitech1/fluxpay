"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  ShieldCheck,
  Building2,
  Users,
  CreditCard,
  Banknote,
  Webhook,
  ScrollText,
  Settings,
  Activity,
  ArrowLeft,
  Headphones,
  Network,
  Trophy,
  Radio,
  ShieldAlert,
  Bell,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { FluxMark } from "@/components/brand/FluxLogo";
import { SessionWarmup } from "@/components/dashboard/SessionWarmup";

const NAV = [
  { href: "/admin", label: "Visão geral", icon: ShieldCheck },
  { href: "/admin/control-room", label: "Sala de controle", icon: Radio },
  { href: "/admin/antifraud", label: "Antifraude", icon: ShieldAlert },
  { href: "/admin/organizations", label: "Contas", icon: Building2 },
  { href: "/admin/users", label: "Usuários", icon: Users },
  { href: "/admin/payments", label: "Pagamentos", icon: CreditCard },
  { href: "/admin/withdrawals", label: "Saques", icon: Banknote },
  { href: "/admin/notifications", label: "Notificações", icon: Bell },
  { href: "/admin/webhooks", label: "Webhooks", icon: Webhook },
  { href: "/admin/acquirers", label: "Adquirentes", icon: Network },
  { href: "/admin/ranking", label: "Ranking", icon: Trophy },
  { href: "/admin/audit", label: "Auditoria", icon: ScrollText },
  { href: "/admin/support", label: "Suporte", icon: Headphones },
  { href: "/admin/settings", label: "Configurações", icon: Settings },
  { href: "/admin/product-features", label: "Produtos", icon: Activity },
];

export function AdminShell({
  email,
  role,
  environment,
  children,
}: {
  email: string;
  role: string;
  environment: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function switchEnv() {
    const next = environment === "live" ? "test" : "live";
    document.cookie = `fluxpay_env=${next}; path=/; max-age=31536000; samesite=lax`;
    startTransition(() => router.refresh());
  }

  return (
    <div className="min-h-screen bg-flux-black">
      <SessionWarmup />
      <header className="border-b border-flux-border bg-flux-dark">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 h-16 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <FluxMark className="w-8 h-8 shrink-0" />
            <div>
              <div className="font-semibold tracking-tight leading-none">FluxPay Admin</div>
              <div className="text-[11px] text-flux-muted mt-0.5">{email}</div>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={switchEnv}
              disabled={pending}
              className="btn-secondary !min-h-0 !py-1.5 !px-3 text-xs"
            >
              Ambiente: {environment === "live" ? "produção" : "teste"}
            </button>
            <Link href="/dashboard" className="btn-secondary !min-h-0 !py-1.5 !px-3 text-xs inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Painel
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 flex flex-col lg:flex-row gap-6">
        <aside className="lg:w-56 shrink-0">
          <nav className="space-y-0.5">
            {NAV.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-flux-red/15 text-white"
                      : "text-flux-muted hover:text-white hover:bg-white/5"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
