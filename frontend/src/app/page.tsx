import Link from "next/link";
import {
  ArrowRight,
  Shield,
  Zap,
  Code2,
  BarChart3,
  Webhook,
  Lock,
  CreditCard,
  Link2,
  LayoutDashboard,
  Check,
  ChevronDown,
} from "lucide-react";
import { FluxLogo, FluxMark } from "@/components/brand/FluxLogo";

const NAV = [
  { href: "#produto", label: "Produto" },
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#integracao", label: "Desenvolvedores" },
  { href: "#seguranca", label: "Segurança" },
  { href: "#faq", label: "FAQ" },
];

const FEATURES = [
  {
    icon: Zap,
    title: "Cobranças PIX em segundos",
    desc: "Gere pelo painel ou por API e receba a confirmação automaticamente, sem conferência manual.",
  },
  {
    icon: CreditCard,
    title: "Checkout hospedado",
    desc: "Página de pagamento pronta e segura. Sua marca, sem você hospedar o fluxo.",
  },
  {
    icon: Link2,
    title: "Link de pagamento",
    desc: "Crie um link, envie no WhatsApp ou redes e cobre onde o cliente estiver.",
  },
  {
    icon: LayoutDashboard,
    title: "Painel para o time financeiro",
    desc: "Saldo, extrato, cobranças e clientes na mesma tela — sem depender do time de tech.",
  },
  {
    icon: Code2,
    title: "Integração sem atrito",
    desc: "API REST, webhooks assinados e docs. Conecte a FluxPay ao seu sistema no seu ritmo.",
  },
  {
    icon: Shield,
    title: "Segurança desde a base",
    desc: "Isolamento por conta, chaves só como hash, webhooks assinados e limite de requisições.",
  },
];

const BENEFITS = [
  "Mais praticidade e controle no dia a dia",
  "Mais margem de lucro em cada venda",
  "Vendas rápidas, seguras e sem atrito",
];

const STEPS = [
  {
    step: "01",
    title: "Crie sua conta",
    desc: "Cadastro em um minuto. Sua empresa já começa no ambiente de teste, sem nenhum risco.",
  },
  {
    step: "02",
    title: "Gere sua primeira cobrança",
    desc: "Pelo painel, em Pagamentos → Nova cobrança. QR Code e copia e cola gerados na hora.",
  },
  {
    step: "03",
    title: "Integre quando quiser",
    desc: "Chaves de API, webhooks e documentação completa ficam disponíveis dentro da sua conta.",
  },
];

const FAQS = [
  {
    q: "Preciso pagar alguma coisa para criar minha conta?",
    a: "Não. A criação da conta é gratuita e você começa no ambiente de teste, explorando todo o fluxo antes de ativar a produção.",
  },
  {
    q: "Como funciona o ambiente de teste?",
    a: "É um sandbox isolado: você gera cobranças, vê status e testa webhooks sem dinheiro real. Quando estiver pronto, ativa a produção com chaves separadas.",
  },
  {
    q: "Como sei que o pagamento foi confirmado?",
    a: "A confirmação é automática: assim que o PIX é pago, a cobrança muda de status no painel e um webhook assinado é enviado ao seu sistema.",
  },
  {
    q: "Posso vender pelo WhatsApp sem ter um site?",
    a: "Sim. Crie um link de pagamento ou envie o QR/copia e cola gerado no painel. O cliente paga de onde estiver.",
  },
  {
    q: "Como integro a FluxPay ao meu sistema?",
    a: "Use a API REST com chaves de teste/produção, idempotência nas cobranças e webhooks HMAC-SHA256. A documentação fica dentro da sua conta.",
  },
  {
    q: "Meus dados ficam protegidos?",
    a: "Sim. Cada conta é isolada no banco de dados, as chaves de API são guardadas apenas como hash e toda chamada autenticada é auditada.",
  },
];

function RedWaveBg() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute -top-24 right-[-10%] w-[70%] h-[70%] rounded-full bg-flux-red/20 blur-[120px]" />
      <div className="absolute top-1/3 left-[-20%] w-[50%] h-[50%] rounded-full bg-flux-red/10 blur-[100px]" />
      <svg
        className="absolute inset-0 w-full h-full opacity-40"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="waveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FC0019" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FC0019" stopOpacity="0" />
          </linearGradient>
          <pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1" fill="#FC0019" opacity="0.35" />
          </pattern>
        </defs>
        <path
          d="M0 520 C 200 420, 350 620, 520 480 C 700 330, 820 560, 1000 400 C 1100 330, 1160 360, 1200 320 L 1200 0 L 0 0 Z"
          fill="url(#waveGrad)"
          opacity="0.25"
        />
        <path
          d="M0 200 C 180 280, 320 80, 500 180 C 680 280, 800 60, 980 140 C 1100 190, 1160 120, 1200 150 L 1200 0 L 0 0 Z"
          fill="url(#dots)"
          opacity="0.9"
        />
      </svg>
    </div>
  );
}

