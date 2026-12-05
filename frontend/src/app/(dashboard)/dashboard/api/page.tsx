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
    "Adquirentes (NexusPag, SmokePay, etc.) ficam isolados — seu sistema fala só com a FluxPay.",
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
    "- A chave define o ambiente; não envie parâmetro de ambiente na URL",
    "- Use a chave secreta somente no backend",
    "",
    "## 2. Convenções",
    "",
    "- Valores em **centavos** (R$ 49,90 = 4990). Mínimo R$ 1,00 (100)",
    "- Moeda: apenas BRL",
    "- Datas: ISO 8601 UTC",
    "- Sucesso: { \"data\": ... }",
    "",
    "## 3. Cobrança PIX — passo a passo",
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
    "Campos: amount (obrigatório), payment_method.type=pix, currency?, description?,",
    "expires_in_seconds (300–604800), customer_id?, metadata?, Idempotency-Key.",
    "",
    "Resposta inclui: id, status, pix_copy_paste, pix_qr_code_base64, expires_at.",
    "",
    "### Consultar / listar / cancelar / reembolsar",
    "",
    "- GET /v1/payments/:id",
    "- GET /v1/payments?limit=20&status=succeeded&starting_after=",
    "- POST /v1/payments/:id/cancel",
    "- POST /v1/payments/:id/refund  (body: idempotency_key obrigatório, amount opcional, reason?)",
    "",
    "### Status",
    "",
    "pending → succeeded | canceled | expired | failed | refunded",
    "",
    "## 4. Clientes",
    "",
    "POST /v1/customers — name, email, phone, document, external_id, metadata",
    "GET /v1/customers — GET /v1/customers/:id",
    "Vincule com customer_id ao criar pagamento.",
    "",
    "## 5. Checkout hospedado",
    "",
    "POST /v1/checkout/sessions — amount, success_url, cancel_url, line_items?",
    "GET /v1/checkout/sessions/:id — status público",
    "POST /v1/checkout/sessions/:id/pay — gera PIX (público, página de checkout)",
    "GET /v1/checkout/sessions/:id/status — polling",
    "",
    "## 6. Saldo",
    "",
    "GET /v1/balance → [{ currency, available, pending }] em centavos",
    "",
    "## 7. Webhooks (seu sistema)",
    "",
    "POST /v1/webhooks/endpoints — { url, events[], description? }",
    "GET /v1/webhooks/endpoints",
    "",
    "Cabeçalho: FluxPay-Signature: t=<unix>,v1=<hmac>",
    'HMAC-SHA256 de "<timestamp>.<corpo_bruto>" com o segredo do endpoint.',
    "Responda 2xx. Use event.id para idempotência.",
    "",
    "Eventos: payment.succeeded, payment.failed, payment.refunded, payment.canceled,",
    "payment.expired, payment.pending",
    "",
    "## 8. Webhook de entrada do adquirente",
    "",
    "Uso interno FluxPay ↔ adquirente (você não chama):",
    apiBaseUrl + "/v1/webhooks/nexuspag",
    apiBaseUrl + "/v1/webhooks/provider",
    "",
    "## 9. Idempotência",
    "",
    "Cabeçalho Idempotency-Key (ou body idempotency_key) em criações e reembolsos.",
    "",
    "## 10. Erros",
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
    "400 validação · 401 chave · 403 permissão · 404 · 409 · 429 rate limit · 502 adquirente · 503 manutenção",
    "",
    "## 11. Referência de endpoints",
    "",
    "POST/GET /v1/payments · GET /v1/payments/:id · POST .../cancel · POST .../refund",
    "POST/GET /v1/customers · GET /v1/customers/:id",
    "POST/GET /v1/checkout/sessions · GET /v1/balance",
    "POST/GET /v1/webhooks/endpoints · GET /health",
    "",
    "## 12. Boas práticas",
    "",
    "- Webhook > polling",
    "- Validar assinatura HMAC no body bruto",
    "- Testar com sk_test_ antes de live",
    "- Retry com backoff em 502/503 + mesma Idempotency-Key",
    "- Só liberar pedido após succeeded",
    "- Guardar metadata.order_id para reconciliação",
    "",
    "## 13. O que é só no painel",
    "",
    "Saques, carteira digital, PIN Pix, MED, links de pagamento, ranking, cartão virtual,",
    "KYC do lojista e gestão de membros — não passam pela API pública /v1 com sk_.",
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
