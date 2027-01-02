"use client";

import { useEffect, useState } from "react";
import {
  useAdminData,
  Loading,
  Failed,
} from "./common";
import { ReasonDialog, adminFetch } from "./common";

function ReasonDialogTrigger({
  title,
  description,
  confirmLabel,
  onConfirm,
  disabled,
  danger,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: (reason: string) => Promise<void>;
  disabled?: boolean;
  danger?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        className={danger ? "btn-primary text-sm bg-red-600 hover:bg-red-500" : "btn-secondary text-sm"}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {confirmLabel}
      </button>
    );
  }
  return (
    <ReasonDialog
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      onClose={() => setOpen(false)}
      onConfirm={onConfirm}
    />
  );
}

type SettingsPayload = {
  maintenance?: {
    enabled?: boolean;
    message?: string;
    scope?: string;
    allow_admins?: boolean;
  };
  stop_withdrawals?: {
    enabled?: boolean;
    message?: string;
    updated_at?: string | null;
  };
  digital_wallet_maintenance?: {
    enabled?: boolean;
    message?: string;
    updated_at?: string | null;
  };
  pix_generation_limit?: {
    enabled?: boolean;
    max_amount_cents?: number;
    message?: string;
    updated_at?: string | null;
  };
};

type ProductFeatures = {
  card_charge_enabled: boolean;
  boleto_enabled: boolean;
  international_enabled: boolean;
};

const DEFAULT_PIX_MSG =
  "Limite de geracao de PIX no momento: R$ {limit}. Aguarde e tente novamente em breve.";

const DEFAULT_WALLET_MSG = "Carteira digital em manutenção.";