function PhoneMock() {
  return (
    <div className="relative mx-auto w-full max-w-[320px] sm:max-w-[360px]">
      <div className="absolute -inset-8 bg-flux-red/20 blur-3xl rounded-full" aria-hidden />
      <div className="relative rounded-[2rem] border border-white/10 bg-flux-dark shadow-2xl shadow-black/50 overflow-hidden">
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FluxMark className="w-5 h-5" />
            <span className="text-xs font-medium">FluxPay</span>
          </div>
          <span className="text-[10px] text-flux-muted">Visão geral</span>
        </div>
        <div className="px-4 space-y-3 pb-5">
          <div className="rounded-xl bg-flux-red p-4 text-white">
            <p className="text-[10px] opacity-80">Saldo disponível</p>
            <p className="text-2xl font-semibold tracking-tight mt-1">R$ 22.550,92</p>
            <p className="text-[10px] opacity-70 mt-1">Pronto para sacar</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-flux-border bg-flux-black/60 p-3">
              <p className="text-[10px] text-flux-muted">Recebido hoje</p>
              <p className="text-sm font-semibold mt-1">R$ 61.480</p>
            </div>
            <div className="rounded-xl border border-flux-border bg-flux-black/60 p-3">
              <p className="text-[10px] text-flux-muted">Cobranças</p>
              <p className="text-sm font-semibold mt-1">1.284</p>
            </div>
          </div>
          <div className="rounded-xl border border-flux-border bg-flux-black/60 p-3 flex gap-3 items-center">
            <div className="w-16 h-16 rounded-lg bg-white flex items-center justify-center shrink-0">
              <div className="w-12 h-12 grid grid-cols-3 gap-0.5">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div
                    key={i}
                    className={`rounded-[1px] ${
                      [0, 2, 4, 6, 8].includes(i) ? "bg-black" : "bg-black/30"
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-flux-muted">PIX gerado</p>
              <p className="text-xs font-mono truncate">00020126...BR.GOV</p>
              <p className="text-sm font-semibold text-flux-red mt-1">R$ 189,00</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardMock() {
  return (
    <div className="relative rounded-2xl border border-white/10 bg-flux-dark/90 overflow-hidden shadow-2xl shadow-black/40">
      <div className="flex border-b border-flux-border">
        <aside className="hidden sm:block w-40 border-r border-flux-border p-3 space-y-1">
          <div className="flex items-center gap-2 px-2 py-1.5 mb-2">
            <FluxMark className="w-4 h-4" />
            <span className="text-xs font-medium">FluxPay</span>
          </div>
          {["Visão geral", "Cobranças", "Links", "Clientes", "Saques"].map((item, i) => (
            <div
              key={item}
              className={`text-[11px] px-2 py-1.5 rounded-md ${
                i === 0 ? "bg-flux-red/15 text-white" : "text-flux-muted"
              }`}
            >
              {item}
            </div>
          ))}
        </aside>
        <div className="flex-1 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Visão geral</p>
            <span className="text-[10px] px-2 py-1 rounded-full bg-flux-red text-white">Nova cobrança</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-flux-red p-3 col-span-1">
              <p className="text-[9px] text-white/80">Saldo disponível</p>
              <p className="text-sm font-semibold text-white mt-1">R$ 22.550</p>
            </div>
            <div className="rounded-xl border border-flux-border p-3">
              <p className="text-[9px] text-flux-muted">Recebido hoje</p>
              <p className="text-sm font-semibold mt-1">R$ 61.480</p>
            </div>
            <div className="rounded-xl border border-flux-border p-3">
              <p className="text-[9px] text-flux-muted">Pagas</p>
              <p className="text-sm font-semibold mt-1">1.284</p>
            </div>
          </div>
          <div className="rounded-xl border border-flux-border p-3">
            <div className="flex items-end gap-1 h-16">
              {[40, 55, 35, 70, 50, 85, 60, 90, 45, 75, 95, 65].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-sm bg-flux-red/80"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
            <p className="text-[10px] text-flux-muted mt-2">Fluxo de recebimentos · R$ 540.323</p>
          </div>
        </div>
      </div>
      <div className="h-1.5 w-full bg-gradient-to-r from-transparent via-flux-red to-transparent opacity-80" />
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-flux-black flex flex-col relative">
      <RedWaveBg />

      <header className="relative z-30 sticky top-0 border-b border-white/5 bg-flux-black/70 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-4">
          <FluxLogo markClassName="w-8 h-8" textClassName="text-lg" />
          <nav className="hidden lg:flex items-center gap-6 text-sm text-flux-muted">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="hover:text-white transition-colors">
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/login" className="btn-ghost text-sm px-3 sm:px-4">
              Entrar
            </Link>
            <Link href="/signup" className="btn-primary text-sm px-3 sm:px-4">
              Criar conta
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-5 sm:px-6 pt-14 sm:pt-20 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-10 items-center">
            <div>
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12]">
                Receba por PIX com{" "}
                <span className="text-flux-red">controle total</span> do início ao fim.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-flux-muted leading-relaxed max-w-xl">
                Cobranças, checkout hospedado, confirmação automática e um painel que revela
                exatamente onde está cada real. Para quem vende pelo site, pelo WhatsApp ou por
                integração própria.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Link href="/signup" className="btn-primary px-6 py-3">
                  Criar conta grátis
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link href="/login" className="btn-secondary px-6 py-3">
                  Já tenho conta
                </Link>
              </div>
              <p className="mt-4 text-xs text-flux-muted">
                Sua conta nasce no ambiente de teste. Nada é cobrado até você ativar a produção.
              </p>
            </div>
            <PhoneMock />
          </div>
        </section>

        {/* Gestão + card */}
        <section id="produto" className="border-t border-white/5">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Transforme sua gestão de pagamentos com a{" "}
                <span className="text-flux-red">FluxPay</span>.
              </h2>
              <p className="mt-3 text-sm text-flux-muted leading-relaxed max-w-md">
                O hub completo para sua operação decolar, com tudo o que você precisa para gerar o
                negócio em alta performance.
              </p>
              <ul className="mt-6 space-y-3">
                {BENEFITS.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm">
                    <span className="mt-0.5 p-0.5 rounded-full bg-flux-red/15 text-flux-red">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative flex justify-center">
              <div className="absolute inset-0 bg-flux-red/25 blur-3xl rounded-full" aria-hidden />
              <div className="relative w-full max-w-sm aspect-[4/3] rounded-2xl border border-white/10 bg-gradient-to-br from-flux-red/40 via-flux-black to-black flex items-center justify-center overflow-hidden">
                <div className="w-48 h-28 rounded-xl bg-zinc-900 border border-white/10 shadow-xl rotate-[-8deg] flex flex-col justify-between p-4">
                  <div className="flex justify-between items-start">
                    <div className="w-8 h-6 rounded bg-amber-400/80" />
                    <FluxMark className="w-5 h-5" color="#FC0019" cut="#18181b" />
                  </div>
                  <p className="text-[10px] tracking-[0.2em] text-white/50 font-mono">•••• 4242</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features grid */}
        <section className="border-t border-white/5 bg-flux-dark/30">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Tudo o que sua operação precisa para{" "}
                <span className="text-flux-red">receber por PIX</span>
              </h2>
              <p className="mt-3 text-sm text-flux-muted">
                Cobrar, confirmar, conciliar e sacar em uma única plataforma, sem depender do time
                de tecnologia.
              </p>
            </div>
            <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {FEATURES.map((f) => (
                <div
                  key={f.title}
                  className="rounded-2xl border border-white/8 bg-flux-black/50 p-5 hover:border-flux-red/30 transition-colors"
                >
                  <div className="p-2.5 rounded-xl bg-flux-red/10 w-fit mb-4">
                    <f.icon className="w-5 h-5 text-flux-red" />
                  </div>
                  <h3 className="font-medium">{f.title}</h3>
                  <p className="mt-2 text-sm text-flux-muted leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Steps */}
        <section id="como-funciona" className="border-t border-white/5">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-center">
              Do cadastro à primeira cobrança <span className="text-flux-red">em minutos</span>.
            </h2>
            <p className="text-center text-sm text-flux-muted mt-2">
              Três passos para sair do zero e começar a receber, com segurança desde o primeiro
              clique.
            </p>
            <ol className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-5">
              {STEPS.map((s) => (
                <li
                  key={s.step}
                  className="rounded-2xl border border-white/8 bg-flux-dark/40 p-6 relative"
                >
                  <span className="font-mono text-xs text-flux-red">{s.step}</span>
                  <h3 className="font-medium mt-3 text-lg">{s.title}</h3>
                  <p className="mt-2 text-sm text-flux-muted leading-relaxed">{s.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* API */}
        <section id="integracao" className="border-t border-white/5 bg-flux-dark/30">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Feito para <span className="text-flux-red">integrar</span>.
              </h2>
              <p className="text-flux-muted mt-3 text-sm leading-relaxed max-w-lg">
                Uma API REST com chaves separadas por ambiente, chave de idempotência em toda
                criação de cobrança e webhooks assinados, para confirmar o pagamento no seu sistema
                sem ficar consultando a API.
              </p>
              <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { icon: Code2, title: "API REST", desc: "Cobranças, clientes, checkout e saldo." },
                  {
                    icon: Webhook,
                    title: "Webhooks assinados",
                    desc: "HMAC-SHA256 e reenvio automático.",
                  },
                  {
                    icon: Lock,
                    title: "Ambientes separados",
                    desc: "Teste e produção com chaves distintas.",
                  },
                  {
                    icon: Shield,
                    title: "Dados isolados",
                    desc: "Cada conta enxerga apenas os próprios dados.",
                  },
                ].map((item) => (
                  <li
                    key={item.title}
                    className="rounded-xl border border-white/8 bg-flux-black/40 p-4"
                  >
                    <item.icon className="w-4 h-4 text-flux-red" />
                    <h3 className="font-medium text-sm mt-2">{item.title}</h3>
                    <p className="text-xs text-flux-muted mt-1">{item.desc}</p>
                  </li>
                ))}
              </ul>
              <Link href="/signup" className="btn-secondary mt-6 inline-flex text-sm">
                Criar conta e acessar a documentação
              </Link>
            </div>
            <div className="rounded-2xl border border-white/8 bg-flux-black/60 p-5 font-mono text-[11px] leading-relaxed text-flux-muted overflow-x-auto">
              <p className="text-flux-red/90">POST /v1/charges</p>
              <pre className="mt-3 whitespace-pre-wrap text-white/80">{`{
  "amount": 18900,
  "currency": "BRL",
  "payment_method": "pix",
  "idempotency_key": "order-1042"
}`}</pre>
              <p className="mt-4 text-emerald-400/90">← 201 Created</p>
              <pre className="mt-2 whitespace-pre-wrap">{`{
  "id": "ch_9f2a…",
  "status": "pending",
  "pix": { "qr_code": "000201…" }
}`}</pre>
            </div>
          </div>
        </section>

        {/* Painel */}
        <section className="border-t border-white/5">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Um painel que mostra <span className="text-flux-red">exatamente</span> onde seu
                dinheiro está.
              </h2>
              <p className="mt-3 text-sm text-flux-muted">
                Cobranças, saldo, extrato e clientes em tempo real, com clareza total para o time
                financeiro decidir rápido.
              </p>
            </div>
            <DashboardMock />
          </div>
        </section>

        {/* Segurança */}
        <section id="seguranca" className="border-t border-white/5 bg-flux-dark/30">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
            <h2 className="text-2xl font-semibold tracking-tight">Segurança</h2>
            <dl className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                [
                  "Isolamento por conta",
                  "Regras no próprio banco impedem que uma conta leia dados de outra.",
                ],
                [
                  "Chaves protegidas",
                  "Chaves de API são guardadas apenas como hash e podem ser revogadas a qualquer momento.",
                ],
                [
                  "Webhooks assinados",
                  "Toda notificação vai com assinatura, para você confirmar a origem.",
                ],
                [
                  "Auditoria",
                  "Cada chamada autenticada fica registrada com data, origem e resultado.",
                ],
              ].map(([title, desc]) => (
                <div key={title}>
                  <dt className="font-medium text-sm flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-flux-red" />
                    {title}
                  </dt>
                  <dd className="text-sm text-flux-muted mt-1.5 leading-relaxed">{desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-white/5">
          <div className="max-w-3xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-center">
              Perguntas frequentes
            </h2>
            <p className="text-center text-sm text-flux-muted mt-2">
              Não encontrou o que procurava? Fale com o nosso time.
            </p>
            <div className="mt-10 space-y-2">
              {FAQS.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-xl border border-white/8 bg-flux-dark/40 open:border-flux-red/25"
                >
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-3 px-4 py-3.5 text-sm font-medium">
                    {item.q}
                    <ChevronDown className="w-4 h-4 text-flux-muted shrink-0 group-open:rotate-180 transition-transform" />
                  </summary>
                  <p className="px-4 pb-4 text-sm text-flux-muted leading-relaxed">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="border-t border-white/5 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-t from-flux-red/20 via-transparent to-transparent" aria-hidden />
          <div className="relative max-w-6xl mx-auto px-5 sm:px-6 py-20 sm:py-28 text-center">
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight">
              Comece pelo ambiente de teste.
            </h2>
            <p className="text-flux-muted mt-3 text-sm max-w-md mx-auto">
              Crie a conta, gere uma cobrança e veja o fluxo inteiro funcionando antes de ativar a
              produção.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/signup" className="btn-primary px-6 py-3">
                Criar minha conta
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/login" className="btn-secondary px-6 py-3">
                Já tenho conta
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/5">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-flux-muted">
          <FluxLogo markClassName="w-6 h-6" textClassName="text-sm" />
          <span>© 2026 FluxPay. Todos os direitos reservados.</span>
        </div>
      </footer>
    </div>
  );
}
