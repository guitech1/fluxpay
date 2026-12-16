"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Bell } from "lucide-react";
import { adminFetch } from "@/lib/admin-api";

type AdminUser = {
  id: string;
  email: string;
  full_name: string | null;
  status?: string;
};

/**
 * Envio de notificação push pelo ADM:
 * — todos os usuários com app/navegador inscrito
 * — ou um usuário selecionado na lista
 */
export function AdminPushPanel({ canAct }: { canAct: boolean }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [userId, setUserId] = useState("");
  const [scope, setScope] = useState<"all" | "user">("all");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");

  useEffect(() => {
    if (scope !== "user") return;
    let cancelled = false;
    setUsersLoading(true);
    setUsersError(null);
    adminFetch<{ data: { users: AdminUser[] } }>("/users")
      .then((json) => {
        if (cancelled) return;
        const list =
          (json as any)?.data?.users ??
          (json as any)?.users ??
          [];
        setUsers(Array.isArray(list) ? list : []);
      })
      .catch((e) => {
        if (cancelled) return;
        setUsers([]);
        setUsersError(e instanceof Error ? e.message : "Falha ao carregar usuários");
      })
      .finally(() => {
        if (!cancelled) setUsersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [scope]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const name = (u.full_name || "").toLowerCase();
      const email = (u.email || "").toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [users, userSearch]);

  async function send() {
    if (!canAct) return;
    setError(null);
    setResult(null);
    if (!title.trim() || !body.trim()) {
      setError("Preencha título e mensagem.");
      return;
    }
    if (scope === "user" && !userId.trim()) {
      setError("Selecione um usuário na lista.");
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
      const payload = (data as any)?.data || data;
      setResult(
        `Enviado para ${payload.sent ?? 0} dispositivo(s) · alvo ${payload.targets ?? 0} inscrição(ões) · escopo: ${
          payload.scope === "all" ? "todos" : "usuário"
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
        Envia para quem ativou notificações no app/navegador. Escolha todos ou um usuário da lista.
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
        <div className="space-y-2">
          <label className="block text-sm font-medium">Selecionar usuário</label>
          <input
            className="input text-sm"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Buscar por nome ou e-mail"
          />
          {usersLoading ? (
            <div className="text-sm text-flux-muted inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Carregando usuários…
            </div>
          ) : (
            <select
              className="input text-sm"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              size={Math.min(10, Math.max(5, filteredUsers.length || 5))}
            >
              <option value="">— escolha na lista —</option>
              {filteredUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {(u.full_name || "Sem nome") + " · " + (u.email || u.id.slice(0, 8))}
                </option>
              ))}
            </select>
          )}
          {usersError && <p className="text-xs text-red-300">{usersError}</p>}
          {!usersLoading && !usersError && filteredUsers.length === 0 && (
            <p className="text-xs text-flux-muted">Nenhum usuário encontrado.</p>
          )}
          {!usersLoading && users.length > 0 && (
            <p className="text-xs text-flux-muted">{users.length} usuário(s) carregado(s)</p>
          )}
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
