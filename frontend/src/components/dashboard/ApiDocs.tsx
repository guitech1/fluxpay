import { CopyButton } from "./ui-client";
import { SectionTitle } from "./ui";
import type { Environment } from "@/lib/types";

/**
 * Documentação da API FluxPay — referência profissional para integradores.
 * Alinhada às rotas reais em backend/src/routes/*.
 */

function Endpoint({
  method,
  path,
  children,
}: {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  children: React.ReactNode;
}) {
  const color =
    method === "GET"
      ? "bg-sky-500/10 text-sky-300"
      : method === "POST"
        ? "bg-emerald-500/10 text-emerald-300"
        : method === "PATCH"
          ? "bg-amber-500/10 text-amber-300"
          : "bg-red-500/10 text-red-300";
  return (
    <div className="flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-4 py-3 border-b border-flux-border last:border-0">
      <div className="flex items-center gap-2 sm:w-80 shrink-0">
        <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${color}`}>{method}</span>
        <code className="font-mono text-xs break-all">{path}</code>
      </div>
      <div className="text-sm text-flux-muted min-w-0">{children}</div>
    </div>
  );
}

function Code({ title, code }: { title?: string; code: string }) {
  return (
    <div className="rounded-lg border border-flux-border bg-flux-black overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-3 py-2 border-b border-flux-border bg-flux-gray/40">
        <span className="text-xs text-flux-muted">{title || "Exemplo"}</span>
        <CopyButton value={code} className="px-2 py-1 text-xs" />
      </div>
      <pre className="p-4 overflow-x-auto text-xs leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function Callout({
  title,
  children,
  tone = "neutral",
}: {
  title?: string;
  children: React.ReactNode;
  tone?: "neutral" | "ok" | "warn";
}) {
  const border =
    tone === "ok"
      ? "border-emerald-500/30 bg-emerald-500/5"
      : tone === "warn"
        ? "border-amber-500/30 bg-amber-500/5"
        : "border-flux-border bg-flux-gray/20";
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm text-flux-muted leading-relaxed ${border}`}>
      {title && <p className="font-semibold text-white mb-1">{title}</p>}
      {children}
    </div>
  );
}

