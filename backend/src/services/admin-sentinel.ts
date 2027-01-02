import { supabaseAdmin } from "../config/supabase.js";
import type { Environment } from "../types/index.js";

type Signal = "high_amount" | "new_account_high_amount" | "off_hours" | "velocity" | "failure_spike" | "med_open" | "burst" | "withdrawal_velocity" | "account_concentration";

function localHour(iso: string, timezone?: string | null): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { hour: "2-digit", hourCycle: "h23", timeZone: timezone || "UTC" }).formatToParts(new Date(iso));
    return Number(parts.find((p) => p.type === "hour")?.value ?? new Date(iso).getUTCHours());
  } catch { return new Date(iso).getUTCHours(); }
}

export async function getAdminSentinelSnapshot(environment: Environment) {
  const now = Date.now();
  const since = new Date(now - 7 * 86400000).toISOString();
  const hourAgo = new Date(now - 3600000).toISOString();
  const [orgResult, paymentResult, withdrawalResult, medResult] = await Promise.all([
    supabaseAdmin.from("organizations").select("id, name, created_at, timezone, status"),
    supabaseAdmin.from("payments").select("id, organization_id, amount, currency, status, payment_type, created_at, paid_at, payer_name, provider").eq("environment", environment).gte("created_at", since).order("created_at", { ascending: false }).limit(1500),
    supabaseAdmin.from("withdrawal_requests").select("id, organization_id, amount, net, status, created_at, failure_reason").eq("environment", environment).gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
    supabaseAdmin.from("med_requests").select("id, organization_id, reason, status, created_at").eq("environment", environment).in("status", ["open", "in_progress"]).gte("created_at", since).limit(500),
  ]);
  if (orgResult.error) throw orgResult.error;
  if (paymentResult.error) throw paymentResult.error;
  if (withdrawalResult.error) throw withdrawalResult.error;
  const orgs = new Map((orgResult.data || []).map((o) => [o.id, o]));
  const payments = paymentResult.data || [];
  const withdrawals = withdrawalResult.data || [];
  const meds = medResult.error ? [] : medResult.data || [];
  const payByOrg = new Map<string, typeof payments>();
  for (const p of payments) payByOrg.set(p.organization_id, [...(payByOrg.get(p.organization_id) || []), p]);
  const wdByOrg = new Map<string, typeof withdrawals>();
  for (const w of withdrawals) wdByOrg.set(w.organization_id, [...(wdByOrg.get(w.organization_id) || []), w]);
  const alerts: Array<Record<string, unknown>> = [];
  const push = (orgId: string, signal: Signal, severity: "medium" | "high" | "critical", title: string, detail: string, amount = 0, createdAt = new Date().toISOString(), refId?: string) => {
    const org = orgs.get(orgId);
    alerts.push({ id: refId || `${orgId}-${signal}-${createdAt}`, organization_id: orgId, organization_name: org?.name || "Conta desconhecida", signal, severity, title, detail, amount: Number(amount) || 0, created_at: createdAt, account_created_at: org?.created_at || null, reference_id: refId || null });
  };

  for (const [orgId, rows] of payByOrg) {
    const org = orgs.get(orgId);
    const created = org?.created_at ? new Date(org.created_at).getTime() : now;
    const ageDays = (now - created) / 86400000;
    const lastHour = rows.filter((p) => new Date(p.created_at).getTime() >= now - 3600000);
    const failed = rows.filter((p) => ["failed", "canceled", "cancelled", "expired"].includes(String(p.status)));
    const failureRate = rows.length ? failed.length / rows.length : 0;
    for (const p of rows) {
      const amount = Number(p.amount) || 0;
      const hour = localHour(p.created_at, org?.timezone);
      if (amount >= 100000) push(orgId, "high_amount", amount >= 500000 ? "critical" : "high", "Cobrança acima do limite de atenção", `PIX de R$ ${(amount / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}; revisar origem e padrão da conta.`, amount, p.created_at, p.id);
      if (ageDays <= 14 && amount >= 50000) push(orgId, "new_account_high_amount", amount >= 100000 ? "critical" : "high", "Conta nova com cobrança elevada", `Conta criada há ${Math.max(0, Math.floor(ageDays))} dia(s), com PIX de R$ ${(amount / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`, amount, p.created_at, p.id);
      if (hour >= 0 && hour < 5 && amount >= 25000) push(orgId, "off_hours", "medium", "Movimentação em horário atípico", `PIX de R$ ${(amount / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} entre 00h e 05h no fuso da conta.`, amount, p.created_at, p.id);
    }
    if (lastHour.length >= 10) push(orgId, "velocity", "high", "Pico de cobranças em uma hora", String(lastHour.length) + " cobranças criadas em 60 minutos; verificar automação ou abuso.", lastHour.reduce((s,p)=>s+(Number(p.amount)||0),0), lastHour[0]?.created_at, lastHour[0]?.id);
    if (ageDays <= 14 && lastHour.length >= 3) push(orgId, "velocity", "critical", "Conta recente acelerando movimentações", String(lastHour.length) + " cobranças em 60 minutos numa conta com até 14 dias.", lastHour.reduce((s,p)=>s+(Number(p.amount)||0),0), lastHour[0]?.created_at, lastHour[0]?.id);
    const lastDay = rows.filter(p => new Date(p.created_at).getTime() >= now - 86400000);
    const dayTotal = lastDay.reduce((s,p)=>s+(Number(p.amount)||0),0);
    if (lastDay.length >= 5 && dayTotal >= 300000) push(orgId, "account_concentration", "high", "Volume concentrado em 24 horas", String(lastDay.length) + " cobranças somando R$ " + (dayTotal/100).toFixed(2) + " nas últimas 24h.", dayTotal, lastDay[0]?.created_at, lastDay[0]?.id);
    const amountBuckets = new Map<number, typeof lastDay>();
    for (const p of lastDay) { const value=Number(p.amount)||0; amountBuckets.set(value,[...(amountBuckets.get(value)||[]),p]); }
    for (const [value, matches] of amountBuckets) if (value >= 10000 && matches.length >= 5) push(orgId, "burst", "high", "Cobranças repetidas no mesmo valor", String(matches.length) + " cobranças de mesmo valor em 24h; possível teste ou automação abusiva.", value*matches.length, matches[0]?.created_at, matches[0]?.id);
    if (rows.length >= 10 && failureRate >= 0.5) push(orgId, "failure_spike", "high", "Pico de falhas", `${failed.length} de ${rows.length} cobranças falharam/cancelaram nos últimos 7 dias (${Math.round(failureRate*100)}%).`, 0, rows[0]?.created_at);
  }

  for (const w of withdrawals) {
    if (Number(w.amount) >= 100000) push(w.organization_id, "high_amount", Number(w.amount) >= 500000 ? "critical" : "high", "Saque acima do limite de atenção", `Saque solicitado: R$ ${(Number(w.amount)/100).toLocaleString("pt-BR",{minimumFractionDigits:2})}; status: ${w.status}.`, Number(w.amount), w.created_at, w.id);
    if (["failed", "rejected"].includes(String(w.status))) {
      const recentFails = (wdByOrg.get(w.organization_id) || []).filter(x => ["failed","rejected"].includes(String(x.status)) && new Date(x.created_at).getTime() >= now-86400000);
      if (recentFails.length >= 2 && recentFails[0]?.id === w.id) push(w.organization_id, "failure_spike", "high", "Saques com falhas repetidas", `${recentFails.length} saques falharam/rejeitaram nas últimas 24h.`, Number(w.amount), w.created_at, w.id);
    }
  }
  for (const [orgId, rows] of wdByOrg) {
    const recent = rows.filter(w => new Date(w.created_at).getTime() >= now-86400000);
    if (recent.length >= 3) push(orgId, "withdrawal_velocity", "high", "Sequência incomum de saques", String(recent.length) + " solicitações de saque nas últimas 24h; revisar titularidade e destino.", recent.reduce((s,w)=>s+(Number(w.amount)||0),0), recent[0]?.created_at, recent[0]?.id);
  }
  for (const m of meds) push(m.organization_id, "med_open", "critical", "MED em aberto", `Contestação MED aberta: ${m.reason}; status ${m.status}.`, 0, m.created_at, m.id);

  const rank = { critical: 3, high: 2, medium: 1 };
  alerts.sort((a,b) => (rank[b.severity as keyof typeof rank] - rank[a.severity as keyof typeof rank]) || (new Date(String(b.created_at)).getTime()-new Date(String(a.created_at)).getTime()));
  const unique = alerts.slice(0, 250);
  const critical = unique.filter(a=>a.severity==="critical").length;
  const high = unique.filter(a=>a.severity==="high").length;
  const medium = unique.filter(a=>a.severity==="medium").length;
  return { generated_at: new Date().toISOString(), environment, window_days: 7, scanned_payments: payments.length, scanned_withdrawals: withdrawals.length, open_meds: meds.length, summary: { critical, high, medium, total: unique.length }, alerts: unique };
}
