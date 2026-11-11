import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import { GenGlishLogo } from "@/components/layout/GenGlishLogo";

export const Route = createFileRoute("/privacidade")({
  head: () => ({ meta: [{ title: "Política de Privacidade - GenGlish" }] }),
  component: PrivacyPolicyPage,
});

// Pagina publica (fora do AuthGate, ver __root.tsx). Mantenha o texto alinhado ao que o
// app realmente faz: se surgir uma integracao, coleta ou ferramenta de analytics nova,
// atualize as secoes 2 e 4 e a data abaixo.
const CONTACT_EMAIL = "leonardomatsu05@gmail.com";
const LAST_UPDATED = "11 de novembro de 2026";

function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <GenGlishLogo className="h-9 w-9 text-primary" />
            <p className="text-lg font-semibold leading-none">GenGlish</p>
          </div>
          <Link
            to="/auth"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Link>
        </div>

        <header className="mb-10 space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Política de Privacidade
          </h1>
          <p className="text-sm text-muted-foreground">Última atualização: {LAST_UPDATED}</p>
        </header>

        <div className="space-y-10 text-[15px] leading-relaxed text-foreground/90">
          <p>
            O GenGlish é uma plataforma para professores de inglês organizarem alunos, aulas,
            cobranças, contratos e materiais. Esta política explica quais dados guardamos, para que
            eles são usados e quais são os seus direitos, de acordo com a Lei Geral de Proteção de
            Dados (LGPD, Lei nº 13.709/2018).
          </p>

          <Section title="1. Quem é responsável pelos dados">
            <p>
              <strong>Dados do professor:</strong> o GenGlish é o controlador dos dados da sua conta
              (nome, email, telefone etc.).
            </p>
            <p>
              <strong>Dados dos alunos e responsáveis:</strong> quem decide quais alunos cadastrar e
              quais informações registrar é o professor. Por isso, o professor é o{" "}
              <em>controlador</em> desses dados, e o GenGlish atua como <em>operador</em>: guarda e
              processa as informações apenas para que o professor use a plataforma. O professor é
              responsável por ter uma base legal para tratar os dados dos seus alunos (por exemplo,
              a execução do contrato de aulas) e por informá-los sobre isso.
            </p>
          </Section>

          <Section title="2. Quais dados guardamos">
            <p>
              <strong>Do professor:</strong> nome, email, senha (armazenada de forma criptografada,
              nunca em texto puro), telefone, CPF/CNPJ, chave Pix, foto de perfil e preferências
              (fuso horário, moeda, tema).
            </p>
            <p>
              <strong>Dos alunos e responsáveis, cadastrados pelo professor:</strong> nome, email,
              telefone, CPF/CNPJ, data de nascimento, foto, nível, objetivos e observações; nome,
              CPF, telefone e email do responsável, quando informados; valor da aula, frequência e
              dia de vencimento.
            </p>
            <p>
              <strong>Gerados pelo uso da plataforma:</strong> aulas, presenças, faltas e
              reposições; faturas, pagamentos e recibos; contratos; materiais, arquivos e anotações
              enviados pelo professor.
            </p>
            <p>
              <strong>No seu navegador:</strong> guardamos apenas o necessário para o funcionamento,
              como a sessão de login e preferências de tela (modo escuro, pastas recolhidas).{" "}
              <strong>
                Não usamos cookies de rastreamento, publicidade ou ferramentas de análise de
                comportamento
              </strong>
              , por isso não exibimos aviso de cookies.
            </p>
          </Section>

          <Section title="3. Para que usamos os dados">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Permitir o login e manter a conta do professor segura.</li>
              <li>Organizar a agenda, as aulas, as faltas e as reposições.</li>
              <li>Controlar mensalidades e pagamentos e gerar recibos e contratos.</li>
              <li>Guardar e organizar os materiais de aula do professor.</li>
              <li>
                Enviar emails de serviço, como confirmação de cadastro e recuperação de senha.
              </li>
            </ul>
            <p>
              <strong>Não vendemos, alugamos nem usamos os dados para publicidade.</strong>
            </p>
          </Section>

          <Section title="4. Com quem os dados são compartilhados">
            <p>Os dados só saem do GenGlish nos casos abaixo:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Supabase:</strong> empresa que fornece o servidor, o banco de dados e o
                armazenamento de arquivos onde as informações ficam guardadas.
              </li>
              <li>
                <strong>Google Agenda e Google Meet (opcional):</strong> se o professor conectar a
                conta Google, as aulas são criadas na agenda dele, com o nome do aluno, o horário e,
                se cadastrado, o email do aluno como convidado (o Google envia o convite ao aluno).
                A integração pode ser desconectada a qualquer momento em Configurações.
              </li>
              <li>
                <strong>WhatsApp (quando o professor usa "Cobrar"):</strong> o GenGlish apenas abre
                o WhatsApp com uma mensagem pronta. O envio é feito pelo próprio professor, dentro
                do WhatsApp.
              </li>
              <li>
                <strong>Provedor de email:</strong> usado para enviar os emails de confirmação de
                cadastro e de recuperação de senha.
              </li>
              <li>
                <strong>Obrigação legal:</strong> quando exigido por lei ou por ordem de autoridade
                competente.
              </li>
            </ul>
          </Section>

          <Section title="5. Como protegemos os dados">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Cada professor só tem acesso aos próprios dados e aos dos seus alunos.</li>
              <li>
                Fotos e materiais ficam em armazenamento privado e só são abertos por links
                temporários.
              </li>
              <li>
                As credenciais do Google ficam apenas no servidor e nunca são enviadas ao navegador.
              </li>
              <li>A comunicação com a plataforma é feita por conexão segura (HTTPS).</li>
            </ul>
            <p>
              Nenhum sistema é 100% imune a falhas. Se acontecer um incidente de segurança que possa
              causar risco aos titulares, vamos avisar os envolvidos e a Autoridade Nacional de
              Proteção de Dados (ANPD), conforme a LGPD.
            </p>
          </Section>

          <Section title="6. Por quanto tempo guardamos">
            <p>
              Os dados ficam guardados enquanto a conta do professor estiver ativa. Alunos
              desativados continuam no histórico do professor (aulas, pagamentos e recibos) até que
              ele peça a exclusão. Se a conta for excluída, os dados do professor e dos seus alunos
              são apagados, exceto o que precisarmos manter por obrigação legal. Cópias de segurança
              (backups) podem levar alguns dias a mais para serem substituídas.
            </p>
          </Section>

          <Section title="7. Seus direitos">
            <p>Pela LGPD, você pode pedir a qualquer momento:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Confirmação de que tratamos seus dados e acesso a eles.</li>
              <li>Correção de dados incompletos, incorretos ou desatualizados.</li>
              <li>Uma cópia dos seus dados em formato legível (portabilidade).</li>
              <li>A exclusão dos seus dados e da sua conta.</li>
              <li>Informações sobre com quem os dados são compartilhados.</li>
            </ul>
            <p>
              <strong>Professores</strong> podem corrigir a maior parte dos dados diretamente na
              plataforma. Para os outros pedidos, escreva para o email abaixo.
            </p>
            <p>
              <strong>Alunos e responsáveis</strong> devem, de preferência, falar primeiro com o seu
              professor, que é quem controla esses dados. Se preferir, você também pode escrever
              para nós, e encaminharemos o pedido ao professor.
            </p>
            <p>Respondemos aos pedidos em até 15 dias.</p>
          </Section>

          <Section title="8. Menores de idade">
            <p>
              Alunos menores de idade podem ser cadastrados pelo professor. Nesse caso, cabe ao
              professor obter o consentimento de um dos pais ou responsável legal, e recomendamos
              cadastrar os dados do responsável no perfil do aluno.
            </p>
          </Section>

          <Section title="9. Mudanças nesta política">
            <p>
              Podemos atualizar esta política quando a plataforma mudar. A data da última
              atualização fica no topo desta página. Se a mudança for importante, avisaremos os
              professores dentro da plataforma ou por email.
            </p>
          </Section>

          <Section title="10. Contato">
            <p>
              Dúvidas, pedidos ou reclamações sobre privacidade:{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {CONTACT_EMAIL}
              </a>
              . Você também pode registrar uma reclamação na Autoridade Nacional de Proteção de
              Dados (ANPD).
            </p>
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
      {children}
    </section>
  );
}
