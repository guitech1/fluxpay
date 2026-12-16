import Link from "next/link";
import { Wallet, Clock, CheckCircle, XCircle, CreditCard, Plus } from "lucide-react";
import { requireDashboardContext, canWrite } from "@/lib/dashboard-server";
import { formatCurrency, formatDate } from "@/lib/utils";
import { OverviewCharts, type DailyPoint } from "@/components/dashboard/OverviewCharts";
import { StatusBadge, Table, Mono, EmptyState } from "@/components/dashboard/ui";
import type { Payment } from "@/lib/types";

export const dynamic = "force-dynamic";

function startOfDayUTC(daysAgo: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d;
}

function timeGreeting(): string {
  const hourStr = new Date().toLocaleString("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "numeric",
    hour12: false,
  });
  const h = Number(hourStr);
  if (h >= 5 && h < 12) return "Bom dia";
  if (h >= 12 && h < 18) return "Boa tarde";
  return "Boa noite";
}

function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ElementType;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const tones = {
    default: "text-flux-muted",
    success: "text-emerald-400",
    warning: "text-amber-400",
    danger: "text-red-400",
  };
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs sm:text-sm text-flux-muted">{label}</span>
        <Icon className={`w-3.5 h-3.5 ${tones[tone]}`} />
      </div>
      <div className="text-xl sm:text-2xl font-semibold tracking-tight">{value}</div>
      {hint && <div className="text-[11px] sm:text-xs text-flux-muted mt-1">{hint}</div>}
    </div>
  );
}

export default async function OverviewPage() {
  const { supabase, organization, environment, role } = await requireDashboardContext();
  const write = canWrite(role);
  const greet = timeGreeting();
  const since = startOfDayUTC(13).toISOString();

  const [{ data: payments }, { data: balance }, blockRes] = await Promise.all([
    supabase
      .from("payments")
      .select("id, amount, currency, status, payment_type, created_at, payer_name, payer_document, customers(id, name, email)")
      .eq("environment", environment)
      .gte("created_at", since)
      .order("created_at", { ascending: false }),
    supabase.rpc("get_organization_balance", {
      p_organization_id: organization.id,
      p_environment: environment,
    }),
    supabase
      .from("organization_balance_blocks")
      .select("amount_cents")
      .eq("organization_id", organization.id)
      .eq("environment", environment)
      .maybeSingle(),
  ]);

  const blockRow = blockRes.data;

  const { data: recent } = await supabase
    .from("payments")
    .select("id, amount, currency, status, payment_type, created_at, payer_name, payer_document, customers(id, name, email)")
    .eq("environment", environment)
    .order("created_at", { ascending: false })
    .limit(8);

  const rows = (payments || []) as unknown as Payment[];
  const approved = rows.filter((p) => p.status === "succeeded");
  const pending = rows.filter((p) => p.status === "pending" || p.status === "processing");
  const failed = rows.filter((p) => ["failed", "expired", "canceled"].includes(p.status));
  const approvedTotal = approved.reduce((sum, p) => sum + p.amount, 0);
  const approvalRate = rows.length ? Math.round((approved.length / rows.length) * 100) : 0;

  const series: DailyPoint[] = Array.from({ length: 14 }, (_, i) => {
    const day = startOfDayUTC(13 - i);
    const key = day.toISOString().slice(0, 10);
    const ofDay = rows.filter((p) => p.created_at.slice(0, 10) === key);
    return {
      date: `${key.slice(8, 10)}/${key.slice(5, 7)}`,
      amount: ofDay.filter((p) => p.status === "succeeded").reduce((s, p) => s + p.amount, 0),
      count: ofDay.length,
    };
  });

  const balanceRows = (balance || []) as { currency: string; available: number; pending: number }[];
  const primary = balanceRows[0];
  const ledgerAvailable = primary?.available ?? 0;
  const blocked = Math.max(0, Number(blockRow?.amount_cents || 0));
  const available = Math.max(0, ledgerAvailable - blocked);
  const currency = primary?.currency || "BRL";

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight truncate">
            {greet}, {organization.name}
          </h1>
        </div>
        <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
          <Link
            href="/dashboard/carteira"
            className="btn-secondary !min-h-0 !py-1.5 !px-3 text-xs inline-flex items-center justify-center gap-1.5"
          >
            <Wallet className="w-3.5 h-3.5" />
            Carteira
          </Link>
          {write ? (
            <Link
              href="/dashboard/payments/new"
              className="btn-primary !min-h-0 !py-1.5 !px-3 text-xs inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Cobrança
            </Link>
          ) : null}
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="grid grid-cols-2 divide-x divide-flux-border">
          <div className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs sm:text-sm text-flux-muted">Saldo disponível</span>
              <Wallet className="w-3.5 h-3.5 text-flux-muted" />
            </div>
            <div className="text-xl sm:text-2xl font-semibold tracking-tight">
              {formatCurrency(available, currency)}
            </div>
          </div>
          <div className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs sm:text-sm text-flux-muted">Saldo bloqueado</span>
              <Clock className="w-3.5 h-3.5 text-red-400" />
            </div>
            <div className="text-xl sm:text-2xl font-semibold tracking-tight text-red-400">
              {formatCurrency(blocked, currency)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <MetricCard
          label="Aprovado (14 dias)"
          value={formatCurrency(approvedTotal)}
          hint={`${approved.length} transações`}
          icon={CheckCircle}
          tone="success"
        />
        <MetricCard
          label="Pendentes"
          value={String(pending.length)}
          hint="PIX aguardando"
          icon={Clock}
          tone="warning"
        />
        <MetricCard
          label="Taxa de aprovação"
          value={`${approvalRate}%`}
          hint={failed.length ? `${failed.length} falhas/expirados` : "Sem recusas"}
          icon={failed.length ? XCircle : CreditCard}
          tone={failed.length ? "danger" : "default"}
        />
        <MetricCard
          label="Movimentação"
          value={String(rows.length)}
          hint="últimos 14 dias"
          icon={CreditCard}
        />
      </div>

      <OverviewCharts data={series} />

      <div className="card overflow-hidden p-0">
        <div className="px-4 sm:px-6 py-3 border-b border-flux-border flex items-center justify-between">
          <h2 className="font-medium text-sm sm:text-base">Últimas transações</h2>
          <Link href="/dashboard/payments" className="text-xs sm:text-sm text-flux-red hover:underline">
            Ver todas
          </Link>
        </div>

        {(recent || []).length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Nenhuma transação ainda"
              description="Quando houver cobranças, elas aparecem aqui."
            />
          </div>
        ) : (
          <Table headers={["ID", "Cliente", "Valor", "Método", "Status", "Data"]}>
            {((recent || []) as unknown as Payment[]).map((p) => (
              <tr key={p.id} className="hover:bg-flux-gray/40">
                <td className="px-6 py-4">
                  <Link href={`/dashboard/payments/${p.id}`} className="hover:underline">
                    <Mono>{p.id.slice(0, 8)}</Mono>
                  </Link>
                </td>
                <td className="px-6 py-4">
                  {p.payer_name || p.customers?.name || p.customers?.email || (
                    <span className="text-flux-muted">—</span>
                  )}
                </td>
                <td className="px-6 py-4 font-medium">{formatCurrency(p.amount, p.currency)}</td>
                <td className="px-6 py-4 uppercase text-flux-muted text-xs">{p.payment_type || "—"}</td>
                <td className="px-6 py-4">
                  <StatusBadge status={p.status} />
                </td>
                <td className="px-6 py-4 text-flux-muted">{formatDate(p.created_at)}</td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}