export function SettingsPanel({ canConfigure }: { canConfigure: boolean }) {
  const { data, loading, error, reload } = useAdminData<SettingsPayload>("/settings");
  const maintenance = data?.maintenance;
  const stopWd = data?.stop_withdrawals;
  const walletMaint = data?.digital_wallet_maintenance;
  const pixLimit = data?.pix_generation_limit;

  const [savingMaint, setSavingMaint] = useState(false);
  const [savingStop, setSavingStop] = useState(false);
  const [savingWallet, setSavingWallet] = useState(false);
  const [savingPix, setSavingPix] = useState(false);
  const [pixReais, setPixReais] = useState("50,00");
  const [pixMessage, setPixMessage] = useState(DEFAULT_PIX_MSG);
  const [walletMessage, setWalletMessage] = useState(DEFAULT_WALLET_MSG);

  const [features, setFeatures] = useState<ProductFeatures | null>(null);
  const [featuresLoading, setFeaturesLoading] = useState(true);
  const [featuresSaving, setFeaturesSaving] = useState(false);
  const [featuresError, setFeaturesError] = useState<string | null>(null);

  useEffect(() => {
    if (pixLimit) {
      const cents = Number(pixLimit.max_amount_cents) || 0;
      setPixReais(
        (cents / 100).toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      );
      setPixMessage(pixLimit.message || DEFAULT_PIX_MSG);
    }
  }, [pixLimit?.max_amount_cents, pixLimit?.message, pixLimit?.enabled]);

  useEffect(() => {
    if (walletMaint?.message) setWalletMessage(walletMaint.message);
  }, [walletMaint?.message, walletMaint?.enabled]);

  useEffect(() => {
    let cancelled = false;
    setFeaturesLoading(true);
    adminFetch<{ data: ProductFeatures }>("/product-features")
      .then((res) => {
        if (cancelled) return;
        const d = (res as any)?.data || res;
        setFeatures({
          card_charge_enabled: Boolean(d.card_charge_enabled),
          boleto_enabled: Boolean(d.boleto_enabled),
          international_enabled: Boolean(d.international_enabled),
        });
      })
      .catch((e) => {
        if (!cancelled) setFeaturesError(e instanceof Error ? e.message : "Falha ao carregar produtos");
      })
      .finally(() => {
        if (!cancelled) setFeaturesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function parseReaisToCents(v: string): number {
    const n = Number(
      String(v)
        .replace(/\s/g, "")
        .replace(/R\$\s?/i, "")
        .replace(/\./g, "")
        .replace(",", ".")
    );
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n * 100);
  }

  async function saveFeatures(patch: Partial<ProductFeatures>, reason: string) {
    if (!canConfigure) return;
    setFeaturesSaving(true);
    setFeaturesError(null);
    try {
      const res = await adminFetch<{ data: ProductFeatures }>("/product-features", {
        method: "PUT",
        body: { ...patch, reason },
      });
      const d = (res as any)?.data || res;
      setFeatures({
        card_charge_enabled: Boolean(d.card_charge_enabled),
        boleto_enabled: Boolean(d.boleto_enabled),
        international_enabled: Boolean(d.international_enabled),
      });
    } catch (e) {
      setFeaturesError(e instanceof Error ? e.message : "Falha ao salvar");
    } finally {
      setFeaturesSaving(false);
    }
  }

  async function saveMaintenance(enabled: boolean, reason: string) {
    if (!canConfigure) return;
    setSavingMaint(true);
    try {
      await adminFetch("/settings/maintenance", {
        method: "PUT",
        body: {
          enabled,
          message:
            maintenance?.message ||
            "A FluxPay está em manutenção. Voltamos em instantes.",
          allow_admins: maintenance?.allow_admins ?? true,
          scope: maintenance?.scope || "all",
          reason,
        },
      });
      await reload();
    } finally {
      setSavingMaint(false);
    }
  }

  async function saveStopWithdrawals(enabled: boolean, reason: string) {
    setSavingStop(true);
    try {
      await adminFetch("/settings/stop-withdrawals", {
        method: "PUT",
        body: {
          enabled,
          message: stopWd?.message || "transações em manutenção, aguarde.",
          reason,
        },
      });
      await reload();
    } finally {
      setSavingStop(false);
    }
  }

  async function saveWalletMaintenance(enabled: boolean, reason: string) {
    setSavingWallet(true);
    try {
      await adminFetch("/settings/digital-wallet-maintenance", {
        method: "PUT",
        body: {
          enabled,
          message: walletMessage.trim() || DEFAULT_WALLET_MSG,
          reason,
        },
      });
      await reload();
    } finally {
      setSavingWallet(false);
    }
  }

  async function savePixLimit(enabled: boolean, reason: string) {
    setSavingPix(true);
    try {
      await adminFetch("/settings/pix-generation-limit", {
        method: "PUT",
        body: {
          enabled,
          max_amount_cents: parseReaisToCents(pixReais),
          message: pixMessage.trim() || DEFAULT_PIX_MSG,
          reason,
        },
      });
      await reload();
    } finally {
      setSavingPix(false);
    }
  }

  if (loading) return <Loading />;
  if (error) return <Failed message={error} />;

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div>
          <div className="font-medium">Produtos (cartão, boleto, internacional)</div>
          <div className="text-sm text-flux-muted mt-1">
            Libera o menu no painel do lojista. Sem liberação, só conta de ADM da plataforma acessa.
            O produto também precisa estar ativo na adquirente.
          </div>
        </div>
        {featuresLoading ? (
          <div className="text-sm text-flux-muted">Carregando…</div>
        ) : features ? (
          <div className="space-y-3">
            {(
              [
                ["card_charge_enabled", "Cobrar via cartão", features.card_charge_enabled] as const,
                ["boleto_enabled", "Cobrar via boleto", features.boleto_enabled] as const,
                ["international_enabled", "Carteira internacional", features.international_enabled] as const,
              ] as const
            ).map(([key, label, on]) => (
              <div key={key} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-flux-border px-3 py-2">
                <div>
                  <div className="text-sm font-medium">{label}</div>
                  <div className="text-xs text-flux-muted">{on ? "Liberado para lojistas" : "Bloqueado (só ADM)"}</div>
                </div>
                {canConfigure ? (
                  <ReasonDialogTrigger
                    title={on ? `Bloquear ${label}` : `Liberar ${label}`}
                    description="Alteração global para todas as contas. Fica na auditoria."
                    confirmLabel={on ? "Bloquear" : "Liberar"}
                    onConfirm={(reason) => saveFeatures({ [key]: !on }, reason)}
                    disabled={featuresSaving}
                  />
                ) : (
                  <button className="btn-secondary text-sm" disabled>
                    Apenas admin
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : null}
        {featuresError && (
          <div className="text-sm text-red-300">{featuresError}</div>
        )}
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-medium">Modo de manutenção</div>
          <div className="text-sm text-flux-muted mt-1">
            Bloqueia API e/ou dashboard conforme o escopo. Persistido em platform_settings.
          </div>
        </div>
        {canConfigure ? (
          <ReasonDialogTrigger
            title={maintenance?.enabled ? "Desligar manutenção" : "Ligar manutenção"}
            description="A alteração é global e ficará registrada na auditoria."
            confirmLabel={maintenance?.enabled ? "Desligar" : "Ligar"}
            onConfirm={(reason) => saveMaintenance(!maintenance?.enabled, reason)}
            disabled={savingMaint}
          />
        ) : (
          <button className="btn-secondary text-sm" disabled>
            Apenas superadmin
          </button>
        )}
      </div>
      <div className="card text-sm">
        Estado atual: <strong>{maintenance?.enabled ? "ATIVA" : "INATIVA"}</strong>
        <span className="text-flux-muted">
          {" "}· escopo: {maintenance?.scope || "all"} · admins liberados:{" "}
          {maintenance?.allow_admins ? "sim" : "não"}
        </span>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-4 border-amber-500/20">
        <div>
          <div className="font-medium">Parar todos os saques</div>
          <div className="text-sm text-flux-muted mt-1">
            Bloqueia saque da carteira principal, subcontas Smoke e PIX/transferência da carteira
            digital. Quem tentar recebe: «transações em manutenção, aguarde.»
          </div>
        </div>
        <ReasonDialogTrigger
          title={stopWd?.enabled ? "Liberar saques de novo" : "Parar todos os saques"}
          description={
            stopWd?.enabled
              ? "Saques e PIX out voltam a funcionar imediatamente."
              : "Nenhuma conta consegue sacar até você desligar. Fica registrado na auditoria."
          }
          confirmLabel={stopWd?.enabled ? "Liberar saques" : "Parar saques"}
          onConfirm={(reason) => saveStopWithdrawals(!stopWd?.enabled, reason)}
          disabled={savingStop}
          danger={!stopWd?.enabled}
        />
      </div>
      <div className="card text-sm">
        Saques:{" "}
        <strong className={stopWd?.enabled ? "text-amber-400" : ""}>
          {stopWd?.enabled ? "BLOQUEADOS" : "LIBERADOS"}
        </strong>
        {stopWd?.updated_at && (
          <span className="text-flux-muted">
            {" "}· atualizado em {new Date(stopWd.updated_at).toLocaleString("pt-BR")}
          </span>
        )}
      </div>

      {/* Manutenção Carteira Digital */}
      <div className="card space-y-3 border-violet-500/20">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-medium">Manutenção da carteira digital</div>
            <div className="text-sm text-flux-muted mt-1">
              Bloqueia operações da área /dashboard/carteira (PIN, MED, tema, etc.). Mensagem
              padrão: «Carteira digital em manutenção.»
            </div>
          </div>
          <ReasonDialogTrigger
            title={
              walletMaint?.enabled
                ? "Desligar manutenção da carteira digital"
                : "Ligar manutenção da carteira digital"
            }
            description={
              walletMaint?.enabled
                ? "A carteira digital volta a operar normalmente."
                : "Lojistas verão a mensagem de manutenção nas operações da carteira."
            }
            confirmLabel={walletMaint?.enabled ? "Desligar" : "Ligar"}
            onConfirm={(reason) => saveWalletMaintenance(!walletMaint?.enabled, reason)}
            disabled={savingWallet}
            danger={!walletMaint?.enabled}
          />
        </div>
        <label className="text-sm space-y-1 block">
          <span className="text-flux-muted">Mensagem</span>
          <input
            className="input w-full"
            value={walletMessage}
            onChange={(e) => setWalletMessage(e.target.value)}
            disabled={savingWallet}
            placeholder={DEFAULT_WALLET_MSG}
          />
        </label>
        <div className="text-sm">
          Carteira digital:{" "}
          <strong className={walletMaint?.enabled ? "text-amber-400" : ""}>
            {walletMaint?.enabled ? "EM MANUTENÇÃO" : "NORMAL"}
          </strong>
          {walletMaint?.updated_at && (
            <span className="text-flux-muted">
              {" "}· atualizado em {new Date(walletMaint.updated_at).toLocaleString("pt-BR")}
            </span>
          )}
        </div>
      </div>

      <div className="card space-y-3 border-sky-500/20">
        <div>
          <div className="font-medium">Limite de geração de PIX (todas as contas)</div>
          <div className="text-sm text-flux-muted mt-1">
            Quando ativo, nenhuma conta gera PIX acima do teto. Limite por conta (na ficha da
            organização) prevalece se estiver ligado. Use {"{limit}"} na mensagem para inserir o valor.
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm space-y-1">
            <span className="text-flux-muted">Teto (R$)</span>
            <input
              className="input w-full"
              value={pixReais}
              onChange={(e) => setPixReais(e.target.value)}
              disabled={savingPix}
              placeholder="50,00"
            />
          </label>
          <label className="text-sm space-y-1 sm:col-span-2">
            <span className="text-flux-muted">Mensagem ao lojista</span>
            <input
              className="input w-full"
              value={pixMessage}
              onChange={(e) => setPixMessage(e.target.value)}
              disabled={savingPix}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">
            Status:{" "}
            <strong className={pixLimit?.enabled ? "text-amber-400" : ""}>
              {pixLimit?.enabled ? "ATIVO" : "INATIVO"}
            </strong>
          </span>
          <ReasonDialogTrigger
            title={pixLimit?.enabled ? "Atualizar / manter limite global" : "Ativar limite global de PIX"}
            description="Contas com limite individual ativo não usam este valor."
            confirmLabel={pixLimit?.enabled ? "Salvar limite" : "Ativar limite"}
            onConfirm={(reason) => savePixLimit(true, reason)}
            disabled={savingPix}
          />
          {pixLimit?.enabled && (
            <ReasonDialogTrigger
              title="Desativar limite global de PIX"
              description="Todas as contas sem override individual voltam a gerar PIX sem teto de plataforma."
              confirmLabel="Desativar"
              onConfirm={(reason) => savePixLimit(false, reason)}
              disabled={savingPix}
            />
          )}
        </div>
        {pixLimit?.updated_at && (
          <div className="text-xs text-flux-muted">
            Atualizado em {new Date(pixLimit.updated_at).toLocaleString("pt-BR")}
          </div>
        )}
      </div>
    </div>
  );
}
