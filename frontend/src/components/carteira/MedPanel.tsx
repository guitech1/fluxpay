"use client";

import { useEffect, useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { dashboardFetch } from "@/lib/dashboard-api";
import { formatCurrency, formatDate } from "@/lib/utils";

type MedReason = "fraud" | "wrong_amount" | "no_agreement";

type Tx = {
  id: string;
  amount: number;
  net: number;
  currency?: string;
  status: string;
  pix_key?: string;
  created_at: string;
};

const REASONS: { id: MedReason; label: string }[] = [
  { id: "fraud", label: "Fraude" },
  { id: "wrong_amount", label: "Valor enviado errado" },
  { id: "no_agreement", label: "Vendedor não entrou em acordo" },
];

function isValidPhone(v: string): boolean {
  const d = v.replace(/\D/g, "");
  return d.length >= 10 && d.length <= 13;
}

export function MedPanel({ accountEmail }: { accountEmail: string | null }) {
  const [txs, setTxs] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reason, setReason] = useState<MedReason | null>(null);
  const [phone, setPhone] = useState("");
  const [email] = useState(accountEmail || "");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const json = await dashboardFetch<{ data: Tx[] }>("/digital-account/med/transactions");
        if (!cancelled) setTxs(json.data || []);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Falha ao carregar transações.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit() {
    if (!selectedId || !reason) return;
    if (!isValidPhone(phone)) {
      setError("Informe um telefone válido com DDD.");
      return;
    }
    if (!email) {
      setError("E-mail da conta não encontrado.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await dashboardFetch("/digital-account/med", {
        method: "POST",
        body: {
          withdrawal_id: selectedId,
          reason,
          phone,
          email,
        },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao enviar solicitação.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="fxb-panel fxb-rise" style={{ textAlign: "center", padding: "2rem 1.25rem" }}>
        <ShieldAlert size={28} style={{ margin: "0 auto 12px", color: "#3dd68c" }} />
        <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Recebemos sua solicitação!</h2>
        <p className="fxb-row-sub">Nossa equipe entrará em contato.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="fxb-panel" style={{ display: "flex", justifyContent: "center", padding: 32 }}>
        <Loader2 className="animate-spin" size={22} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="fxb-panel fxb-rise">
        <h2 style={{ margin: "0 0 4px", fontSize: 16 }}>1. Selecione a transação</h2>
        <p className="fxb-row-sub" style={{ marginBottom: 12 }}>
          Pix enviados da carteira digital (concluídos ou em processamento).
        </p>
        {txs.length === 0 ? (
          <p className="fxb-row-sub">Nenhum Pix elegível para contestação.</p>
        ) : (
          <div className="fxb-list">
            {txs.map((t) => (
              <button
                key={t.id}
                type="button"
                className="fxb-row fxb-row--link"
                style={{
                  width: "100%",
                  textAlign: "left",
                  outline: selectedId === t.id ? "1px solid #5b8def" : undefined,
                  borderRadius: 12,
                }}
                onClick={() => setSelectedId(t.id)}
              >
                <div className="fxb-row-main">
                  <p className="fxb-row-title">
                    {formatCurrency(Number(t.net || t.amount), t.currency || "BRL")}
                  </p>
                  <p className="fxb-row-sub">
                    {formatDate(t.created_at)} · {t.status === "completed" ? "Pix enviado" : t.status}
                  </p>
                </div>
                <span className="fxb-row-sub">{selectedId === t.id ? "Selecionado" : "Selecionar"}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedId && (
        <div className="fxb-panel fxb-rise">
          <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>2. Motivo da contestação</h2>
          <div className="fxb-chips" role="radiogroup">
            {REASONS.map((r) => (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={reason === r.id}
                data-active={reason === r.id}
                className="fxb-pill"
                onClick={() => setReason(r.id)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {selectedId && reason && (
        <div className="fxb-panel fxb-form fxb-rise">
          <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>3. Contato</h2>
          <label className="block">
            <span className="fxb-label">Telefone (com DDD)</span>
            <input
              className="w-full"
              inputMode="tel"
              placeholder="(11) 99999-9999"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="fxb-label">E-mail</span>
            <input className="w-full" value={email} readOnly disabled />
            <p className="fxb-row-sub" style={{ marginTop: 6 }}>
              Preenchido automaticamente com o e-mail da conta.
            </p>
          </label>

          {error && (
            <div className="fxb-note fxb-note--err" role="alert">
              {error}
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary w-full"
            disabled={submitting || !isValidPhone(phone)}
            onClick={submit}
          >
            {submitting ? "Enviando…" : "Enviar"}
          </button>
        </div>
      )}

      {error && !selectedId && (
        <div className="fxb-note fxb-note--err" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
