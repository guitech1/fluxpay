import { requirePlatformAdmin } from "@/lib/admin-server";
import { AdminPushPanel } from "@/components/admin/AdminPushPanel";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const admin = await requirePlatformAdmin();
  const canAct = admin.role === "superadmin" || admin.role === "admin" || admin.role === "ops";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Notificações push</h1>
        <p className="text-flux-muted mt-1">
          Envie aviso para todos os usuários ou para um usuário específico (quem ativou push no app).
        </p>
      </div>
      <AdminPushPanel canAct={canAct} />
    </div>
  );
}
