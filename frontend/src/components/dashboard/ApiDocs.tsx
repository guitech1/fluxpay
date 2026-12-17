import type { Environment } from "@/lib/types";
import { SectionTitle } from "./ui";

export function ApiDocs({
  environment,
  apiBaseUrl,
  webhookInUrl,
}: {
  environment: Environment;
  apiBaseUrl: string;
  webhookInUrl: string;
}) {
  const isLive = environment === "live";

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <SectionTitle
          title="Documentacao da API FluxPay"
          description="Referencia da API: autenticacao, PIX, webhooks e endpoints."
        />
        <div className="card space-y-3 text-sm text-flux-muted leading-relaxed">
          <p>
            Base URL:{" "}
            <code className="font-mono text-xs text-white break-all">{apiBaseUrl}</code>
          </p>
          <p>
            Ambiente:{" "}
            <code className="font-mono text-xs text-white">
              {isLive ? "Producao (sk_live_)" : "Teste (sk_test_)"}
            </code>
          </p>
          <p>
            Webhook (recebimento de eventos):{" "}
            <code className="font-mono text-xs text-white break-all">{webhookInUrl}</code>
          </p>
          <p>
            Cabecalho de assinatura:{" "}
            <code className="font-mono text-xs text-white">
              {"FluxPay-Signature: t=<unix>,v1=<hmac>"}
            </code>
          </p>
          <p>
            Use a chave secreta apenas no servidor. Crie cobrancas com{" "}
            <code className="font-mono text-xs text-white">POST /v1/payments</code> e confirme por
            webhook <code className="font-mono text-xs text-white">payment.succeeded</code>.
          </p>
        </div>
      </section>
    </div>
  );
}
