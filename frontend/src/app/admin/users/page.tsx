import { requirePlatformAdmin, isAdminRole } from "@/lib/admin-server";
import { UsersPanel } from "@/components/admin/panels";
import { AdminPushPanel } from "@/components/admin/AdminPushPanel";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const admin = await requirePlatformAdmin();
  const canAct = isAdminRole(admin.role);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Usuários</h1>
        <p className="text-flux-muted mt-1">
          Pessoas cadastradas (nome e CPF), contas e envio de notificações
        </p>
      </div>
      <AdminPushPanel canAct={canAct} />
      <UsersPanel canAct={canAct} />
    </div>
  );
}
