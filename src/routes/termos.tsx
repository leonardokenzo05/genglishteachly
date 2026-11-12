import { createFileRoute, Link } from "@tanstack/react-router";

import {
  ContactEmailLink,
  LegalPage,
  LegalSection as Section,
} from "@/components/layout/LegalPage";

export const Route = createFileRoute("/termos")({
  head: () => ({ meta: [{ title: "Termos de Uso - GenGlish" }] }),
  component: TermsPage,
});

// Pagina publica (fora do AuthGate, ver __root.tsx). O link desta pagina esta cadastrado na
// tela de consentimento OAuth do Google (Google Auth Platform > Branding). Se surgir plano
// pago, nova integracao ou mudanca relevante de funcionamento, atualize o texto e a data.
const LAST_UPDATED = "12 de novembro de 2026";

const linkClass = "font-medium text-primary underline-offset-4 hover:underline";

function TermsPage() {
  return (
    <LegalPage title="Termos de Uso" lastUpdated={LAST_UPDATED}>
      <p>
        Estes Termos de Uso explicam as regras para usar o GenGlish. Ao criar uma conta ou usar a
        plataforma, você concorda com estes termos e com a{" "}
        <Link to="/privacidade" className={linkClass}>
          Política de Privacidade
        </Link>
        . Se não concordar, não use a plataforma.
      </p>

      <Section title="1. O que é o GenGlish">
        <p>
          O GenGlish é uma ferramenta online para professores de inglês organizarem alunos, agenda
          de aulas, presenças, faltas e reposições, mensalidades e recibos, contratos e materiais.
          Opcionalmente, o professor pode conectar a sua conta Google para que as aulas sejam
          criadas automaticamente no Google Agenda, com link do Google Meet.
        </p>
        <p>
          O GenGlish é uma ferramenta de organização. Ele <strong>não</strong> é uma escola, não
          intermedeia a contratação de aulas e não processa pagamentos entre professores e alunos.
        </p>
      </Section>

      <Section title="2. Conta">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Para criar uma conta, você precisa ter pelo menos 18 anos.</li>
          <li>As informações do cadastro devem ser verdadeiras e mantidas atualizadas.</li>
          <li>
            Você é responsável por manter a sua senha em segredo e por tudo o que for feito com a
            sua conta. Se suspeitar de acesso indevido, troque a senha e avise a gente.
          </li>
          <li>A conta é pessoal e não deve ser compartilhada.</li>
        </ul>
      </Section>

      <Section title="3. Responsabilidades do professor">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            O professor decide quais alunos e informações cadastrar e é o responsável (controlador,
            pela LGPD) pelos dados dos seus alunos e responsáveis. Cabe a ele ter uma base legal
            para tratar esses dados e informar os alunos sobre isso.
          </li>
          <li>
            Para alunos menores de idade, cabe ao professor obter o consentimento de um dos pais ou
            responsável legal.
          </li>
          <li>
            O professor deve ter o direito de usar os materiais e arquivos que enviar para a
            plataforma e não pode enviar conteúdo ilegal, ofensivo ou que viole direitos de
            terceiros.
          </li>
          <li>
            É proibido usar o GenGlish para enviar spam, tentar acessar dados de outros usuários,
            atrapalhar o funcionamento da plataforma ou qualquer outra atividade ilegal.
          </li>
        </ul>
      </Section>

      <Section title="4. Cobranças, recibos e contratos">
        <p>
          O GenGlish ajuda o professor a controlar mensalidades e a gerar recibos e contratos a
          partir de modelos. O valor das aulas, a cobrança e o recebimento são combinados
          diretamente entre professor e aluno. O professor é responsável por conferir o conteúdo dos
          contratos e recibos gerados e por cumprir as obrigações fiscais e legais da sua atividade.
          Os modelos não substituem orientação jurídica ou contábil.
        </p>
      </Section>

      <Section title="5. Serviços de terceiros">
        <p>
          Algumas funções dependem de serviços de outras empresas, como o Google Agenda e o Google
          Meet (integração opcional) e o WhatsApp (botão "Cobrar", que apenas abre o WhatsApp com
          uma mensagem pronta). O uso desses serviços também segue os termos de cada empresa. A
          integração com o Google pode ser desconectada a qualquer momento em Configurações. O
          GenGlish não se responsabiliza por falhas ou mudanças nesses serviços.
        </p>
      </Section>

      <Section title="6. Preço">
        <p>
          Se forem criados planos pagos, as condições e os valores serão informados com antecedência
          e nada será cobrado sem a sua concordância.
        </p>
      </Section>

      <Section title="7. Disponibilidade da plataforma">
        <p>
          Trabalhamos para manter o GenGlish funcionando e fazemos cópias de segurança dos dados,
          mas a plataforma pode ficar fora do ar em alguns momentos, por manutenção ou por problemas
          técnicos, e funções podem ser alteradas, melhoradas ou removidas. Recomendamos que o
          professor guarde cópias dos documentos mais importantes, como contratos assinados.
        </p>
      </Section>

      <Section title="8. Limitação de responsabilidade">
        <p>
          O GenGlish é oferecido no estado em que se encontra. Dentro do permitido pela lei, não
          respondemos por prejuízos indiretos, como lucros cessantes, nem por danos causados por uso
          indevido da conta, por informações cadastradas de forma errada ou por falhas de serviços
          de terceiros. Nada nestes termos limita direitos que o Código de Defesa do Consumidor ou
          outras leis garantem a você.
        </p>
      </Section>

      <Section title="9. Encerramento da conta">
        <p>
          Você pode parar de usar o GenGlish e pedir a exclusão da sua conta a qualquer momento,
          escrevendo para o email abaixo. Podemos suspender ou encerrar contas que violem estes
          termos, avisando o professor sempre que possível. Após a exclusão, os dados são apagados
          conforme a{" "}
          <Link to="/privacidade" className={linkClass}>
            Política de Privacidade
          </Link>
          .
        </p>
      </Section>

      <Section title="10. Mudanças nestes termos">
        <p>
          Podemos atualizar estes termos quando a plataforma mudar. A data da última atualização
          fica no topo desta página. Se a mudança for importante, avisaremos os professores dentro
          da plataforma ou por email. Continuar usando o GenGlish depois da mudança significa que
          você concorda com a nova versão.
        </p>
      </Section>

      <Section title="11. Lei aplicável">
        <p>
          Estes termos seguem as leis do Brasil. Eventuais conflitos serão resolvidos no foro do
          domicílio do usuário, quando ele for consumidor, conforme o Código de Defesa do
          Consumidor.
        </p>
      </Section>

      <Section title="12. Contato">
        <p>
          Dúvidas sobre estes termos: <ContactEmailLink />.
        </p>
      </Section>
    </LegalPage>
  );
}
