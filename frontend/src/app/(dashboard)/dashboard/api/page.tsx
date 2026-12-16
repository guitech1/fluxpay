import { requireDashboardContext, canWrite } from "@/lib/dashboard-server";
import { getPublicBaseUrl } from "@/lib/public-url";
import { environmentLabel } from "@/lib/labels";
import { PageHeader, SectionTitle, ErrorState } from "@/components/dashboard/ui";
import { ApiKeysManager } from "@/components/dashboard/ApiKeysManager";
import { ApiDocs } from "@/components/dashboard/ApiDocs";
import { DownloadDocsButton } from "@/components/dashboard/DownloadDocsButton";
import type { ApiKey } from "@/lib/types";

export const dynamic = "force-dynamic";

function buildApiMarkdown(apiBaseUrl: string, environment: string): string {
  const keyExample = "sk_" + environment + "_...";
  const fence = "```";
  const lines = [
    "# FluxPay API — Documentação completa",
    "",
    "Base URL: " + apiBaseUrl,
    "Ambiente dos exemplos: " + environment,
    "",
    "API REST server-to-server para cobranças PIX, clientes, checkout, saldo e webhooks.",
    "",
    "## 1. Autenticação",
    "",
    fence,
    "Authorization: Bearer " + keyExample,
    "Content-Type: application/json",
    fence,
    "",
    "- Também aceita header X-Api-Key",
    "- sk_test_ → teste (sem dinheiro real)",
    "- sk_live_ → produção",
    "- Use a chave secreta somente no backend",
    "",
    "## 2. Convenções",
    "",
    "- Valores em **centavos** (R$ 49,90 = 4990). Mínimo R$ 1,00 (100)",
    "- Moeda: apenas BRL",
    "- Datas: ISO 8601 UTC",
    "",
    "## 3. Cobrança PIX",
    "",
    "POST /v1/payments com payment_method.type = pix",
    "",
    fence + "bash",
    "curl -X POST " + apiBaseUrl + "/v1/payments \\",
    '  -H "Authorization: Bearer ' + keyExample + '" \\',
    '  -H "Content-Type: application/json" \\',
    '  -H "Idempotency-Key: pedido-1042" \\',
    "  -d '{",
    '    "amount": 4990,',
    '    "currency": "BRL",',
    '    "description": "Pedido 1042",',
    '    "payment_method": { "type": "pix" },',
    '    "expires_in_seconds": 3600',
    "  }'",
    fence,
    "",
    "## 4. Webhooks",
    "",
    "POST /v1/webhooks/endpoints — { url, events[] }",
    "Cabeçalho: FluxPay-Signature: t=<unix>,v1=<hmac>",
    "",
  ];
  return lines.join("\n");
}

export default async function ApiPage() {
  const { supabase, environment, role } = await requireDashboardContext();

  const { data, error } = await supabase
    .from("api_keys")
    .select("id, name, key_type, environment, key_prefix, last_used_at, revoked_at, created_at")
    .eq("environment", environment)
    .order("created_at", { ascending: false });

  // Docs sempre com o domínio público da FluxPay (sem path de adquirente).
  const apiBaseUrl = "https://usefluxpay.com";
  const publicBase = await getPublicBaseUrl().catch(() => apiBaseUrl);
  const markdown = buildApiMarkdown(apiBaseUrl, environment);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title="API e documentação"
          description={`Referência completa da API. Ambiente: ${environmentLabel(
            environment
          ).toLowerCase()}.`}
        />
        <DownloadDocsButton markdown={markdown} filename={`fluxpay-api-${environment}.md`} />
      </div>

      <section className="space-y-3">
        <SectionTitle
          title="Chaves de API"
          description={`Credenciais do ambiente de ${environmentLabel(
            environment
          ).toLowerCase()}. Para o outro ambiente, troque no cabeçalho.`}
        />
        {error ? (
          <ErrorState detail={error.message} />
        ) : (
          <ApiKeysManager
            apiKeys={(data || []) as ApiKey[]}
            environment={environment}
            canWrite={canWrite(role)}
          />
        )}
      </section>

      <ApiDocs
        environment={environment}
        apiBaseUrl={apiBaseUrl}
        webhookInUrl={`${publicBase}/v1/webhooks/pixgate`}
      />
    </div>
  );
}
