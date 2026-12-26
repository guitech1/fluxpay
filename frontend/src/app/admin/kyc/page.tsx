import { requirePlatformAdmin } from "@/lib/admin-server";
import { KycReviewPanel } from "@/components/admin/KycReviewPanel";

export const dynamic = "force-dynamic";

export default async function AdminKycPage() {
  await requirePlatformAdmin();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Análise de KYC</h1>
        <p className="text-flux-muted mt-1">Revise os documentos enviados e aprove ou rejeite o cadastro.</p>
      </div>
      <KycReviewPanel />
    </div>
  );
}
