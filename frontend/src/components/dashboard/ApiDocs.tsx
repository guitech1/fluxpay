import { CopyButton } from "./ui-client";
import { SectionTitle } from "./ui";
import type { Environment } from "@/lib/types";

/**
 * Documentação da API FluxPay — referência profissional para integradores.
 * Alinhada às rotas reais em backend/src/routes/*.
 */

function Endpoint({
  method,
  path,
  children,
}: {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  children: React.ReactNode;
}) {
  const color =
    method === "GET"
      ? "bg-sky-500/10 text-sky-300"
      : method === "POST"
        ? "bg-emerald-500/10 text-emerald-300"
        : method === "PATCH"
          ? "bg-amber-500/10 text-amber-300"
          : "bg-red-500/10 text-red-300";
  return (
    <div className="flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-4 py-3 border-b border-flux-border last:border-0">
      <div className="flex items-center gap-2 sm:w-80 shrink-0">
        <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${color}`}>{method}</span>
        <code className="font-mono text-xs break-all">{path}</code>
      </div>
      <div className="text-sm text-flux-muted min-w-0">{children}</div>
    </div>
  );
}
