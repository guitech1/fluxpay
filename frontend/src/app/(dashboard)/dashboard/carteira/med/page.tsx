import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireDashboardContext } from "@/lib/dashboard-server";
import { ScreenHeader } from "@/components/carteira/ScreenHeader";
import { MedPanel } from "@/components/carteira/MedPanel";

export const dynamic = "force-dynamic";

export default async function MedPage() {
  const { user } = await requireDashboardContext();

  return (
    <div className="fxb-narrow">
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
        <Link
          href="/dashboard/carteira"
          className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5"
          aria-label="Voltar"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <ScreenHeader
          title="MED"
          description="Contestação de Pix enviados pela carteira digital"
        />
      </div>

      <MedPanel accountEmail={user?.email ?? null} />
    </div>
  );
}
