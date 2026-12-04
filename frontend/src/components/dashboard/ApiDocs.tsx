import { CopyButton } from "./ui-client";
import { SectionTitle } from "./ui";
import type { Environment } from "@/lib/types";

/**
 * Documentação da API FluxPay — referência completa para integradores.
 * Conteúdo alinhado às rotas reais em backend/src/routes/*.ts.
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
      <div className="flex items-center gap-2 sm:w-72 shrink-0">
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
    "description": "Produção — pedidos"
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

/**
 * Valida o cabeçalho FluxPay-Signature.
 * Use SEMPRE o body bruto (string), antes de JSON.parse.
 */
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

  // Opcional: rejeite eventos muito antigos (replay)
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

  const nodeExample = `// Exemplo mínimo em Node.js (Express)
import express from "express";
import { isValidFluxPayWebhook } from "./verify.js";

const app = express();

// Body bruto só na rota de webhook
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
    // Idempotência: ignore se event.id já foi processado
    if (event.type === "payment.succeeded") {
      const paymentId = event.data.id;
      // liberar pedido, enviar e-mail, etc.
    }
    res.status(200).json({ received: true });
  }
);`;

  return (
    <div className="space-y-10">
      {/* Visão geral */}
      <section className="space-y-3">
        <SectionTitle
          title="Visão geral"
          description="API REST da FluxPay para cobrar via PIX, gerenciar clientes, saldo e webhooks."
        />
        <div className="card space-y-3">
          <p className="text-sm text-flux-muted leading-relaxed">
            A FluxPay expõe uma API <strong className="text-white">server-to-server</strong> sob{" "}
            <code className="font-mono text-xs text-white">/v1</code>. Você autentica com chave secreta,
            cria cobranças PIX, acompanha o status por consulta ou webhook e consulta o saldo da
            conta.
          </p>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border border-flux-border bg-flux-black px-3 py-2">
              <p className="text-xs text-flux-muted mb-1">Base URL</p>
              <code className="font-mono text-xs break-all">{apiBaseUrl}</code>
            </div>
            <div className="rounded-lg border border-flux-border bg-flux-black px-3 py-2">
              <p className="text-xs text-flux-muted mb-1">Ambiente desta página</p>
              <code className="font-mono text-xs">{isLive ? "Produção (sk_live_)" : "Teste (sk_test_)"}</code>
            </div>
          </div>
          <Callout tone="warn" title="Onde usar a chave">
            Use a chave secreta <strong>somente no seu backend</strong>. Nunca embuta{" "}
            <code className="font-mono text-xs text-white">sk_</code> em app mobile, site ou repositório
            público.
          </Callout>
        </div>
      </section>

      {/* Autenticação */}
      <section className="space-y-3">
        <SectionTitle
          title="Autenticação"
          description="Bearer token com a chave secreta do ambiente."
        />
        <div className="card space-y-4">
          <p className="text-sm text-flux-muted leading-relaxed">
            Envie a chave no cabeçalho <code className="font-mono text-xs text-white">Authorization</code>.
            A própria chave define o ambiente: <code className="font-mono text-xs text-white">sk_test_</code>{" "}
            só vê dados de teste; <code className="font-mono text-xs text-white">sk_live_</code> opera em
            produção. Não existe parâmetro de ambiente na URL.
          </p>
          <Code
            title="Cabeçalhos obrigatórios"
            code={`Authorization: Bearer ${keyExample}\nContent-Type: application/json`}
          />
          <p className="text-sm text-flux-muted leading-relaxed">
            Crie e revogue chaves em <strong className="text-white">API e documentação</strong> neste
            painel. Chaves publicáveis (<code className="font-mono text-xs text-white">pk_</code>) ainda
            não são usadas por endpoints públicos — use apenas secretas.
          </p>
        </div>
      </section>

      {/* Fluxo PIX */}
      <section className="space-y-3">
        <SectionTitle
          title="Cobrança PIX — passo a passo"
          description="Do pedido à confirmação, com QR Code e webhook."
        />
        <div className="card space-y-4">
          <ol className="list-decimal list-inside space-y-2 text-sm text-flux-muted">
            <li>
              <strong className="text-white">Crie a cobrança</strong> com{" "}
              <code className="font-mono text-xs text-white">POST /v1/payments</code> e{" "}
              <code className="font-mono text-xs text-white">payment_method.type = "pix"</code>.
            </li>
            <li>
              <strong className="text-white">Mostre ao pagador</strong> o{" "}
              <code className="font-mono text-xs text-white">pix_copy_paste</code> e/ou a imagem em{" "}
              <code className="font-mono text-xs text-white">pix_qr_code_base64</code>.
            </li>
            <li>
              <strong className="text-white">Aguarde a confirmação</strong> via webhook{" "}
              <code className="font-mono text-xs text-white">payment.succeeded</code> (recomendado) ou
              consulte <code className="font-mono text-xs text-white">GET /v1/payments/:id</code>.
            </li>
            <li>
              <strong className="text-white">Libere o pedido</strong> no seu sistema somente após o status{" "}
              <code className="font-mono text-xs text-white">succeeded</code>.
            </li>
          </ol>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-white">1. Criar cobrança PIX</p>
          <Code title="POST /v1/payments" code={createPix} />
          <Code title="Resposta 201" code={createPixResponse} />
          <Callout title="Campos importantes">
            <ul className="list-disc list-inside space-y-1 mt-1">
              <li>
                <code className="font-mono text-xs text-white">amount</code> — sempre em{" "}
                <strong>centavos</strong> (R$ 49,90 → <code className="font-mono text-xs">4990</code>).
              </li>
              <li>
                <code className="font-mono text-xs text-white">expires_in_seconds</code> — opcional, entre 300
                (5 min) e 604800 (7 dias). Padrão definido pela plataforma.
              </li>
              <li>
                <code className="font-mono text-xs text-white">Idempotency-Key</code> — use o ID do pedido
                para não duplicar cobrança em retry.
              </li>
              <li>
                <code className="font-mono text-xs text-white">metadata</code> — objeto livre; volta nos
                webhooks e nas consultas.
              </li>
            </ul>
          </Callout>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-white">2. Consultar e listar</p>
          <Code title="GET /v1/payments/:id" code={getPayment} />
          <Code title="GET /v1/payments" code={listPayments} />
          <p className="text-sm text-flux-muted">
            Filtros de lista: <code className="font-mono text-xs text-white">limit</code>,{" "}
            <code className="font-mono text-xs text-white">starting_after</code> (cursor),{" "}
            <code className="font-mono text-xs text-white">status</code> (ex.: pending, succeeded,
            canceled, expired).
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-white">3. Cancelar e reembolsar</p>
          <Code title="POST /v1/payments/:id/cancel" code={cancelPayment} />
          <Code title="POST /v1/payments/:id/refund" code={refundPayment} />
          <Callout tone="warn" title="Reembolso">
            <code className="font-mono text-xs text-white">idempotency_key</code> é obrigatório no
            reembolso. <code className="font-mono text-xs text-white">amount</code> opcional = total;
            parcial quando informado. Disponibilidade depende do adquirente e do tempo desde o
            pagamento.
          </Callout>
        </div>
      </section>

      {/* Status */}
      <section className="space-y-3">
        <SectionTitle title="Status da cobrança" description="Ciclo de vida do pagamento PIX." />
        <div className="card">
          <dl className="text-sm">
            {[
              ["pending", "QR gerado; aguardando pagamento do cliente."],
              ["succeeded", "PIX confirmado. Credita saldo conforme regras da conta."],
              ["canceled", "Cancelada antes do pagamento."],
              ["expired", "Prazo do QR esgotou sem pagamento."],
              ["failed", "Falha no processamento (raro em PIX)."],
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

      {/* Clientes */}
      <section className="space-y-3">
        <SectionTitle
          title="Clientes"
          description="Cadastre pagadores para reutilizar em cobranças."
        />
        <Code title="POST /v1/customers" code={createCustomer} />
        <div className="card">
          <Endpoint method="POST" path="/v1/customers">
            Cria cliente. Campos: name, email, phone, document, external_id, metadata.
          </Endpoint>
          <Endpoint method="GET" path="/v1/customers">
            Lista clientes (<code className="font-mono text-xs">limit</code>).
          </Endpoint>
          <Endpoint method="GET" path="/v1/customers/:id">
            Consulta um cliente pelo ID.
          </Endpoint>
        </div>
        <p className="text-sm text-flux-muted">
          Ao criar pagamento, envie <code className="font-mono text-xs text-white">customer_id</code>{" "}
          para vincular a cobrança ao cliente.
        </p>
      </section>

      {/* Checkout */}
      <section className="space-y-3">
        <SectionTitle
          title="Checkout hospedado"
          description="Página da FluxPay para o pagador concluir o PIX."
        />
        <Code title="POST /v1/checkout/sessions" code={checkoutSession} />
        <div className="card space-y-2">
          <p className="text-sm text-flux-muted leading-relaxed">
            A resposta inclui a URL da sessão. Redirecione o cliente para ela. Campos obrigatórios:{" "}
            <code className="font-mono text-xs text-white">amount</code>,{" "}
            <code className="font-mono text-xs text-white">success_url</code>,{" "}
            <code className="font-mono text-xs text-white">cancel_url</code>.
          </p>
          <Endpoint method="POST" path="/v1/checkout/sessions">
            Cria sessão de checkout (requer chave secreta).
          </Endpoint>
          <Endpoint method="GET" path="/v1/checkout/sessions/:id">
            Consulta pública resumida (status, amount, line_items).
          </Endpoint>
        </div>
      </section>

      {/* Saldo */}
      <section className="space-y-3">
        <SectionTitle title="Saldo" description="Disponível e a liberar, por moeda." />
        <Code title="GET /v1/balance" code={balanceExample} />
        <Code title="Resposta" code={balanceResponse} />
        <Callout>
          Valores em <strong>centavos</strong>. <code className="font-mono text-xs text-white">available</code>{" "}
          pode ser sacado (respeitando taxas e regras da conta);{" "}
          <code className="font-mono text-xs text-white">pending</code> ainda não está liberado.
        </Callout>
      </section>

      {/* Webhooks */}
      <section className="space-y-3">
        <SectionTitle
          title="Webhooks (notificações para o seu sistema)"
          description="Receba eventos assinados quando o PIX for pago."
        />
        <div className="space-y-4">
          <Code title="Cadastrar endpoint" code={registerWebhook} />
          <Code title="Corpo do evento" code={webhookPayload} />
          <div className="card space-y-3">
            <p className="text-sm text-flux-muted leading-relaxed">
              Toda entrega inclui <code className="font-mono text-xs text-white">FluxPay-Signature</code>{" "}
              no formato <code className="font-mono text-xs text-white">t=<unix>,v1=<hmac></code>.
              O HMAC-SHA256 é calculado sobre{" "}
              <code className="font-mono text-xs text-white">"<timestamp>.<corpo_bruto>"</code>{" "}
              com o segredo do endpoint.
            </p>
            <p className="text-sm text-flux-muted leading-relaxed">
              Responda <code className="font-mono text-xs text-white">2xx</code> rápido. Em caso de erro ou
              timeout, a FluxPay reenvia com backoff. Trate entregas duplicadas pelo{" "}
              <code className="font-mono text-xs text-white">id</code> do evento.
            </p>
          </div>
          <Code title="Verificação da assinatura (Node.js)" code={verifySignature} />
          <Code title="Handler Express" code={nodeExample} />
          <div className="card">
            <p className="text-sm font-medium text-white mb-2">Eventos comuns</p>
            <ul className="text-sm text-flux-muted space-y-1 list-disc list-inside">
              <li>
                <code className="font-mono text-xs text-white">payment.succeeded</code> — PIX pago
              </li>
              <li>
                <code className="font-mono text-xs text-white">payment.failed</code> — falha
              </li>
              <li>
                <code className="font-mono text-xs text-white">payment.refunded</code> — reembolso
              </li>
              <li>
                <code className="font-mono text-xs text-white">payment.canceled</code> /{" "}
                <code className="font-mono text-xs text-white">payment.expired</code>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Webhook adquirente */}
      <section className="space-y-3">
        <SectionTitle
          title="Webhook de entrada (adquirente → FluxPay)"
          description="URL técnica configurada no painel do adquirente — não é o seu endpoint."
        />
        <div className="card space-y-3">
          <p className="text-sm text-flux-muted leading-relaxed">
            Esta URL é usada <strong className="text-white">pela FluxPay com o adquirente</strong> (ex.:
            NexusPag) para confirmar PIX. Você não precisa chamá-la. Se integrar adquirente próprio com a
            equipe FluxPay, use:
          </p>
          <div className="flex items-center gap-2 rounded-lg border border-flux-border bg-flux-black px-3 py-2">
            <code className="font-mono text-xs break-all min-w-0 flex-1">{webhookInUrl}</code>
            <CopyButton value={webhookInUrl} iconOnly />
          </div>
          <p className="text-sm text-flux-muted">
            Também existe <code className="font-mono text-xs text-white">/v1/webhooks/provider</code>{" "}
            para outros adquirentes (SmokePay, etc.), com assinatura validada por segredo.
          </p>
        </div>
      </section>

      {/* Referência de endpoints */}
      <section className="space-y-3">
        <SectionTitle title="Referência de endpoints" description="Todas as rotas públicas /v1." />
        <div className="card">
          <Endpoint method="POST" path="/v1/payments">
            Cria cobrança (PIX). Body: amount, currency?, description?, customer_id?, metadata?,
            payment_method, expires_in_seconds?, Idempotency-Key.
          </Endpoint>
          <Endpoint method="GET" path="/v1/payments">
            Lista cobranças (limit, starting_after, status).
          </Endpoint>
          <Endpoint method="GET" path="/v1/payments/:id">
            Detalhe da cobrança + QR se ainda pendente.
          </Endpoint>
          <Endpoint method="POST" path="/v1/payments/:id/cancel">
            Cancela cobrança ainda não paga.
          </Endpoint>
          <Endpoint method="POST" path="/v1/payments/:id/refund">
            Reembolso total/parcial (idempotency_key obrigatório).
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
            Status público da sessão.
          </Endpoint>
          <Endpoint method="GET" path="/v1/balance">
            Saldo available / pending.
          </Endpoint>
          <Endpoint method="POST" path="/v1/webhooks/endpoints">
            Cadastra URL de webhook + eventos.
          </Endpoint>
          <Endpoint method="GET" path="/v1/webhooks/endpoints">
            Lista endpoints de webhook da conta.
          </Endpoint>
          <Endpoint method="GET" path="/health">
            Health check da API (sem autenticação).
          </Endpoint>
        </div>
      </section>

      {/* Idempotência */}
      <section className="space-y-3">
        <SectionTitle
          title="Idempotência"
          description="Evite cobranças duplicadas em retry de rede."
        />
        <div className="card">
          <p className="text-sm text-flux-muted leading-relaxed">
            Em criações, envie <code className="font-mono text-xs text-white">Idempotency-Key</code> (ou{" "}
            <code className="font-mono text-xs text-white">idempotency_key</code> no body). Se a mesma chave
            for reenviada no mesmo ambiente, a API devolve a cobrança já criada em vez de gerar outra.
            Use o ID do pedido da sua loja.
          </p>
        </div>
      </section>

      {/* Erros */}
      <section className="space-y-3">
        <SectionTitle title="Erros" description="Formato único em toda a API." />
        <div className="space-y-4">
          <Code
            title="Corpo de erro"
            code={`{
  "error": {
    "type": "validation_error",
    "message": "Informe um valor valido para a cobranca."
  }
}`}
          />
          <div className="card">
            <dl className="text-sm">
              {[
                ["400", "validation_error / invalid_request — campos inválidos."],
                ["401", "authentication_error — chave ausente, inválida ou revogada."],
                ["403", "permission_error — sem permissão para a operação."],
                ["404", "not_found — recurso inexistente neste ambiente."],
                ["409", "conflict — estado inconsistente (ex.: já processado)."],
                ["429", "rate_limit_error — muitas requisições; aguarde."],
                ["502", "provider_error — falha temporária no adquirente; pode retentar."],
                ["503", "service_unavailable — manutenção ou saques pausados."],
              ].map(([code, desc]) => (
                <div
                  key={code}
                  className="flex gap-4 py-2 border-b border-flux-border last:border-0"
                >
                  <dt className="font-mono text-xs w-10 shrink-0 pt-0.5">{code}</dt>
                  <dd className="text-flux-muted">{desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Boas práticas */}
      <section className="space-y-3">
        <SectionTitle title="Boas práticas" description="Integração estável em produção." />
        <div className="card space-y-2 text-sm text-flux-muted leading-relaxed">
          <ul className="list-disc list-inside space-y-2">
            <li>Prefira webhooks a polling agressivo; use GET só como contingência.</li>
            <li>Valide sempre a assinatura HMAC antes de confiar no evento.</li>
            <li>Guarde o <code className="font-mono text-xs text-white">id</code> do pagamento e do evento para auditoria.</li>
            <li>Teste o fluxo completo em <code className="font-mono text-xs text-white">sk_test_</code> antes de ir para live.</li>
            <li>Trate 502/503 com retry exponencial e Idempotency-Key.</li>
            <li>Não confie só no front: só marque pedido como pago após webhook ou consulta succeeded.</li>
          </ul>
        </div>
      </section>

      {/* Painel */}
      <section className="space-y-3">
        <SectionTitle
          title="Além da API"
          description="O que você também faz pelo painel FluxPay."
        />
        <div className="card text-sm text-flux-muted leading-relaxed space-y-2">
          <p>
            A API cobre cobrança, clientes, checkout, saldo e webhooks. No painel você ainda gerencia:
          </p>
          <ul className="list-disc list-inside space-y-1">
            <li>Carteira digital, saques PIX e comprovantes</li>
            <li>Links de pagamento e Modo Caixa</li>
            <li>Cartão virtual FluxPay e KYC</li>
            <li>Splits, ranking, perfil público e suporte</li>
          </ul>
          <p>
            Saques e transferências da carteira são feitos pelo painel (ou fluxos internos autenticados),
            não pela API pública <code className="font-mono text-xs text-white">/v1</code> de cobranças.
          </p>
        </div>
      </section>
    </div>
  );
}
