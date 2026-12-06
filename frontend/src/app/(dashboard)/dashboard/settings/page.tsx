import { requireDashboardContext } from "@/lib/dashboard-server";
import { PageHeader } from "@/components/dashboard/ui";
import { AccountSettings } from "@/components/dashboard/AccountSettings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { organization, user, role, environment } = await requireDashboardContext();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Configurações"
        description="Sua conta e as informações desta empresa"
      />

      <AccountSettings email={user.email} role={role} />

      <div className="card space-y-4">
        <h2 className="font-medium">Empresa</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-flux-muted mb-1">ID da empresa</dt>
            <dd className="font-mono text-xs break-all">{organization.id}</dd>
          </div>
          <div>
            <dt className="text-flux-muted mb-1">Ambiente atual</dt>
            <dd>{environment === "live" ? "Produção" : "Testes"}</dd>
          </div>
          <div>
            <dt className="text-flux-muted mb-1">Moeda padrão</dt>
            <dd>{organization.default_currency || "BRL"}</dd>
          </div>
          <div>
            <dt className="text-flux-muted mb-1">Fuso horário</dt>
            <dd>{organization.timezone || "America/Sao_Paulo"}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
