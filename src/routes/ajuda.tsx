import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { ContactEmailLink, LegalPage, LegalSection } from "@/components/layout/LegalPage";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export const Route = createFileRoute("/ajuda")({
  head: () => ({ meta: [{ title: "Dúvidas frequentes - GenGlish" }] }),
  component: HelpPage,
});

// Pagina publica (fora do AuthGate, ver __root.tsx). As respostas descrevem o comportamento
// atual do app: quando uma funcionalidade mudar (ex.: exclusao de dados pelo app, verificacao
// do Google concluida), atualize a resposta correspondente e a data.
const LAST_UPDATED = "12 de novembro de 2026";

const linkClass = "font-medium text-primary underline-offset-4 hover:underline";

type Faq = { id: string; question: string; answer: ReactNode };

const groups: { title: string; items: Faq[] }[] = [
  {
    title: "Conta e acesso",
    items: [
      {
        id: "dados-de-outros",
        question: "Outros professores conseguem ver meus alunos?",
        answer: (
          <p>
            Não. Cada professor tem a própria conta e só enxerga os próprios alunos, aulas,
            cobranças, contratos e materiais.
          </p>
        ),
      },
      {
        id: "esqueci-senha",
        question: "Esqueci minha senha. E agora?",
        answer: (
          <p>
            Na tela de login, use a opção de recuperar senha. Você recebe um link por email para
            criar uma senha nova.
          </p>
        ),
      },
    ],
  },
  {
    title: "Google Agenda",
    items: [
      {
        id: "app-nao-verificado",
        question: 'Apareceu "o Google não verificou este app" ao conectar. É seguro?',
        answer: (
          <>
            <p>
              Sim. Esse aviso aparece porque a verificação do GenGlish junto ao Google ainda está em
              andamento. Para continuar, clique em "Avançado" e depois em "Acessar GenGlish".
            </p>
            <p>
              O GenGlish só pede permissão para gerenciar os eventos das aulas na sua agenda. Ele
              não lê seus emails, contatos nem arquivos, e você pode desconectar a qualquer momento
              em Configurações.
            </p>
          </>
        ),
      },
      {
        id: "como-conectar",
        question: "Como conecto o Google Agenda?",
        answer: (
          <p>
            Em Configurações, clique em "Conectar Google" e autorize com a sua conta. A partir daí,
            as aulas que você agendar no GenGlish passam a aparecer na sua agenda, com link do
            Google Meet e o aluno como convidado (se ele tiver email cadastrado).
          </p>
        ),
      },
      {
        id: "aula-nao-apareceu",
        question: "Criei uma aula, mas ela não apareceu no Google Agenda.",
        answer: (
          <>
            <p>
              A aula fica salva no GenGlish mesmo quando o Google falha, então nada se perde.
              Confira em Configurações se a conta Google continua conectada. Se você conectou há
              algum tempo e parou de sincronizar, desconecte e conecte de novo.
            </p>
            <p>
              Depois de reconectar, editar e salvar a aula faz ela ser enviada de novo ao Google.
            </p>
          </>
        ),
      },
      {
        id: "editar-no-google",
        question: "Se eu mudar uma aula direto no Google Agenda, o GenGlish atualiza?",
        answer: (
          <p>
            Ainda não. A sincronização vai só do GenGlish para o Google. Para mudar horário ou
            cancelar uma aula, faça isso na Agenda do GenGlish, que ele atualiza o evento no Google.
          </p>
        ),
      },
    ],
  },
  {
    title: "Financeiro",
    items: [
      {
        id: "cobrancas-automaticas",
        question: "Como as mensalidades são geradas?",
        answer: (
          <p>
            Ao cadastrar o aluno, o GenGlish cria as cobranças mensais a partir do valor da aula, da
            frequência semanal, da forma de pagamento e do dia de vencimento informados no cadastro.
            A primeira cobrança é a do próximo vencimento, e meses que já têm cobrança não são
            duplicados.
          </p>
        ),
      },
      {
        id: "pagamento-parcial",
        question: "O aluno pagou só uma parte. Como registro?",
        answer: (
          <p>
            No Financeiro, clique em "Registrar" na cobrança e informe o valor recebido. Se for
            menor que o total, a cobrança fica como "Parcial" e continua em aberto até você
            registrar o restante.
          </p>
        ),
      },
      {
        id: "cobrar-whatsapp",
        question: "Como funciona o botão de cobrar pelo WhatsApp?",
        answer: (
          <p>
            O botão "Cobrar" aparece nas cobranças atrasadas. Ele abre o WhatsApp com uma mensagem
            de cobrança pronta para o aluno ou o responsável. Você revisa o texto e envia; o
            GenGlish não manda nada sozinho.
          </p>
        ),
      },
      {
        id: "recibos",
        question: "Como gero um recibo?",
        answer: (
          <p>
            Depois de registrar o pagamento no Financeiro, abra a página Recibos: cada pagamento
            recebido aparece lá e pode ser baixado como recibo em PDF.
          </p>
        ),
      },
    ],
  },
  {
    title: "Alunos e aulas",
    items: [
      {
        id: "desativar-aluno",
        question: "O que acontece quando desativo um aluno?",
        answer: (
          <>
            <p>
              As aulas futuras, as reposições pendentes e as mensalidades futuras ainda sem
              pagamento são canceladas. O histórico (aulas dadas, pagamentos, contratos) continua
              guardado, e cobranças atrasadas ou pagas em parte seguem em aberto para você receber.
            </p>
            <p>Se reativar o aluno depois, os itens cancelados não voltam sozinhos.</p>
          </>
        ),
      },
      {
        id: "reposicao",
        question: "Como funcionam as reposições?",
        answer: (
          <p>
            Ao marcar uma falta, você pode gerar uma reposição pendente para o aluno. Ela aparece no
            Dashboard até ser agendada em uma nova data.
          </p>
        ),
      },
    ],
  },
  {
    title: "Privacidade e dados",
    items: [
      {
        id: "lgpd",
        question: "Como peço uma cópia ou a exclusão dos dados?",
        answer: (
          <p>
            Por enquanto, pedidos de exportação ou exclusão definitiva (seus dados ou de um aluno)
            são feitos por email: <ContactEmailLink />. Veja os detalhes na{" "}
            <Link to="/privacidade" className={linkClass}>
              Política de Privacidade
            </Link>
            .
          </p>
        ),
      },
    ],
  },
];

function HelpPage() {
  return (
    <LegalPage title="Dúvidas frequentes" lastUpdated={LAST_UPDATED}>
      <p>Respostas rápidas para as perguntas mais comuns sobre o GenGlish.</p>

      {groups.map((group) => (
        <LegalSection key={group.title} title={group.title}>
          <Accordion type="multiple" className="rounded-xl border border-border bg-card px-4">
            {group.items.map((item) => (
              <AccordionItem key={item.id} value={item.id} className="last:border-b-0">
                <AccordionTrigger className="text-left text-[15px]">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="space-y-3 text-[15px] leading-relaxed text-foreground/90">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </LegalSection>
      ))}

      <p className="text-center text-sm text-muted-foreground">
        Não achou o que procurava? Fale com a gente: <ContactEmailLink />
      </p>
    </LegalPage>
  );
}
