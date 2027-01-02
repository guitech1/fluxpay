import { requirePlatformAdmin } from "@/lib/admin-server";
import { SentinelPanel } from "@/components/admin/SentinelPanel";

export const dynamic = "force-dynamic";

export default async function AdminAntifraudPage() {
  await requirePlatformAdmin();
  return <div className="space-y-6">
    <div><h1 className="text-2xl font-semibold tracking-tight">FluxPay Sentinel</h1>
    <p className="text-flux-muted mt-1">Inteligência antifraude global · exclusivo do painel ADM</p></div>
    <SentinelPanel />
  </div>;
}
