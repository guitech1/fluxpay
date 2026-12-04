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
    "# FluxPay API — Documentação",
    "",
    "Base URL: " + apiBaseUrl,
    "Ambiente dos exemplos: " + environment,
    "",
    "API REST server-to-server para cobranças PIX, clientes, checkout, saldo e webhooks.",
    "",
    "## Autenticação",
    "",
    fence,
    "Authorization: Bearer " + keyExample,
    "Content-Type: application/json",
    fence,
    "",
    "- sk_test_ → ambiente de teste (sem dinheiro real)",
    "- sk_live_ → produção",
    "- A chave define o ambiente; não envie parâmetro de ambiente na URL.",
    "- Use a chave secreta somente no backend.",
    "",
    "## Cobrança PIX — passo a passo",
    "",
    "1. POST /v1/payments com payment_method.type = pix",
    "2. Exiba pix_copy_paste e/ou pix_qr_code_base64 ao pagador",
    "3. Receba payment.succeeded no webhook (ou consulte GET /v1/payments/:id)",
    "4. Libere o pedido só com status succeeded",
    "",
    "### Criar cobrança",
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
    '    "expires_in_seconds": 3600,',
    '    "metadata": { "order_id": "1042" }',
    "  }'",
    fence,
    "",
    "Valores em centavos (R$ 49,90 = 4990). expires_in_seconds: 300 a 604800.",
    "",
    "### Consultar / listar / cancelar / reembolsar",
    "",
    "- GET /v1/payments/:id",
    "- GET /v1/payments?limit=20&status=succeeded",
    "- POST /v1/payments/:id/cancel",
    "- POST /v1/payments/:id/refund  (body: idempotency_key obrigatório, amount opcional)",
    "",
    "### Status",
    "",
    "pending → succeeded | canceled | expired | failed | refunded",
    "",
    "## Clientes",
    "",
    "POST /v1/customers — name, email, phone, document, external_id, metadata",
    "GET /v1/customers — GET /v1/customers/:id",
    "",
    "Vincule com customer_id ao criar pagamento.",
    "",
    "## Checkout hospedado",
    "",
    "POST /v1/checkout/sessions — amount, success_url, cancel_url, line_items?",
    "GET /v1/checkout/sessions/:id — status público",
    "",
    "## Saldo",
    "",
    "GET /v1/balance → [{ currency, available, pending }] em centavos",
    "",
    "## Webhooks (seu sistema)",
    "",
    "POST /v1/webhooks/endpoints — { url, events[], description? }",
    "GET /v1/webhooks/endpoints",
    "",
    "Cabeçalho: FluxPay-Signature: t=<unix>,v1=<hmac>",
    'HMAC-SHA256 de "<timestamp>.<corpo_bruto>" com o segredo do endpoint.',
    "Responda 2xx. Use event.id para idempotência.",
    "",
    "Eventos: payment.succeeded, payment.failed, payment.refunded, payment.canceled, payment.expired",
    "",
    "## Webhook de entrada do adquirente",
    "",
    "Uso interno FluxPay ↔ adquirente:",
    apiBaseUrl + "/v1/webhooks/nexuspag",
    apiBaseUrl + "/v1/webhooks/provider",
    "",
    "## Idempotência",
    "",
    "Cabeçalho Idempotency-Key (ou body idempotency_key) em criações e reembolsos.",
    "",
    "## Erros",
    "",
    fence + "json",
    "{",
    '  "error": {',
    '    "type": "validation_error",',
    '    "message": "Informe um valor valido para a cobranca."',
    "  }",
    "}",
    fence,
    "",
    "400 validação · 401 chave · 403 permissão · 404 não encontrado · 409 conflito · 429 rate limit · 502 adquirente · 503 manutenção",
    "",
    "## Boas práticas",
    "",
    "- Webhook > polling",
    "- Validar assinatura HMAC",
    "- Testar com sk_test_ antes de live",
    "- Retry com backoff em 502/503 + Idempotency-Key",
    "- Só liberar pedido após succeeded",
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

  const apiBaseUrl = await getPublicBaseUrl();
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
        webhookInUrl={`${apiBaseUrl}/v1/webhooks/nexuspag`}
      />
    </div>
  );
}
