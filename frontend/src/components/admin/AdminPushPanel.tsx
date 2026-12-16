"use client";

import { useState } from "react";
import { Loader2, Bell } from "lucide-react";
import { adminFetch } from "@/lib/admin-api";

/**
 * Envio de notificação push pelo ADM:
 * — todos os usuários com app/navegador inscrito
 * — ou um user_id específico
 */
export function AdminPushPanel({ canAct }: { canAct: boolean }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [userId, setUserId] = useState("");
  const [scope, setScope] = useState<"all" | "user">("all");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (!canAct) return;
    setError(null);
    setResult(null);
    if (!title.trim() || !body.trim()) {
      setError("Preencha título e mensagem.");
      return;
    }
    if (scope === "user" && !userId.trim()) {
      setError("Informe o ID do usuário (UUID).");
      return;
    }
    setBusy(true);
    try {
      const data = await adminFetch<{ sent: number; targets: number; scope: string }>(
        "/push/broadcast",
        {
          method: "POST",
          body: {
            title: title.trim(),
            body: body.trim(),
            user_id: scope === "user" ? userId.trim() : null,
            url: "/dashboard",
          },
        }
      );
      setResult(
        `Enviado para ${data.sent} dispositivo(s) · alvo ${data.targets} inscrição(ões) · escopo: ${
          data.scope === "all" ? "todos" : "usuário"
        }`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao enviar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-4">
      <div className="flex items-center gap-2">
        <Bell className="w-4 h-4 text-flux-muted" />
        <h2 className="font-medium">Notificações push</h2>
      </div>
      <p className="text-sm text-flux-muted">
        Envia para quem ativou notificações no app/navegador. Escolha todos ou um usuário específico.
      </p>

      <div className="flex gap-2">
        <button
          type="button"
          className={`btn-secondary text-sm ${
            scope === "all" ? "ring-1 ring-flux-red/40" : ""
          }`}
          onClick={() => setScope("all")}
        >
          Todos
        </button>
        <button
          type="button"
          className={`btn-secondary text-sm ${
            scope === "user" ? "ring-1 ring-flux-red/40" : ""
          }`}
          onClick={() => setScope("user")}
        >
          Usuário específico
        </button>
      </div>

      {scope === "user" && (
        <div>
          <label className="block text-sm font-medium mb-1.5">ID do usuário (UUID)</label>
          <input
            className="input font-mono text-xs"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="uuid do usuário na lista abaixo"
          />
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-1.5">Título</label>
        <input
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex.: Manutenção programada"
          maxLength={120}
        />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1.5">Mensagem</label>
        <textarea
          className="input min-h-[88px]"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Texto da notificação"
          maxLength={500}
        />
      </div>

      {error && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-sm text-red-300">
          {error}
        </div>
      )}
      {result && (
        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-sm text-emerald-300">
          {result}
        </div>
      )}

      <button
        type="button"
        className="btn-primary text-sm inline-flex items-center gap-2"
        disabled={!canAct || busy}
        onClick={() => void send()}
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        {busy ? "Enviando…" : "Enviar notificação"}
      </button>
    </div>
  );
}
