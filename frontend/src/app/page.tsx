import Link from "next/link";
import {
  ArrowRight,
  Zap,
  CreditCard,
  FileText,
  Wallet,
  Code2,
  Shield,
  Webhook,
  Lock,
  BarChart3,
} from "lucide-react";
import { FluxLogo } from "@/components/brand/FluxLogo";

/**
 * Site público — landing profissional FluxPay.
 */

const PRODUCTS = [
  {
    icon: Zap,
    title: "PIX instantâneo",
    desc: "Cobranças e confirmações automáticas. QR Code e copia e cola em segundos.",
  },
  {
    icon: CreditCard,
    title: "Cartão de crédito",
    desc: "Checkout integrado, tokenização segura e parcelamento no seu fluxo.",
  },
  {
    icon: FileText,
    title: "Boleto",
    desc: "Geração, linha digitável, PDF e acompanhamento do status até a confirmação.",
  },
  {
    icon: Wallet,
    title: "Conta digital",
    desc: "Saldo, extrato e movimentação da operação em um só lugar no painel.",
  },
  {
    icon: Code2,
    title: "API para desenvolvedores",
    desc: "Integrações, webhooks assinados e documentação completa no ambiente da conta.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Crie sua conta",
    desc: "Cadastro rápido. Você começa no ambiente de teste, sem risco.",
  },
  {
    step: "02",
    title: "Gere a primeira cobrança",
    desc: "Pelo painel ou pela API. Confirmação automática quando o cliente pagar.",
  },
  {
    step: "03",
    title: "Escale com integração",
    desc: "Chaves de API, webhooks e o mesmo fluxo em produção quando estiver pronto.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-flux-black flex flex-col text-white">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-flux-black/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between">
          <FluxLogo markClassName="w-8 h-8" textClassName="text-lg tracking-tight" />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="text-sm text-flux-muted hover:text-white transition-colors px-3 py-2 rounded-full"
            >
              Entrar
            </Link>
            <Link href="/signup" className="btn-primary text-sm !min-h-0 !py-2 px-4">
              Criar conta
            </Link>
          </div>
        </div>
        {/* Linha vermelha correndo sob o header */}
        <div className="relative h-[2px] w-full overflow-hidden bg-flux-red/15">
          <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-flux-red to-transparent animate-flux-line" />
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-flux-border">
          <div
            className="pointer-events-none absolute inset-0 opacity-90"
            style={{
              background:
                "radial-gradient(70% 55% at 50% -10%, rgba(252,0,25,0.18), transparent 65%), radial-gradient(40% 30% at 80% 20%, rgba(252,0,25,0.06), transparent)",
            }}
          />
          <div className="relative max-w-6xl mx-auto px-5 sm:px-6 pt-16 sm:pt-24 pb-16 sm:pb-20 text-center">
            <div className="animate-flux-fade-up inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.18em] text-flux-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-flux-red animate-pulse" />
              Gateway de pagamentos
            </div>

            <h1 className="animate-flux-fade-up mt-7 text-[2.1rem] sm:text-5xl lg:text-[3.35rem] font-semibold tracking-tight leading-[1.12] max-w-3xl mx-auto">
              Receba por{" "}
              <span className="text-flux-red">PIX</span> com controle total
              <span className="text-white/90"> do início ao fim</span>
            </h1>

            <p
              className="animate-flux-fade-up mt-5 text-[15px] sm:text-lg text-flux-muted max-w-xl mx-auto leading-relaxed"
              style={{ animationDelay: "0.08s" }}
            >
              Cobranças, checkout hospedado, confirmação automática e um painel
              que mostra exatamente onde está o seu dinheiro.
            </p>

            <div
              className="animate-flux-fade-up mt-9 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3"
              style={{ animationDelay: "0.14s" }}
            >
              <Link href="/signup" className="btn-primary px-7 py-3 text-[15px]">
                Criar conta grátis
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/login" className="btn-secondary px-7 py-3 text-[15px]">
                Já tenho conta
              </Link>
            </div>

            <p className="mt-5 text-xs text-flux-muted/80">
              Sua conta começa no ambiente de teste. Nenhuma cobrança real até você ativar a produção.
            </p>
          </div>
        </section>

        {/* O que a FluxPay oferece */}
        <section className="border-b border-flux-border">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-[11px] uppercase tracking-[0.2em] text-flux-red font-medium">
                Produto
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight">
                O que a FluxPay oferece
              </h2>
              <p className="mt-3 text-sm sm:text-base text-flux-muted leading-relaxed">
                Tudo que você precisa para receber, acompanhar e integrar —
                com a mesma identidade visual do painel.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {PRODUCTS.map((item) => (
                <div
                  key={item.title}
                  className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent p-5 sm:p-6 transition-colors hover:border-flux-red/30"
                >
                  <div className="absolute top-0 left-0 right-0 h-[1px] overflow-hidden">
                    <div className="h-full w-1/2 bg-gradient-to-r from-transparent via-flux-red/80 to-transparent opacity-0 group-hover:opacity-100 group-hover:animate-flux-line" />
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-flux-red/10 border border-flux-red/20 flex items-center justify-center mb-4">
                    <item.icon className="w-5 h-5 text-flux-red" />
                  </div>
                  <h3 className="text-base font-semibold tracking-tight">{item.title}</h3>
                  <p className="mt-2 text-sm text-flux-muted leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section className="border-b border-flux-border bg-flux-dark/30">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
            <p className="text-[11px] uppercase tracking-[0.2em] text-flux-red font-medium">
              Fluxo
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight">
              Do cadastro à primeira cobrança
            </h2>
            <ol className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {STEPS.map((s) => (
                <li
                  key={s.step}
                  className="relative rounded-2xl border border-white/10 bg-flux-black/40 p-6"
                >
                  <span className="text-flux-red/90 font-mono text-sm tracking-widest">{s.step}</span>
                  <h3 className="mt-3 font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-flux-muted leading-relaxed">{s.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Confiança */}
        <section className="border-b border-flux-border">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
            <div className="max-w-xl">
              <p className="text-[11px] uppercase tracking-[0.2em] text-flux-red font-medium">
                Operação
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight">
                Feito para quem precisa de clareza
              </h2>
              <p className="mt-3 text-sm sm:text-base text-flux-muted leading-relaxed">
                Painel para o financeiro, API para o time técnico e segurança
                aplicada em cada camada da conta.
              </p>
            </div>
            <dl className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Shield,
                  title: "Isolamento por conta",
                  desc: "Cada organização só acessa os próprios dados.",
                },
                {
                  icon: Lock,
                  title: "Chaves protegidas",
                  desc: "API keys apenas como hash; revogação imediata.",
                },
                {
                  icon: Webhook,
                  title: "Webhooks assinados",
                  desc: "Notificações com assinatura para validar a origem.",
                },
                {
                  icon: BarChart3,
                  title: "Extrato e saldo",
                  desc: "Visão clara do que entrou, do que saiu e do disponível.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/8 bg-white/[0.02] p-5"
                >
                  <item.icon className="w-5 h-5 text-flux-red mb-3" />
                  <dt className="font-medium text-sm">{item.title}</dt>
                  <dd className="text-sm text-flux-muted mt-1.5 leading-relaxed">{item.desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* CTA final */}
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(50% 80% at 50% 100%, rgba(252,0,25,0.12), transparent 70%)",
            }}
          />
          <div className="relative max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20 text-center">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Comece pelo ambiente de teste
            </h2>
            <p className="text-flux-muted mt-3 text-sm max-w-md mx-auto leading-relaxed">
              Crie a conta, gere uma cobrança e veja o fluxo completo antes de ativar a produção.
            </p>
            <Link href="/signup" className="btn-primary mt-8 px-7 py-3 inline-flex">
              Criar conta
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-flux-border">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-flux-muted">
          <FluxLogo markClassName="w-6 h-6" textClassName="text-sm" />
          <span>© 2026 FluxPay. Todos os direitos reservados.</span>
        </div>
        <div className="relative h-[2px] w-full overflow-hidden bg-flux-red/10">
          <div className="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-flux-red/70 to-transparent animate-flux-line" />
        </div>
      </footer>
    </div>
  );
}
