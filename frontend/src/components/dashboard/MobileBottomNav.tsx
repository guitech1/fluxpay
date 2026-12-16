"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  CreditCard,
  Wallet,
  Banknote,
  Link2,
  Landmark,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { FluxMark } from "@/components/brand/FluxLogo";

const ITEMS: {
  href: string;
  label: string;
  icon: React.ElementType;
  center?: boolean;
}[] = [
  { href: "/dashboard/payments", label: "Pagamentos", icon: CreditCard },
  { href: "/dashboard/carteira", label: "Digital", icon: Landmark },
  { href: "/dashboard", label: "FluxPay", icon: FluxMark, center: true },
  { href: "/dashboard/fluxpay-card", label: "Card", icon: Banknote },
  { href: "/dashboard/wallet", label: "Extrato", icon: Wallet },
  { href: "/dashboard/payment-links", label: "Link", icon: Link2 },
];

function isActive(pathname: string, href: string): boolean {
  const base = href.split("?")[0];
  if (base === "/dashboard") return pathname === "/dashboard";
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (!pathname?.startsWith("/dashboard")) return null;

  function go(href: string) {
    startTransition(() => {
      router.push(href);
    });
  }

  return (
    <nav
      className="lg:hidden fixed bottom-3 inset-x-3 z-40"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Navegação principal"
    >
      <div
        className={cn(
          "rounded-full border border-white/15",
          "bg-white/10 backdrop-blur-xl",
          "shadow-[0_8px_32px_rgba(0,0,0,0.45)]",
          "px-1.5 py-1"
        )}
      >
        <ul className="grid grid-cols-6 h-14 items-center">
          {ITEMS.map((item) => {
            const active = isActive(pathname || "", item.href);
            const Icon = item.icon;
            return (
              <li key={item.href} className="relative flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => go(item.href)}
                  disabled={pending}
                  className={cn(
                    "w-full h-full flex flex-col items-center justify-center gap-0.5 text-[0.6rem]",
                    active ? "text-white" : "text-white/55"
                  )}
                >
                  {item.center ? (
                    <span
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center",
                        "bg-white/20 border border-white/25 backdrop-blur-md",
                        "shadow-inner"
                      )}
                    >
                      <Icon className="w-5 h-5 text-white" />
                    </span>
                  ) : (
                    <>
                      <span
                        className={cn(
                          "flex items-center justify-center rounded-full transition-colors",
                          active && "bg-white/15 px-2.5 py-1"
                        )}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                      </span>
                      <span className="truncate max-w-full px-0.5">{item.label}</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
