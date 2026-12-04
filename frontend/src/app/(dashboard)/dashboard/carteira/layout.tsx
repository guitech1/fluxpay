import "./carteira.css";
import "./carteira-theme.css";
import "./analysis.css";
import { requireDashboardContext } from "@/lib/dashboard-server";
import { CarteiraShell, type WalletKycState } from "@/components/carteira/CarteiraShell";

export const dynamic = "force-dynamic";

function resolveWalletKycState(row: {
  status?: string | null;
  kyc_status?: string | null;
  kyc_submitted_at?: string | null;
} | null): WalletKycState {
  if (!row) return "none";
  const kyc = row.kyc_status ?? "pending";
  if (kyc === "approved") return "approved";
  if (kyc === "rejected" || !row.kyc_submitted_at) return "needs_kyc";
  if (kyc === "pending") return "in_review";
  return "needs_kyc";
}

export default async function CarteiraLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, organization } = await requireDashboardContext();

  let walletKycState: WalletKycState = "approved";
  let theme: "dark" | "light" = "dark";

  const { data: walletRow, error: walletLookupError } = await supabase
    .from("fluxpay_cards")
    .select("status, kyc_status, kyc_submitted_at, theme_preference")
    .eq("organization_id", organization.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!walletLookupError && walletRow) {
    walletKycState = resolveWalletKycState(walletRow);
    if (walletRow.theme_preference === "light") theme = "light";
  }

  return (
    <div
      className="fxb fxb-isolated"
      data-theme={theme}
      style={{
        minHeight: "100dvh",
        borderRadius: 0,
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingLeft: "env(safe-area-inset-left)",
        paddingRight: "env(safe-area-inset-right)",
      }}
    >
      <div
        className="fxb-inner"
        style={{ maxWidth: 1100, margin: "0 auto", width: "100%", overflowX: "hidden" }}
      >
        <CarteiraShell walletKycState={walletKycState} theme={theme}>
          {children}
        </CarteiraShell>
      </div>
    </div>
  );
}
