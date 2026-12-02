# GenGlish

**Um espaço de trabalho para professores de inglês.** O GenGlish reúne alunos, aulas, materiais e finanças em uma aplicação web, para que a rotina de ensino não dependa de planilhas e anotações espalhadas.

> O produto está em desenvolvimento. A área do professor é o núcleo do sistema, e os alunos têm um portal próprio, acessado por convite do professor.

## O que já funciona

- **Alunos:** cadastro, edição, perfil, foto, notas e histórico de aulas.
- **Agenda:** criação e gestão de aulas, repetição até o fim do mês e fluxo de faltas e reposições.
- **Financeiro:** cobranças por período, geração de cobranças mensais recorrentes e registro de pagamentos vinculados às cobranças.
- **Contratos:** modelos de contrato com variáveis preenchidas pelos dados do aluno, do responsável e do professor, PDF gerado sob demanda e acompanhamento de status.
- **Recibos e relatórios:** PDF de recibo gerado sob demanda e indicadores baseados nos dados registrados.
- **Materiais:** biblioteca com pastas e subpastas, pesquisa e arquivos em armazenamento privado.
- **Painel e configurações:** resumo da operação, perfil do professor e preferência de tema claro ou escuro.
- **Google Calendar e Meet:** conexão opcional para sincronizar aulas e gerar links de reunião.
- **Área do aluno:** o professor convida o aluno por link, e o aluno acessa as próprias aulas, materiais compartilhados e situação financeira.

## Tecnologias

React, TypeScript, TanStack Start/Router, Vite, Tailwind CSS e Supabase (Auth, PostgreSQL, Storage e Edge Functions). A interface inicial foi criada com [Lovable](https://lovable.dev).

## Começando

Você precisa de Node.js e npm, além de um projeto Supabase configurado para usar as funções que dependem de dados reais.

1. Instale as dependências:

   ```bash
   npm ci
   ```

2. Copie `.env.example` para `.env` e preencha as credenciais públicas do seu projeto Supabase:

   ```env
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-publica
   ```

3. No SQL Editor do Supabase, aplique [`database/schema.sql`](database/schema.sql). Para usar a biblioteca de arquivos, aplique também [`database/materials_storage_migration.sql`](database/materials_storage_migration.sql). Em um banco criado antes do módulo de contratos, aplique [`database/contracts_migration.sql`](database/contracts_migration.sql). O upload de fotos requer um bucket privado `profile-photos` e políticas de Storage que limitem o acesso aos arquivos do professor autenticado.

4. Em **Authentication > URL Configuration** no Supabase, configure a URL local do site e inclua `http://localhost:5173`, `http://localhost:5173/auth` e `http://localhost:5173/reset-password` entre as URLs de redirecionamento permitidas (a última é usada pelo link de "Esqueci minha senha"; repita para cada domínio onde o app roda).

5. Inicie o servidor de desenvolvimento:

   ```bash
   npm run dev
   ```

Abra o endereço mostrado no terminal (normalmente `http://localhost:5173`). **Nunca coloque a chave `service_role` ou segredos OAuth em variáveis `VITE_`**: elas são expostas ao navegador.

### Integração opcional com Google

Para conectar Calendar e Meet em um projeto Supabase próprio, aplique [`database/google_calendar_integration.sql`](database/google_calendar_integration.sql), configure o OAuth do Google e os secrets `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI` e `GOOGLE_OAUTH_ALLOWED_RETURN_ORIGINS` no Supabase. Publique as funções em [`supabase/functions`](supabase/functions): `google-auth-start`, `google-auth-callback`, `google-auth-complete`, `google-status`, `google-disconnect` e `google-calendar-sync`. O callback precisa aceitar o retorno do Google sem JWT e apenas devolve o código ao app; quem troca o código pelos tokens é `google-auth-complete`, chamada pelo professor logado. As demais funções devem exigir autenticação. `GOOGLE_OAUTH_ALLOWED_RETURN_ORIGINS` é obrigatório (ex.: `https://seu-dominio.com,http://localhost:8080`). Os tokens OAuth ficam no servidor.

## Comandos úteis

| Comando | Função |
| --- | --- |
| `npm run dev` | Inicia o ambiente de desenvolvimento |
| `npm run build` | Gera a versão de produção |
| `npm run preview` | Visualiza o build localmente |
| `npm run lint` | Executa o ESLint |

## Organização do repositório

| Caminho | Conteúdo |
| --- | --- |
| `src/routes/` | Páginas e rotas da aplicação |
| `src/lib/` | Acesso a dados, autenticação e regras usadas pela interface |
| `src/components/` | Componentes de interface |
| `database/` | Esquema SQL e scripts de configuração do Supabase |
| `supabase/functions/` | Edge Functions da integração com Google |

## Estado do projeto e próximos passos

As telas principais da área do professor já usam dados reais do Supabase. Ainda estão pendentes um fluxo de presença mais completo, sincronização de alterações feitas diretamente no Google Calendar e integração com Google Drive. A sincronização de aulas com Google é uma tentativa complementar: falhas nela não impedem o salvamento da aula no Supabase.

O esquema físico em [`database/schema.sql`](database/schema.sql) é a referência para o banco; [`database/CURRENT_SCHEMA_DECISIONS.md`](database/CURRENT_SCHEMA_DECISIONS.md) explica as principais escolhas. Dados de professores e alunos são protegidos por autenticação, políticas de Row Level Security e buckets privados.
