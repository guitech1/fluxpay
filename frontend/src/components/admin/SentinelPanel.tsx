"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ShieldCheck, RefreshCw } from "lucide-react";
import { adminFetch } from "@/lib/admin-api";
import { formatCurrency, formatDate } from "@/lib/utils";

type Alert = { id: string; organization_id: string; organization_name: string; signal: string; severity: "medium"|"high"|"critical"; title: string; detail: string; amount: number; created_at: string; reference_id: string|null };
type Snapshot = { generated_at: string; environment: string; window_days: number; scanned_payments: number; scanned_withdrawals: number; open_meds: number; summary: {critical:number;high:number;medium:number;total:number}; alerts: Alert[] };

const severityLabel = { critical: "Crítico", high: "Alto", medium: "Atenção" };

export function SentinelPanel() {
  const [data,setData] = useState<Snapshot|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState<string|null>(null);
  async function load() {
    setLoading(true); setError(null);
    try { const r = await adminFetch<{data:Snapshot}>("/antifraud/sentinel"); setData(r.data); }
    catch(e) { setError(e instanceof Error ? e.message : "Falha ao carregar Sentinel."); }
    finally { setLoading(false); }
  }
  useEffect(()=>{ void load(); },[]);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm text-flux-muted">Análise global das movimentações · últimos 7 dias</p>
      {data && <p className="text-xs text-flux-muted mt-1">Atualizado {formatDate(data.generated_at)} · ambiente {data.environment === "live" ? "produção" : "teste"}</p>}</div>
      <button className="btn-secondary text-sm flex items-center gap-2" onClick={()=>void load()} disabled={loading}><RefreshCw className={`w-4 h-4 ${loading?"animate-spin":""}`}/> Atualizar análise</button>
    </div>
    {error && <div className="card border border-red-500/30 text-sm text-red-300">{error}</div>}
    {loading && !data && <div className="card text-sm text-flux-muted">Analisando movimentações...</div>}
    {data && <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Metric label="Alertas" value={data.summary.total}/>
        <Metric label="Críticos" value={data.summary.critical}/>
        <Metric label="Risco alto" value={data.summary.high}/>
        <Metric label="Atenção" value={data.summary.medium}/>
        <Metric label="MEDs abertos" value={data.open_meds}/>
      </div>
      <div className="card grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
        <div><p className="text-flux-muted">PIX analisados</p><strong className="text-xl">{data.scanned_payments}</strong></div>
        <div><p className="text-flux-muted">Saques analisados</p><strong className="text-xl">{data.scanned_withdrawals}</strong></div>
        <div><p className="text-flux-muted">Janela de análise</p><strong className="text-xl">7 dias</strong></div>
      </div>
      <div className="space-y-3">
        <h2 className="font-semibold">Fila de investigação</h2>
        {data.alerts.length===0 ? <div className="card flex items-center gap-3 text-sm text-emerald-300"><ShieldCheck className="w-5 h-5"/> Nenhum padrão de risco detectado nesta janela.</div> :
        data.alerts.map(a=><article key={a.id} className="card space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-xs font-semibold rounded-full px-2 py-1 ${a.severity==="critical"?"bg-red-500/15 text-red-300":a.severity==="high"?"bg-orange-500/15 text-orange-300":"bg-amber-500/10 text-amber-200"}`}>{severityLabel[a.severity]}</span>
            <strong>{a.title}</strong><span className="text-xs text-flux-muted ml-auto">{formatDate(a.created_at)}</span>
          </div>
          <p className="text-sm text-flux-muted">{a.organization_name} · {a.detail}</p>
          {a.amount>0 && <p className="text-sm font-semibold">{formatCurrency(a.amount)}</p>}
          <p className="text-[11px] text-flux-muted font-mono break-all">Conta: {a.organization_id}{a.reference_id ? ` · Referência: ${a.reference_id}` : ""}</p>
        </article>)}
      </div>
    </>}
  </div>;
}

function Metric({label,value}:{label:string;value:number}) {
  return <div className="card"><p className="text-xs text-flux-muted">{label}</p><p className="text-2xl font-semibold mt-1 tabular-nums">{value}</p></div>;
}
