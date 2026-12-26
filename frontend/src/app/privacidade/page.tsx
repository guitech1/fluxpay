import Link from "next/link";
import type { Metadata } from "next";
import { FluxLogo } from "@/components/brand/FluxLogo";

export const metadata: Metadata = {
  title: "Política de Privacidade | FluxPay",
  description:
    "Como a FluxPay coleta, usa e protege dados pessoais no uso da plataforma de pagamentos.",
};

export default function PrivacidadePage() {
  return (
    <div className="min-h-screen bg-flux-black flex flex-col">
      <header className="border-b border-flux-border">
        <div className="max-w-3xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/">
            <FluxLogo markClassName="w-8 h-8" textClassName="text-lg" />
          </Link>
          <Link href="/signup" className="btn-primary text-sm px-4">
            Criar conta
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto px-5 sm:px-6 py-12 sm:py-16">
        <p className="text-xs text-flux-muted mb-3">Última atualização: 26 de dezembro de 2026</p>
        <h1 className="text-3xl font-semibold tracking-tight">Política de Privacidade</h1>
        <p className="mt-4 text-sm text-flux-muted leading-relaxed">
          Esta Política descreve como a FluxPay (“nós”, “nosso” ou “FluxPay”) coleta, usa, armazena
          e compartilha dados pessoais no uso da plataforma de pagamentos (site, painel, API,
          checkout e serviços relacionados).
        </p>
        <p className="mt-3 text-sm text-flux-muted leading-relaxed">
          Ao criar conta ou usar a FluxPay, você declara que leu e compreendeu esta Política.
        </p>

        <div className="mt-10 space-y-10 text-sm leading-relaxed text-white/90">
          <section>
            <h2 className="text-lg font-semibold text-white mb-3">1. Quem controla os dados</h2>
            <p className="text-flux-muted">
              <strong className="text-white">Controlador:</strong> FluxPay
              <br />
              <strong className="text-white">Site:</strong> usefluxpay.com (e domínios relacionados)
              <br />
              <strong className="text-white">Contato para privacidade / LGPD:</strong>{" "}
              <a
                href="mailto:contato.fluxpayofc@gmail.com"
                className="text-flux-red hover:underline"
              >
                contato.fluxpayofc@gmail.com
              </a>
            </p>
            <p className="mt-3 text-flux-muted">
              Se você for um vendedor (merchant) que usa a FluxPay para cobrar clientes finais, em
              regra a FluxPay trata dados da sua conta e dados necessários à operação do pagamento;
              dados do pagador podem ser tratados sob instrução sua e/ou para cumprir obrigações
              legais e de prevenção a fraudes.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">2. Quais dados coletamos</h2>

            <h3 className="font-medium text-white mt-4 mb-2">2.1 Dados de cadastro e conta</h3>
            <ul className="list-disc pl-5 space-y-1 text-flux-muted">
              <li>Nome, e-mail, telefone</li>
              <li>CPF ou CNPJ e dados cadastrais da empresa/pessoa</li>
              <li>Senha (armazenada de forma protegida/hash; não acessamos a senha em texto)</li>
              <li>Dados de perfil e preferências do painel</li>
            </ul>

            <h3 className="font-medium text-white mt-4 mb-2">
              2.2 Dados de verificação de identidade (KYC)
            </h3>
            <p className="text-flux-muted mb-2">
              Quando a verificação estiver ativa, podemos solicitar:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-flux-muted">
              <li>Número de documento (CPF/CNPJ)</li>
              <li>Imagens do documento (frente e verso)</li>
              <li>Selfie segurando o documento</li>
              <li>Status da análise e, se houver, motivo de recusa</li>
            </ul>
            <p className="mt-3 text-flux-muted">
              <strong className="text-white">Uso das fotos:</strong> as imagens de documento e selfie
              são usadas <strong className="text-white">somente para verificar a identidade</strong>{" "}
              do titular da conta. Depois da análise, as fotos são{" "}
              <strong className="text-white">removidas dos nossos servidores</strong>. Podemos manter
              apenas o status da verificação (aprovado, recusado ou pendente) e metadados
              necessários à segurança da plataforma.
            </p>

            <h3 className="font-medium text-white mt-4 mb-2">2.3 Dados de pagamentos e operação</h3>
            <ul className="list-disc pl-5 space-y-1 text-flux-muted">
              <li>Valores, status, datas e identificadores de cobranças</li>
              <li>Dados do pagador informados na cobrança (quando fornecidos)</li>
              <li>Extrato, saldo, saques, reembolsos e movimentações</li>
              <li>Chaves de API (protegidas; texto completo apenas quando aplicável na criação)</li>
              <li>Webhooks configurados e logs de entrega</li>
            </ul>

            <h3 className="font-medium text-white mt-4 mb-2">2.4 Dados técnicos e de segurança</h3>
            <ul className="list-disc pl-5 space-y-1 text-flux-muted">
              <li>Endereço IP, dispositivo/navegador, data e hora de acesso</li>
              <li>Logs de autenticação e de chamadas à API</li>
              <li>Cookies ou armazenamento local necessários ao funcionamento</li>
              <li>Tokens de notificação push (se você ativar)</li>
            </ul>

            <p className="mt-3 text-flux-muted">
              Não vendemos dados pessoais. Não pedimos dados além do necessário à operação e à
              segurança da plataforma.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">3. Para que usamos os dados</h2>
            <ul className="list-disc pl-5 space-y-1 text-flux-muted">
              <li>Criar e gerir sua conta</li>
              <li>Processar cobranças, confirmações, conciliação, saques e reembolsos</li>
              <li>Prevenir fraude, abuso e uso indevido</li>
              <li>Cumprir obrigações legais e regulatórias, quando aplicável</li>
              <li>Verificar identidade (KYC) e manter a integridade da base de usuários</li>
              <li>Comunicações operacionais (status, segurança, mudanças relevantes)</li>
              <li>Melhorar estabilidade, desempenho e segurança</li>
              <li>Atender suporte e direitos previstos na LGPD</li>
            </ul>
            <p className="mt-3 text-flux-muted">
              Bases legais, conforme o caso: execução de contrato; obrigação legal; legítimo
              interesse (segurança e prevenção a fraude, de forma proporcional); e consentimento,
              quando necessário.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">4. Com quem compartilhamos</h2>
            <p className="text-flux-muted mb-2">Compartilhamos dados apenas quando necessário para:</p>
            <ul className="list-disc pl-5 space-y-1 text-flux-muted">
              <li>Provedores de pagamento (PIX, cartão, etc.), para processar a transação</li>
              <li>Infraestrutura (banco de dados, storage, hospedagem), sob contrato e acesso restrito</li>
              <li>Autoridades, quando houver obrigação legal ou ordem válida</li>
              <li>Prestadores de suporte técnico, sob confidencialidade</li>
            </ul>
            <p className="mt-3 text-flux-muted">Não vendemos dados pessoais.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">5. Transferência internacional</h2>
            <p className="text-flux-muted">
              Alguns provedores de infraestrutura podem processar dados fora do Brasil. Nesses
              casos, adotamos medidas compatíveis com a LGPD (contratos e salvaguardas razoáveis).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">6. Por quanto tempo guardamos</h2>
            <ul className="list-disc pl-5 space-y-1 text-flux-muted">
              <li>
                <strong className="text-white">Conta e transações:</strong> enquanto a conta existir
                e pelo tempo exigido por lei, auditoria e prevenção a fraude
              </li>
              <li>
                <strong className="text-white">Logs de segurança e API:</strong> pelo período
                necessário à segurança e investigação de incidentes
              </li>
              <li>
                <strong className="text-white">Fotos de KYC (documento e selfie):</strong> apenas
                para a verificação; após a análise, são excluídas dos servidores. Permanecem só o
                status e metadados essenciais
              </li>
              <li>
                <strong className="text-white">Conta encerrada:</strong> podemos manter o mínimo
                necessário para obrigação legal, disputas e prevenção a fraude
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">7. Segurança</h2>
            <p className="text-flux-muted mb-2">Adotamos medidas razoáveis, incluindo:</p>
            <ul className="list-disc pl-5 space-y-1 text-flux-muted">
              <li>Isolamento de dados por organização (conta)</li>
              <li>Criptografia em trânsito (HTTPS)</li>
              <li>Hash de senhas e proteção de chaves de API</li>
              <li>Controle de acesso e registro de ações relevantes</li>
              <li>Armazenamento privado de documentos de KYC (sem acesso público)</li>
            </ul>
            <p className="mt-3 text-flux-muted">
              Nenhum sistema é 100% seguro. Em incidente relevante, adotaremos as medidas previstas
              na legislação aplicável.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">8. Seus direitos (LGPD)</h2>
            <p className="text-flux-muted mb-2">Você pode solicitar:</p>
            <ul className="list-disc pl-5 space-y-1 text-flux-muted">
              <li>Confirmação de tratamento e acesso aos dados</li>
              <li>Correção de dados incompletos ou desatualizados</li>
              <li>Anonimização, bloqueio ou eliminação de dados desnecessários</li>
              <li>Portabilidade, quando aplicável</li>
              <li>Informação sobre compartilhamentos</li>
              <li>Revogação de consentimento, quando o tratamento se basear nele</li>
              <li>Oposição a tratamentos em legítimo interesse, nos limites da lei</li>
            </ul>
            <p className="mt-3 text-flux-muted">
              Para exercer direitos, escreva para{" "}
              <a
                href="mailto:contato.fluxpayofc@gmail.com"
                className="text-flux-red hover:underline"
              >
                contato.fluxpayofc@gmail.com
              </a>
              . Podemos pedir confirmação de identidade antes de atender.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">9. Cookies</h2>
            <p className="text-flux-muted">
              Usamos o mínimo necessário para manter sessão autenticada, preferências de interface e
              segurança. Você pode bloquear cookies no navegador; algumas funções do painel podem
              deixar de funcionar.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">10. Menores de idade</h2>
            <p className="text-flux-muted">
              A FluxPay não se destina a menores de 18 anos. Não coletamos dados de menores de forma
              consciente. Se identificar cadastro indevido, entre em contato para remoção.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">11. Alterações</h2>
            <p className="text-flux-muted">
              Podemos atualizar este texto. A data de “Última atualização” será revisada. Mudanças
              relevantes podem ser comunicadas no painel ou por e-mail.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">12. Contato</h2>
            <p className="text-flux-muted">
              Dúvidas sobre privacidade ou LGPD:{" "}
              <a
                href="mailto:contato.fluxpayofc@gmail.com"
                className="text-flux-red hover:underline"
              >
                contato.fluxpayofc@gmail.com
              </a>
            </p>
          </section>
        </div>

        <p className="mt-12 text-xs text-flux-muted border-t border-flux-border pt-6">
          Este documento é informativo e descreve as práticas da FluxPay. Não substitui orientação
          jurídica personalizada.
        </p>
      </main>

      <footer className="border-t border-flux-border">
        <div className="max-w-3xl mx-auto px-5 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-flux-muted">
          <FluxLogo markClassName="w-6 h-6" textClassName="text-sm" />
          <div className="flex items-center gap-4">
            <Link href="/privacidade" className="hover:text-white transition-colors">
              Privacidade
            </Link>
            <span>© 2026 FluxPay</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