export function ApiDocs({
  environment,
  apiBaseUrl,
  webhookInUrl,
}: {
  environment: Environment;
  apiBaseUrl: string;
  webhookInUrl: string;
}) {
  const keyExample = `sk_${environment}_...`;
  const isLive = environment === "live";

  const createPix = `curl -X POST ${apiBaseUrl}/v1/payments \\
  -H "Authorization: Bearer ${keyExample}" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: pedido-1042" \\
  -d '{
    "amount": 4990,
    "currency": "BRL",
    "description": "Pedido 1042",
    "payment_method": { "type": "pix" },
    "expires_in_seconds": 3600,
    "metadata": { "order_id": "1042" }
  }'`;

  const createPixResponse = `{
  "data": {
    "id": "b3f1c0de-4a2b-4f1e-9c8d-1234567890ab",
    "amount": 4990,
    "currency": "BRL",
    "status": "pending",
    "payment_type": "pix",
    "description": "Pedido 1042",
    "pix_copy_paste": "00020126580014br.gov.bcb.pix...",
    "pix_qr_code_base64": "iVBORw0KGgoAAAANSUhEUgAA...",
    "expires_at": "2026-12-04T22:30:00.000Z",
    "created_at": "2026-12-04T21:30:00.000Z",
    "metadata": { "order_id": "1042" }
  }
}`;

  const listPayments = `curl "${apiBaseUrl}/v1/payments?limit=20&status=succeeded" \\
  -H "Authorization: Bearer ${keyExample}"`;

  const getPayment = `curl ${apiBaseUrl}/v1/payments/b3f1c0de-4a2b-4f1e-9c8d-1234567890ab \\
  -H "Authorization: Bearer ${keyExample}"`;

  const cancelPayment = `curl -X POST ${apiBaseUrl}/v1/payments/b3f1c0de-4a2b-4f1e-9c8d-1234567890ab/cancel \\
  -H "Authorization: Bearer ${keyExample}"`;

  const refundPayment = `curl -X POST ${apiBaseUrl}/v1/payments/b3f1c0de-4a2b-4f1e-9c8d-1234567890ab/refund \\
  -H "Authorization: Bearer ${keyExample}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "idempotency_key": "refund-pedido-1042",
    "amount": 4990,
    "reason": "Cliente desistiu"
  }'`;

  const createCustomer = `curl -X POST ${apiBaseUrl}/v1/customers \\
  -H "Authorization: Bearer ${keyExample}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Maria Silva",
    "email": "maria@email.com",
    "phone": "11999998888",
    "document": "12345678901",
    "external_id": "cli_loja_88"
  }'`;

  const checkoutSession = `curl -X POST ${apiBaseUrl}/v1/checkout/sessions \\
  -H "Authorization: Bearer ${keyExample}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 9900,
    "currency": "BRL",
    "success_url": "https://sua-loja.com/obrigado",
    "cancel_url": "https://sua-loja.com/carrinho",
    "line_items": [
      { "name": "Plano Pro", "amount": 9900, "quantity": 1 }
    ]
  }'`;

  const balanceExample = `curl ${apiBaseUrl}/v1/balance \\
  -H "Authorization: Bearer ${keyExample}"`;

  const balanceResponse = `{
  "data": [
    {
      "currency": "BRL",
      "available": 1070200,
      "pending": 0
    }
  ]
}`;

  const registerWebhook = `curl -X POST ${apiBaseUrl}/v1/webhooks/endpoints \\
  -H "Authorization: Bearer ${keyExample}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "https://sua-api.com/webhooks/fluxpay",
    "events": ["payment.succeeded", "payment.failed", "payment.refunded"],
    "description": "Producao — pedidos"
  }'`;

  const webhookPayload = `{
  "id": "evt_01hxyz...",
  "type": "payment.succeeded",
  "created": "2026-12-04T21:31:07.000Z",
  "data": {
    "id": "b3f1c0de-4a2b-4f1e-9c8d-1234567890ab",
    "amount": 4990,
    "currency": "BRL",
    "status": "succeeded",
    "paid_at": "2026-12-04T21:31:05.000Z",
    "description": "Pedido 1042",
    "metadata": { "order_id": "1042" }
  }
}`;

  const verifySignature = `import crypto from "node:crypto";

/** Valida FluxPay-Signature. Use o body bruto, antes de JSON.parse. */
export function isValidFluxPayWebhook(
  rawBody: string,
  header: string | null | undefined,
  secret: string
): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const [k, v] = p.split("=");
      return [k.trim(), (v || "").trim()];
    })
  );
  const timestamp = parts.t;
  const signature = parts.v1;
  if (!timestamp || !signature) return false;

  const ageSec = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(ageSec) || ageSec > 300) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(\`\${timestamp}.\${rawBody}\`)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature, "hex"),
      Buffer.from(expected, "hex")
    );
  } catch {
    return false;
  }
}`;

  const nodeExample = `// Node.js + Express — webhook seguro
import express from "express";
import { isValidFluxPayWebhook } from "./verify.js";

const app = express();

app.post(
  "/webhooks/fluxpay",
  express.raw({ type: "application/json" }),
  (req, res) => {
    const raw = req.body.toString("utf8");
    const ok = isValidFluxPayWebhook(
      raw,
      req.headers["fluxpay-signature"],
      process.env.FLUXPAY_WEBHOOK_SECRET
    );
    if (!ok) return res.status(401).send("invalid signature");

    const event = JSON.parse(raw);
    if (event.type === "payment.succeeded") {
      const paymentId = event.data.id;
      // liberar pedido...
    }
    res.status(200).json({ received: true });
  }
);`;

  const phpExample = `<?php
// PHP — criar cobranca PIX
$ch = curl_init('${apiBaseUrl}/v1/payments');
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_HTTPHEADER => [
    'Authorization: Bearer ' . getenv('FLUXPAY_SECRET_KEY'),
    'Content-Type: application/json',
    'Idempotency-Key: pedido-1042',
  ],
  CURLOPT_POSTFIELDS => json_encode([
    'amount' => 4990,
    'currency' => 'BRL',
    'description' => 'Pedido 1042',
    'payment_method' => ['type' => 'pix'],
    'expires_in_seconds' => 3600,
    'metadata' => ['order_id' => '1042'],
  ]),
  CURLOPT_RETURNTRANSFER => true,
]);
$response = curl_exec($ch);
$data = json_decode($response, true);
// $data['data']['pix_copy_paste']`;

  const pythonExample = `# Python — criar cobranca PIX
import os, requests

r = requests.post(
    "${apiBaseUrl}/v1/payments",
    headers={
        "Authorization": f"Bearer {os.environ['FLUXPAY_SECRET_KEY']}",
        "Content-Type": "application/json",
        "Idempotency-Key": "pedido-1042",
    },
    json={
        "amount": 4990,
        "currency": "BRL",
        "description": "Pedido 1042",
        "payment_method": {"type": "pix"},
        "expires_in_seconds": 3600,
        "metadata": {"order_id": "1042"},
    },
    timeout=30,
)
r.raise_for_status()
payment = r.json()["data"]
print(payment["pix_copy_paste"])`;

  return (
    <div className="space-y-12">
      <section className="space-y-3">
        <SectionTitle
          title="Documentacao da API FluxPay"
          description="Referencia completa: PIX, clientes, checkout, saldo, webhooks, erros e boas praticas."
        />
        <div className="card">
          <p className="text-sm text-flux-muted mb-3 leading-relaxed">
            Guia profissional para integradores. Ensina autenticacao, geracao de PIX, confirmacao por
            webhook, consulta de saldo e o que permanece exclusivo do painel (saques, carteira digital).
          </p>
          <nav className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
            {[
              ["#visao-geral", "1. Visao geral"],
              ["#autenticacao", "2. Autenticacao"],
              ["#convencoes", "3. Convencoes"],
              ["#pix", "4. Cobranca PIX"],
              ["#status", "5. Status"],
              ["#clientes", "6. Clientes"],
              ["#checkout", "7. Checkout"],
              ["#saldo", "8. Saldo"],
              ["#webhooks", "9. Webhooks"],
              ["#idempotencia", "10. Idempotencia"],
              ["#erros", "11. Erros HTTP"],
              ["#referencia", "12. Endpoints"],
              ["#boas-praticas", "13. Boas praticas"],
              ["#painel", "14. So no painel"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-lg border border-flux-border bg-flux-black/60 px-3 py-2 text-flux-muted hover:text-white hover:border-flux-red/40 transition-colors"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <section id="visao-geral" className="space-y-3 scroll-mt-24">
        <SectionTitle title="1. Visao geral" description="API REST server-to-server sob /v1." />
        <div className="card space-y-3">
          <p className="text-sm text-flux-muted leading-relaxed">
            A FluxPay e um gateway de pagamentos. Seu backend autentica com chave secreta, cria
            cobrancas PIX, acompanha por consulta ou webhook e consulta o saldo. Adquirentes
            (NexusPag, SmokePay e outros) ficam isolados — o seu sistema fala apenas com a FluxPay.
          </p>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border border-flux-border bg-flux-black px-3 py-2">
              <p className="text-xs text-flux-muted mb-1">Base URL</p>
              <code className="font-mono text-xs break-all">{apiBaseUrl}</code>
            </div>
            <div className="rounded-lg border border-flux-border bg-flux-black px-3 py-2">
              <p className="text-xs text-flux-muted mb-1">Ambiente desta pagina</p>
              <code className="font-mono text-xs">
                {isLive ? "Producao (sk_live_)" : "Teste (sk_test_)"}
              </code>
            </div>
          </div>
          <Callout tone="warn" title="Seguranca da chave">
            Use a chave secreta <strong>somente no servidor</strong>. Nunca embuta{" "}
            <code className="font-mono text-xs text-white">sk_</code> em app mobile, front-end ou
            repositorio publico.
          </Callout>
        </div>
      </section>

      <section id="autenticacao" className="space-y-3 scroll-mt-24">
        <SectionTitle title="2. Autenticacao" description="Bearer token com a chave secreta." />
        <div className="card space-y-4">
          <p className="text-sm text-flux-muted leading-relaxed">
            Envie a chave em <code className="font-mono text-xs text-white">Authorization: Bearer</code>{" "}
            ou <code className="font-mono text-xs text-white">X-Api-Key</code>. A chave define o ambiente:{" "}
            <code className="font-mono text-xs text-white">sk_test_</code> so ve teste;{" "}
            <code className="font-mono text-xs text-white">sk_live_</code> opera em producao. Nao ha
            parametro de ambiente na URL.
          </p>
          <Code
            title="Cabecalhos"
            code={`Authorization: Bearer ${keyExample}\nContent-Type: application/json`}
          />
          <ul className="text-sm text-flux-muted space-y-1 list-disc list-inside">
            <li>Crie e revogue chaves nesta pagina do painel.</li>
            <li>
              Rotas de negocio exigem chave secreta (
              <code className="font-mono text-xs text-white">sk_</code>). Chaves{" "}
              <code className="font-mono text-xs text-white">pk_</code> nao autorizam essas rotas.
            </li>
            <li>Conta suspensa ou desativada recebe 403.</li>
          </ul>
        </div>
      </section>

      <section id="convencoes" className="space-y-3 scroll-mt-24">
        <SectionTitle title="3. Convencoes" description="Valores, datas e formato." />
        <div className="card space-y-3 text-sm text-flux-muted">
          <ul className="list-disc list-inside space-y-2">
            <li>
              <strong className="text-white">Centavos</strong> — inteiros. R$ 49,90 →{" "}
              <code className="font-mono text-xs text-white">4990</code>. Minimo: R$ 1,00 (100).
            </li>
            <li>
              <strong className="text-white">Moeda</strong> — apenas{" "}
              <code className="font-mono text-xs text-white">BRL</code>.
            </li>
            <li>
              <strong className="text-white">Datas</strong> — ISO 8601 UTC.
            </li>
            <li>
              <strong className="text-white">JSON</strong> — respostas de sucesso em{" "}
              <code className="font-mono text-xs text-white">{`{ "data": ... }`}</code>.
            </li>
            <li>
              <strong className="text-white">IDs</strong> — UUID das entidades FluxPay.
            </li>
          </ul>
        </div>
      </section>

      <section id="pix" className="space-y-4 scroll-mt-24">
        <SectionTitle
          title="4. Cobranca PIX — tutorial"
          description="Do pedido a confirmacao, com QR e webhook."
        />
        <div className="card space-y-3">
          <p className="text-sm font-medium text-white">Fluxo recomendado</p>
          <ol className="list-decimal list-inside space-y-2 text-sm text-flux-muted">
            <li>
              Backend chama <code className="font-mono text-xs text-white">POST /v1/payments</code> com{" "}
              <code className="font-mono text-xs text-white">payment_method.type = "pix"</code>.
            </li>
            <li>
              Mostre <code className="font-mono text-xs text-white">pix_copy_paste</code> e/ou{" "}
              <code className="font-mono text-xs text-white">pix_qr_code_base64</code>.
            </li>
            <li>
              Prefira webhook <code className="font-mono text-xs text-white">payment.succeeded</code>;
              alternativa: <code className="font-mono text-xs text-white">GET /v1/payments/:id</code>.
            </li>
            <li>
              Libere o pedido somente com status{" "}
              <code className="font-mono text-xs text-white">succeeded</code>.
            </li>
          </ol>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-white">4.1 Criar cobranca</p>
          <Code title="cURL — POST /v1/payments" code={createPix} />
          <Code title="Resposta 201" code={createPixResponse} />
          <Code title="Python" code={pythonExample} />
          <Code title="PHP" code={phpExample} />
          <Callout title="Campos do body">
            <ul className="list-disc list-inside space-y-1 mt-1">
              <li>
                <code className="font-mono text-xs text-white">amount</code> — obrigatorio, centavos ≥
                100.
              </li>
              <li>
                <code className="font-mono text-xs text-white">payment_method.type</code> —{" "}
                <code className="font-mono text-xs text-white">"pix"</code>.
              </li>
              <li>
                <code className="font-mono text-xs text-white">expires_in_seconds</code> — 300 a 604800
                (padrao tipico: 3600).
              </li>
              <li>
                <code className="font-mono text-xs text-white">customer_id</code>,{" "}
                <code className="font-mono text-xs text-white">description</code>,{" "}
                <code className="font-mono text-xs text-white">metadata</code> — opcionais.
              </li>
              <li>
                Header <code className="font-mono text-xs text-white">Idempotency-Key</code> — use o ID
                estavel do pedido.
              </li>
            </ul>
          </Callout>
          <Callout tone="ok" title="O que mostrar ao cliente">
            <ul className="list-disc list-inside space-y-1 mt-1">
              <li>
                <code className="font-mono text-xs text-white">pix_copy_paste</code> — botao copiar
                codigo.
              </li>
              <li>
                <code className="font-mono text-xs text-white">pix_qr_code_base64</code> — PNG base64 para{" "}
                <code className="font-mono text-xs text-white">img src="data:image/png;base64,..."</code>.
              </li>
              <li>
                <code className="font-mono text-xs text-white">expires_at</code> — apos esse horario, trate
                como expirado.
              </li>
            </ul>
          </Callout>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-white">4.2 Consultar e listar</p>
          <Code title="GET /v1/payments/:id" code={getPayment} />
          <Code title="GET /v1/payments" code={listPayments} />
          <p className="text-sm text-flux-muted">
            Params: <code className="font-mono text-xs text-white">limit</code>,{" "}
            <code className="font-mono text-xs text-white">starting_after</code> (cursor),{" "}
            <code className="font-mono text-xs text-white">status</code>.
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-white">4.3 Cancelar e reembolsar</p>
          <Code title="POST /v1/payments/:id/cancel" code={cancelPayment} />
          <Code title="POST /v1/payments/:id/refund" code={refundPayment} />
          <Callout tone="warn" title="Reembolso">
            <code className="font-mono text-xs text-white">idempotency_key</code> e obrigatorio.{" "}
            <code className="font-mono text-xs text-white">amount</code> opcional = total; parcial quando
            informado. Disponibilidade depende do adquirente e do tempo desde o pagamento.
          </Callout>
        </div>
      </section>

      <section id="status" className="space-y-3 scroll-mt-24">
        <SectionTitle title="5. Status da cobranca" description="Ciclo de vida do PIX." />
        <div className="card">
          <dl className="text-sm">
            {[
              ["pending", "QR gerado; aguardando pagamento."],
              ["succeeded", "PIX confirmado. Credita saldo conforme regras da conta."],
              ["canceled", "Cancelada antes do pagamento."],
              ["expired", "Prazo do QR esgotou."],
              ["failed", "Falha no processamento."],
              ["refunded", "Valor devolvido (total ou parcial)."],
            ].map(([st, desc]) => (
              <div key={st} className="flex gap-4 py-2 border-b border-flux-border last:border-0">
                <dt className="font-mono text-xs w-24 shrink-0 pt-0.5 text-white">{st}</dt>
                <dd className="text-flux-muted">{desc}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="clientes" className="space-y-3 scroll-mt-24">
        <SectionTitle title="6. Clientes" description="Cadastre pagadores para reutilizar." />
        <Code title="POST /v1/customers" code={createCustomer} />
        <div className="card">
          <Endpoint method="POST" path="/v1/customers">
            Cria cliente: name, email, phone, document, external_id, metadata.
          </Endpoint>
          <Endpoint method="GET" path="/v1/customers">
            Lista clientes (limit).
          </Endpoint>
          <Endpoint method="GET" path="/v1/customers/:id">
            Consulta por ID.
          </Endpoint>
        </div>
        <p className="text-sm text-flux-muted">
          Ao criar pagamento, envie <code className="font-mono text-xs text-white">customer_id</code>{" "}
          para vincular.
        </p>
      </section>

      <section id="checkout" className="space-y-3 scroll-mt-24">
        <SectionTitle
          title="7. Checkout hospedado"
          description="Pagina FluxPay para o pagador concluir o PIX."
        />
        <Code title="POST /v1/checkout/sessions" code={checkoutSession} />
        <div className="card space-y-2">
          <p className="text-sm text-flux-muted leading-relaxed">
            Obrigatorios: <code className="font-mono text-xs text-white">amount</code>,{" "}
            <code className="font-mono text-xs text-white">success_url</code>,{" "}
            <code className="font-mono text-xs text-white">cancel_url</code>. Redirecione o cliente para a
            URL da sessao retornada.
          </p>
          <Endpoint method="POST" path="/v1/checkout/sessions">
            Cria sessao (chave secreta).
          </Endpoint>
          <Endpoint method="GET" path="/v1/checkout/sessions/:id">
            Status publico resumido.
          </Endpoint>
          <Endpoint method="POST" path="/v1/checkout/sessions/:id/pay">
            Gera PIX da sessao (rota publica da pagina de checkout).
          </Endpoint>
          <Endpoint method="GET" path="/v1/checkout/sessions/:id/status">
            Polling de status (rota publica).
          </Endpoint>
        </div>
      </section>

      <section id="saldo" className="space-y-3 scroll-mt-24">
        <SectionTitle title="8. Saldo" description="Disponivel e a liberar, em centavos." />
        <Code title="GET /v1/balance" code={balanceExample} />
        <Code title="Resposta" code={balanceResponse} />
        <p className="text-sm text-flux-muted">
          <code className="font-mono text-xs text-white">available</code> pode ser sacado (no painel).{" "}
          <code className="font-mono text-xs text-white">pending</code> ainda nao liberou.
        </p>
      </section>

      <section id="webhooks" className="space-y-4 scroll-mt-24">
        <SectionTitle
          title="9. Webhooks"
          description="A FluxPay avisa seu servidor quando o PIX confirma."
        />
        <div className="card space-y-3">
          <p className="text-sm text-flux-muted leading-relaxed">
            Cadastre uma URL HTTPS. Em cada evento enviamos POST com JSON e o cabecalho{" "}
            <code className="font-mono text-xs text-white">FluxPay-Signature: t=<unix>,v1=<hmac></code>.
            Responda <strong className="text-white">2xx</strong> rapido; processe em background se
            precisar.
          </p>
          <Code title="POST /v1/webhooks/endpoints" code={registerWebhook} />
          <Code title="Payload exemplo" code={webhookPayload} />
          <Code title="Validar assinatura (Node)" code={verifySignature} />
          <Code title="Express completo" code={nodeExample} />
          <div className="text-sm text-flux-muted space-y-1">
            <p className="font-medium text-white">Eventos principais</p>
            <ul className="list-disc list-inside space-y-1">
              <li>
                <code className="font-mono text-xs text-white">payment.succeeded</code> — pago
              </li>
              <li>
                <code className="font-mono text-xs text-white">payment.failed</code> — falhou
              </li>
              <li>
                <code className="font-mono text-xs text-white">payment.refunded</code> — reembolso
              </li>
              <li>
                <code className="font-mono text-xs text-white">payment.canceled</code> /{" "}
                <code className="font-mono text-xs text-white">payment.expired</code>
              </li>
              <li>
                <code className="font-mono text-xs text-white">payment.pending</code> — criado / em
                processamento
              </li>
            </ul>
          </div>
          <Callout tone="ok" title="Idempotencia no seu lado">
            Guarde <code className="font-mono text-xs text-white">event.id</code> processado. A FluxPay
            pode reenviar o mesmo evento em retries.
          </Callout>
        </div>

        <div className="card space-y-3">
          <p className="text-sm font-medium text-white">Webhook de entrada (adquirente → FluxPay)</p>
          <p className="text-sm text-flux-muted leading-relaxed">
            URL tecnica da FluxPay com o adquirente — <strong className="text-white">voce nao chama</strong>.
            Uso interno / configuracao com a equipe:
          </p>
          <div className="flex items-center gap-2 rounded-lg border border-flux-border bg-flux-black px-3 py-2">
            <code className="font-mono text-xs break-all min-w-0 flex-1">{webhookInUrl}</code>
            <CopyButton value={webhookInUrl} iconOnly />
          </div>
          <p className="text-sm text-flux-muted">
            Tambem existe <code className="font-mono text-xs text-white">/v1/webhooks/provider</code> para
            outros adquirentes, com assinatura por segredo.
          </p>
        </div>
      </section>

      <section id="idempotencia" className="space-y-3 scroll-mt-24">
        <SectionTitle title="10. Idempotencia" description="Evite cobrancas duplicadas em retry." />
        <div className="card text-sm text-flux-muted space-y-2">
          <p>
            Envie <code className="font-mono text-xs text-white">Idempotency-Key</code> (header) ou{" "}
            <code className="font-mono text-xs text-white">idempotency_key</code> (body) em criacoes e
            reembolsos. A mesma chave na mesma conta/ambiente devolve o recurso original em vez de criar
            outro.
          </p>
          <p>
            Use um identificador estavel do seu sistema (ex.: ID do pedido). Em reembolso o campo e
            obrigatorio.
          </p>
        </div>
      </section>

      <section id="erros" className="space-y-3 scroll-mt-24">
        <SectionTitle title="11. Erros e codigos HTTP" description="Formato padrao de erro." />
        <Code
          title="Corpo de erro"
          code={`{\n  "error": {\n    "type": "validation_error",\n    "message": "Informe um valor valido para a cobranca."\n  }\n}`}
        />
        <div className="card">
          <dl className="text-sm">
            {[
              ["400", "Validacao / pedido invalido"],
              ["401", "Chave ausente, invalida ou revogada"],
              ["403", "Sem permissao ou conta bloqueada"],
              ["404", "Recurso nao encontrado"],
              ["409", "Conflito (ex.: estado invalido)"],
              ["429", "Rate limit — aguarde e tente de novo"],
              ["502", "Falha temporaria no adquirente"],
              ["503", "Manutencao ou dependencia indisponivel"],
            ].map(([code, desc]) => (
              <div key={code} className="flex gap-4 py-2 border-b border-flux-border last:border-0">
                <dt className="font-mono text-xs w-12 shrink-0 text-white">{code}</dt>
                <dd className="text-flux-muted">{desc}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="referencia" className="space-y-3 scroll-mt-24">
        <SectionTitle title="12. Referencia de endpoints" description="Todas as rotas publicas /v1." />
        <div className="card">
          <Endpoint method="POST" path="/v1/payments">
            Cria cobranca PIX. amount, payment_method, expires_in_seconds?, metadata?, Idempotency-Key.
          </Endpoint>
          <Endpoint method="GET" path="/v1/payments">
            Lista (limit, starting_after, status).
          </Endpoint>
          <Endpoint method="GET" path="/v1/payments/:id">
            Detalhe + QR se pendente.
          </Endpoint>
          <Endpoint method="POST" path="/v1/payments/:id/cancel">
            Cancela cobranca nao paga.
          </Endpoint>
          <Endpoint method="POST" path="/v1/payments/:id/refund">
            Reembolso (idempotency_key obrigatorio).
          </Endpoint>
          <Endpoint method="POST" path="/v1/customers">
            Cadastra cliente.
          </Endpoint>
          <Endpoint method="GET" path="/v1/customers">
            Lista clientes.
          </Endpoint>
          <Endpoint method="GET" path="/v1/customers/:id">
            Consulta cliente.
          </Endpoint>
          <Endpoint method="POST" path="/v1/checkout/sessions">
            Cria checkout hospedado.
          </Endpoint>
          <Endpoint method="GET" path="/v1/checkout/sessions/:id">
            Status publico da sessao.
          </Endpoint>
          <Endpoint method="GET" path="/v1/balance">
            Saldo available / pending.
          </Endpoint>
          <Endpoint method="POST" path="/v1/webhooks/endpoints">
            Cadastra URL de webhook + eventos.
          </Endpoint>
          <Endpoint method="GET" path="/v1/webhooks/endpoints">
            Lista endpoints de webhook.
          </Endpoint>
          <Endpoint method="GET" path="/health">
            Health check (sem autenticacao).
          </Endpoint>
        </div>
      </section>

      <section id="boas-praticas" className="space-y-3 scroll-mt-24">
        <SectionTitle title="13. Boas praticas" description="Producao segura e estavel." />
        <div className="card text-sm text-flux-muted">
          <ul className="list-disc list-inside space-y-2">
            <li>Prefira webhook a polling continuo.</li>
            <li>Valide sempre a assinatura HMAC no body bruto.</li>
            <li>Teste com sk_test_ antes de ir para live.</li>
            <li>Em 502/503, retry com backoff + mesma Idempotency-Key.</li>
            <li>So liberar pedido apos status succeeded.</li>
            <li>Nunca logar a chave secreta em texto puro.</li>
            <li>Guarde metadata.order_id para reconciliar com o seu ERP.</li>
          </ul>
        </div>
      </section>

      <section id="painel" className="space-y-3 scroll-mt-24">
        <SectionTitle
          title="14. O que e so no painel"
          description="Recursos da conta digital que nao passam pela API publica /v1."
        />
        <div className="card text-sm text-flux-muted space-y-2">
          <p>
            A API <code className="font-mono text-xs text-white">/v1</code> cobre cobrancas, clientes,
            checkout, saldo e webhooks. Operacoes abaixo usam o painel (sessao), nao a chave sk_:
          </p>
          <ul className="list-disc list-inside space-y-1">
            <li>Saques PIX da carteira (extrato / sacar)</li>
            <li>Carteira digital, PIN Pix, tema, MED (contestacao)</li>
            <li>Links de pagamento, ranking, cartao virtual FluxPay</li>
            <li>KYC / verificacao de identidade do lojista</li>
            <li>Administracao de membros e configuracoes da organizacao</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
