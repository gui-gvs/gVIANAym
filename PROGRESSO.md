# PROGRESSO — gVIANAym

**Última atualização:** 2026-12-21
**Leia primeiro, nesta ordem:** `AGENTS-gVIANAym.md` → `gVIANAym-requisitos-para-Claude-Code.md` → `ARQUITETURA.md` → este arquivo.

---

## 1. Estado atual

**Etapa 0 (fundação técnica) concluída. Etapa 1 (autenticação e perfis) implementada e verificada. Etapa 2 (papéis e vínculos) implementada e verificada**, com interface, API, testes unitários, de integração com PostgreSQL e fluxo HTTP no navegador.

A Etapa 1 está utilizável pelo navegador: cadastro, confirmação de e-mail, entrada, recuperação de senha, área da conta (perfil, e-mail, senha, sessões e exclusão com prazo de recuperação). Ver seção 2 e seção 4.

**Ainda não publicado na internet.** Hospedagem continua pendente (seção 6.1). O projeto é de estudo e demonstração: a confirmação de e-mail é simulada dentro do site (ADR-0014), sem provedor.

**Correção de 2026-12-21:** o cadastro respondia `500 INTERNAL_ERROR`. Causa: `DATABASE_URL` e `APP_SECRET` ausentes no ambiente do servidor. O erro era lançado como `Error` comum, então virava 500 sem registro da causa. Agora a configuração ausente responde 503 com o nome das variáveis no log (`config.invalid`), e falhas de banco registram o SQLSTATE (ver seção 2.3).

**Etapa 3 (biblioteca de exercícios) implementada e verificada** (ver seção 2.5). **Etapa 4 (treinos e atribuições) implementada e verificada** (seção 2.6). **Etapa 5 (programação e execução) implementada e verificada** (seção 2.7). **Etapa 6 (grupos, aulas e comunicados) implementada e verificada** (seção 2.8). **Etapa 11 (segurança, auditoria e fechamento) implementada** (seção 2.13). Os testes completos e o build de produção estão na seção 2.13. Modelos de relatório são provisórios. Upload de mídia, canal de notificação, CSP estrita, política de retenção e backup continuam pendentes.

**Próxima etapa:** nenhuma. Produto completo pelas etapas 1 a 11, com pendências registradas.

---

## 2. O que foi construído

### 2.1 Etapa 0 (fundação)

- **Repositório:** Git na pasta do projeto, com histórico começando pelos documentos de planejamento (preservados sem alteração).
- **Stack:** Next.js 16, React 19, TypeScript estrito, Tailwind CSS 4, shadcn/ui (base Radix), Drizzle ORM e Drizzle Kit, PostgreSQL 17, Zod, TanStack Query, React Hook Form, Recharts, lucide-react.
- **Qualidade:** ESLint, Prettier, verificação de tipos, Vitest (com cobertura), Playwright (desktop e celular), CI no GitHub Actions.
- **Identidade visual:** tokens RED CORE em `globals.css` e `tokens.ts`, com teste que impede divergência. Tema escuro. Tons intermediários e tipografia provisórios.
- **Fundação:** configuração de ambiente validada (`src/shared/config/env.ts`), erros com formato único (`src/shared/errors/`), validação Zod, logger sem dados pessoais, envoltório de Route Handler, ator e autorização (`src/authorization/`), cliente do banco sob demanda, relógio injetável, estados de tela (`src/ui/patterns/`).
### 2.3 Correção do cadastro com 500 e caixa de demonstração

- **Causa do 500:** `getServerEnv` lançava `Error` quando `DATABASE_URL` e `APP_SECRET` faltavam. O tratador de rotas não reconhecia esse erro, respondia `INTERNAL_ERROR` e registrava só `request.failed`, sem causa. Reproduzido em 2026-12-21: `POST /api/v1/auth/signup` respondeu 500, e o erro isolado foi `Configuração de ambiente inválida: DATABASE_URL, APP_SECRET`.
- **Correção:** `EnvConfigError` (503, com nomes das variáveis no log) e `detail` seguro nas falhas inesperadas: SQLSTATE ou código de rede, nunca a mensagem.
- **Confirmação simulada (ADR-0014):** transporte `demo` grava o e-mail na tabela `demo_mailbox` (migração `0002`). A interface mostra a caixa simulada com o código nas telas de confirmação e de recuperação. Padrão fora de produção; recusado em produção.
- **Formulários:** declaram `method="post"` e o botão só habilita após a hidratação. Antes, um envio antes do JavaScript carregar punha senha e CPF na URL (`/cadastro?...&password=...`). Coberto por teste E2E.
- **Módulos:** 18 pastas de domínio em `src/modules/`. Os de `auth` e `users` estão implementados na Etapa 1; os demais são marcadores.

### 2.2 Etapa 1 (autenticação e perfis)

**Backend (`src/modules/auth`, `src/modules/users`, `src/app/api/v1`):**

- **Cadastro** com nome, data de nascimento, CPF, e-mail, usuário e senha. CPF validado; guardado como HMAC (unicidade) e cifrado com AES-256-GCM. Nunca em claro. Conflitos de e-mail, usuário ou CPF são informados por campo (ADR-0012, risco de enumeração aceito provisoriamente).
- **Confirmação de e-mail** por código de 6 dígitos (HMAC, validade de 10 minutos, reenvio a cada 60 s, 5 tentativas por código). Cada código é único e vale só para a finalidade para a qual foi emitido (ADR-0008).
- **Entrada** por e-mail ou usuário, com mensagem genérica para credenciais inválidas e comparação de tempo constante para contas inexistentes.
- **Limite de tentativas de entrada** por identificador: 5 falhas em 15 minutos bloqueiam por 15 minutos, inclusive para identificadores inexistentes (ADR-0013). Ver seção 6.3 para o trade-off.
- **Recuperação de senha** por código enviado ao e-mail da conta confirmada. A resposta é sempre a mesma, existindo ou não a conta. Trocar a senha encerra todas as sessões (ADR-0012).
- **Sessões** em cookie `HttpOnly`, `SameSite=Lax`, `Secure` em produção. O banco guarda só o hash do token. Lista, encerramento individual e encerramento das outras sessões.
- **Perfil:** nome, usuário, preferências de notificação e de acessibilidade. CPF e data de nascimento não são editáveis; a API rejeita esses campos em vez de ignorá-los.
- **Senha:** troca exige a senha atual e encerra as outras sessões.
- **E-mail:** troca em duas etapas. A senha atual envia o código ao novo endereço; o código confirma. Enquanto isso, o e-mail atual continua valendo.
- **Exclusão de conta:** o pedido exige a senha atual, desativa a conta (`pending_deletion`) e abre prazo de recuperação de 7 dias, que pode ser cancelado. **Nenhum dado é apagado fisicamente** (ver seção 6.3).
- **Proteção CSRF:** toda mutação exige `Content-Type: application/json` (ADR-0012).

**Interface (`src/app`, `src/ui`):**

- `/cadastro`, `/entrar`, `/verificar-email`, `/recuperar-senha`, `/recuperar-senha/redefinir`, `/conta`.
- Formulários com React Hook Form e Zod. Os schemas são os mesmos do servidor (`src/shared/contracts/account.ts`). A validação no cliente é só orientação; o servidor valida tudo de novo.
- Erros da API vão para o campo correspondente. Mensagem geral em `role="alert"`; sucesso em `p[role="status"]`.
- Área da conta: duas colunas no desktop, uma coluna no celular. Sem sessão, redireciona para `/entrar`.
- Padrão visual RED CORE mantido (tokens e componentes shadcn já existentes).

**Infraestrutura:**

- Migrações: `0000_init_auth` (schema de autenticação) e `0001_login_throttle` (limite de login).
- E-mail: adaptador `smtp` (produção), `outbox` (arquivos, somente fora de produção) e `unavailable` (padrão; falha ao enviar, sem fingir envio).
- Ambiente validado na inicialização, com erro que cita só os nomes das variáveis inválidas.

---

### 2.4 Etapa 2 (papéis e vínculos)

- **Ativação de personal:** `npm run ops:ativar-personal -- <e-mail>`. Sem rota pública. Exige conta com e-mail confirmado. Idempotente.
- **Código de conexão:** 10 caracteres sem ambiguidades (XXXXX-XXXXX), válido por 24 horas, de uso único. Guarda-se só o HMAC.
- **Vínculo:** um ativo por par; no máximo dois personais ativos por aluno (verificado com a linha do aluno travada); encerramento por qualquer lado; nova conexão após encerramento gera vínculo novo.
- **Bloqueio:** impede novas conexões e mensagens. Desbloquear preserva o histórico.
- **Autorização:** `src/authorization/policies.ts` (`requireTrainer`, `assertTrainerCanAccessStudent`, `isBlockedBy`). Dados alheios respondem `NOT_FOUND`.
- **Interface:** `/personal/alunos` (código, lista, bloquear, encerrar) e `/aluno/personais` (informar código, confirmar, encerrar).
- **Dados de demonstração:** `DEMO_PASSWORD=... npm run seed:demo` cria o personal Guilherme Viana e cinco alunos fictícios (domínio example.test), com vínculos ativos. Idempotente. A senha não é gravada.
- **Decisões a confirmar:** ADR-0015, seção 3.
- **Verificação:** 31 testes de integração de vínculos (115 de integração no total), 5 unitários de regras (89 + 5 = 94 unitários), fluxo HTTP de 20 verificações, lint, typecheck e build.

### 2.5 Etapa 3 (biblioteca de exercícios)

- **Central:** 17 exercícios demonstrativos (`isDemo`) carregados por `npm run ops:biblioteca-central`. Idempotente pelo nome. Sem rota pública: não há alteração de central pela API.
- **Particular:** o personal cria, altera e arquiva. Arquivar substitui excluir (REQUISITOS §9.2). Exercício arquivado não aceita alteração.
- **Autorização:** o dono concede a outro personal habilitado pelo usuário dele. Quem recebe usa, mas não edita. Revogar não afeta o dono.
- **Mídia:** somente URL `https`. Upload depende da decisão de armazenamento (seção 6.2, item 6).
- **Interface:** `/personal/biblioteca` (filtros por grupo, origem e busca; criação e arquivamento).
- **Decisões:** ADR-0016.
- **Verificação:** 8 testes de integração da biblioteca (123 de integração no total), 94 unitários, lint e typecheck.

### 2.6 Etapa 4 (treinos e atribuições)

- **Modelo:** treino com exercícios em ordem, editável só pelo autor. Editar substitui os exercícios do modelo.
- **Atribuição por cópia:** cada atribuição copia o modelo naquele momento (decisão do responsável, ADR-0017). Editar o modelo não altera atribuições existentes. O mesmo treino pode ser atribuído várias vezes ao mesmo aluno.
- **Duplicação:** `<nome> clone N`, sem reutilizar números (REQUISITOS §9.1).
- **Programação:** período fixo, ou início flexível com janela de 7 dias. Fuso adotado para datas: America/Sao_Paulo.
- **Trava:** modelo não pode ser editado nem arquivado enquanto houver atribuição em andamento (estado gravado na Etapa 5).
- **Interface:** `/personal/treinos` (lista, duplicar, arquivar), `/personal/treinos/novo` e `/personal/treinos/[id]` (editor, atribuição). `/aluno/treinos` (treinos recebidos).
- **Decisões e desvio de §9.2:** ADR-0017.
- **Verificação:** 15 testes de integração de treinos (138 de integração no total), 94 unitários, lint, typecheck.

### 2.7 Etapa 5 (programação e execução)

- **Programação:** período fixo (data programada = último dia do período) e início flexível (aluno escolhe um dia na janela de 7 dias, uma vez).
- **Não realizado:** atribuição não iniciada cuja data passou vira `not_done` na leitura. Só o personal reabre.
- **Execução:** início, pausa e retomada, cargas gerais ou por série, finalização. O cronômetro é do servidor e desconta as pausas.
- **Visibilidade:** o personal vê a execução depois da finalização. O aluno vê a execução em andamento.
- **Regra de datas provisória:** ADR-0018, seção 2.2. Aguarda confirmação do responsável (6.2 #7).
- **Interface:** `/aluno/treinos/[id]` (execução) e reabertura em `/personal/treinos/[id]`.
- **Verificação:** 9 testes unitários de programação e cronômetro, 12 testes de integração de execução (150 de integração no total), 103 unitários no total, lint, typecheck.

### 2.8 Etapa 6 (grupos, aulas e comunicados)

- **Grupos:** criados pelo personal. Membros precisam de vínculo ativo e não podem estar bloqueados. Encerrar o vínculo tira o aluno dos grupos desse personal.
- **Atribuição a grupo:** uma atribuição individual por membro elegível, em um lote. Membros bloqueados são pulados e informados.
- **Aula compartilhada:** vários alunos recebem o mesmo treino, com exercícios próprios por aluno. Tudo ou nada.
- **Comunicados:** o personal publica; membros leem. A preferência de notificação não oculta o comunicado. **Canal de notificação não implementado** (sem provedor configurado).
- **Interface:** `/personal/grupos` e `/personal/grupos/[id]` (membros, comunicados, atribuição); `/aluno/grupos` (grupos, comunicados, preferência, saída). Aula compartilhada no editor de treinos.
- **Decisões:** ADR-0019.
- **Verificação:** 11 testes de integração de grupos (172 de integração no total), lint, typecheck.

### 2.9 Etapa 7 (metas e evolução)

- **Metas pessoais:** criadas e alteradas pelo aluno. Compartilhamento por meta, visível a todos os personais com vínculo ativo (ADR-0020).
- **Metas do personal:** criadas para aluno com vínculo ativo. O aluno sempre as vê; o responsável define quem atualiza o progresso. Encerrar o vínculo tira o acesso do personal e preserva a meta com o aluno.
- **Evolução:** medidas de peso, altura, peitoral, cintura, quadril, braço e coxa. O personal lê com vínculo ativo; encerrar o vínculo não apaga registros.
- **Interface:** `/aluno/evolucao` (medidas, gráficos e metas) e `/personal/alunos/[id]` (perfil do aluno com evolução e metas). A lista de alunos ganhou o link "Abrir perfil".
- **Migration 0008:** aditiva (tabelas `goals` e `measurements`).
- **Decisões:** ADR-0020. Pendências: compartilhamento por personal específico; exclusão de metas.
- **Verificação:** 11 testes de integração de metas e evolução (172 de integração no total naquela etapa).

### 2.10 Etapa 8 (chat e observações)

- **Chat:** somente texto, com histórico. Encerrar o vínculo preserva o histórico do aluno, mas impede novas mensagens e tira o acesso do personal. Bloqueio impede envio nos dois sentidos (ADR-0021).
- **Entrega:** atualização periódica a cada 10 s enquanto a conversa está aberta.
- **Observações e avisos:** só o autor edita ou arquiva. Visibilidade `private` (só o personal) ou `student` (o aluno também lê, inclusive após o encerramento).
- **Interface:** `/aluno/mensagens` (conversas e avisos do personal) e `/personal/mensagens` (conversas com alunos ativos). Observações no perfil do aluno.
- **Migration 0009:** aditiva (tabelas `messages` e `notes`).
- **Decisões:** ADR-0021. Pendências: tempo real, paginação, confirmação do bloqueio para envio do personal.
- **Verificação:** 8 testes de integração de chat e observações.

### 2.11 Etapa 9 (avaliações de personais)

- **Quem avalia:** aluno que teve vínculo com o personal, ativo ou encerrado (regra do responsável, ADR-0022). Uma avaliação por par; editar, não duplicar.
- **Remoção** pelo aluno é lógica e mantém o par ocupado. Só o personal avaliado responde.
- **Exibição:** perfil público em `/personais/[id]` com média, quantidade e iniciais do aluno. Moderação e denúncia continuam pendentes.
- **Migration 0010:** aditiva (tabela `reviews`).
- **Decisões:** ADR-0022.
- **Verificação:** 7 testes de integração de avaliações.

### 2.12 Etapa 10 (relatórios e exportação)

- **PDF do aluno** (`/api/v1/me/report`, `/api/v1/trainer/students/[id]/report`) com identificação, frequência, treinos, medidas, metas e observações, conforme as permissões de quem exporta.
- **CSV**: treinos, medidas, metas e frequência do aluno; lista de alunos ativos; avaliações recebidas. Separador `;`, BOM e proteção contra injeção de fórmula.
- **Interface:** links de exportação na área do aluno (`/aluno/evolucao`), no perfil do aluno (`/personal/alunos/[id]`) e na lista de alunos (`/personal/alunos`).
- **Dependência nova:** `pdf-lib` 1.17.1 (MIT), fixada em versão exata. Ver ADR-0023.
- **Modelos provisórios:** conteúdo e layout dependem de confirmação do responsável.
- **Decisões:** ADR-0023.
- **Verificação:** 4 testes unitários de CSV e 7 de integração de exportação.

### 2.13 Etapa 11 (segurança, auditoria e fechamento)

- **Auditoria:** tabela `audit_events` com vínculos, bloqueios, exportações, avaliações, anotações e exclusão de conta. Sem dados pessoais (ADR-0024).
- **Cabeçalhos HTTP:** nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, COOP. CSP estrita pendente (exige nonce).
- **Navegação:** barra entre áreas do personal e do aluno, com item ativo indicado por `aria-current`.
- **Início:** painel do personal e início do aluno com dados reais dos serviços existentes.
- **Segurança:** 6 testes de isolamento e visitante sem sessão. Dependências de produção sem vulnerabilidades conhecidas (`npm audit --omit=dev`).
- **Migration 0011:** aditiva (tabela `audit_events`).
- **Decisões:** ADR-0024.
- **Pendências:** CSP com nonce; retenção por categoria e exclusão física; política de backup; tela da trilha; limpeza de exclusões vencidas.
- **Verificação final (2026-12-22):** unitários 107 de 107; integração 200 de 200; E2E Playwright 40 de 40 (desktop e mobile); `npm run build` concluído sem erros; typecheck e ESLint limpos; `npm audit --omit=dev` sem vulnerabilidades.
- **Correção na verificação:** visitante que abre área do aluno ou do personal é levado ao login (hook `useSessionGuard`), não fica em tela de erro.

### 2.14 Rodada visual (Base44): shell, telas e Modo aluno

- Shell do personal com busca global (alunos, treinos e exercícios; atalho "/" ou Ctrl+K) e atalho "Modo aluno".
- Modo aluno (decisão do responsável): prévia somente leitura da área do aluno na moldura do celular, com aviso visível e saída. Usa rotas de leitura do personal (`/assignments?studentId=`, medidas e metas do aluno). Não executa treinos, não altera cargas, não muda sessão, papel nem permissões.
- Execução do treino (aluno): cronômetro com pausa e retomada, cargas por série, série concluída persistida (migração 0012, coluna `completed`), navegação entre exercícios e finalização com resumo.
- Início do aluno: saudação pelo horário de Brasília, treino atual, resumo de evolução e metas com dados reais.
- Painel do personal, alunos, treinos, biblioteca, editor (resumo lateral), evolução, grupos e configurações reorganizados em cartões, listas e seções. Telas de autenticação em cartão centralizado.
- Limitações conhecidas: aulas não têm horário no modelo, então a coluna de programação da captura 05 não foi implementada; o cabeçalho de busca e o layout de comparação visual foram verificados por capturas, não por revisão pixel a pixel.

## 3. Estrutura de módulos

Os 16 domínios pedidos, mais `reports` e `audit` previstos em `ARQUITETURA.md` §6. Nomes de pasta em inglês (D-010).

| Pasta | Domínio | Etapa prevista | Estado |
|---|---|---|---|
| `auth` | Autenticação | 1 | Implementado |
| `users` | Usuários e perfis | 1 | Implementado |
| `relationships` | Vínculos | 2 | Marcador |
| `trainers` | Personais | 2 | Marcador |
| `students` | Alunos | 2 | Marcador |
| `exercises` | Exercícios | 3 | Marcador |
| `libraries` | Bibliotecas | 3 | Marcador |
| `workouts` | Treinos | 4 | Marcador |
| `scheduling` | Programação | 5 | Marcador |
| `execution` | Execução | 5 | Marcador |
| `groups` | Grupos | 6 | Marcador |
| `classes` | Aulas | 6 | Marcador |
| `goals` | Metas | 7 | Marcador |
| `evolution` | Evolução | 7 | Marcador |
| `messaging` | Comunicação | 8 | Marcador |
| `reviews` | Avaliações | 9 | Marcador |
| `reports` | Relatórios | 10 | Marcador |
| `audit` | Auditoria | 11 | Marcador |

---

## 4. Verificações

### 4.1 Etapa 1 (executadas em 2026-12-21)

Máquina de desenvolvimento: Windows 11, Node 24, PostgreSQL 17.6 embarcado (`embedded-postgres`) para os testes de integração e E2E.

| Verificação | Comando | Resultado |
|---|---|---|
| Formatação | `npm run format:check` | OK |
| Lint | `npm run lint` | OK, sem avisos |
| Tipos | `npm run typecheck` | OK |
| Testes unitários | `npm test` | 12 arquivos, 89 testes, todos passando |
| Testes de integração (PostgreSQL real) | `npm run test:integration` | 6 arquivos, 84 testes, todos passando (inclui `demo-mailbox.test.ts`) |
| Build de produção | `npm run build` | OK, 23 rotas (páginas e API), incluindo `/api/v1/demo/mailbox` |
| Ponta a ponta | `npm run test:e2e` | 32 testes (16 por projeto: desktop e Pixel 7), todos passando |

**Divergência 73 × 79 (resolvida).** Um relatório anterior citava 79 testes de integração. A contagem executada naquela data era 73 (21 de conta, 28 de fluxos de autenticação, 13 de rotas e 11 de schema). O número 79 vinha de uma contagem feita antes de `tests/integration/account.test.ts` ser alterado por outra sessão. Hoje são 80: os 73 atuais mais 7 do limite de login (`tests/integration/login-throttle.test.ts`).

**Cobertura:** calculada por `npm run test:coverage` (somente unitários, que é a configuração atual). Não há limite mínimo configurado ainda (seção 6.6).

**Não executado:** comparação visual com a Base44 (sem capturas de tela, seção 6.4). Verificação de Docker: `docker/docker-compose.dev.yml` foi atualizado mas não foi executado nesta máquina; o CI usa serviço PostgreSQL próprio.

### 4.2 Etapa 0 (referência)

Executadas em 2026-12-19: formatação, lint, tipos, 26 testes unitários, 4 testes E2E e build, todos OK.

---

## 5. Arquivos principais

- **Schema e migrações:** `src/db/schema/index.ts`; `src/db/migrations/0000_init_auth.sql` e `0001_login_throttle.sql`.
- **Regras de autenticação:** `src/modules/auth/` (`service.ts`, `session.ts`, `verification.ts`, `login-throttle.ts`, `rules.ts`, `cookies.ts`).
- **Regras da conta:** `src/modules/users/` (`service.ts`, `repository.ts`).
- **Contratos compartilhados:** `src/shared/contracts/account.ts` (entrada) e `views.ts` (respostas).
- **Segurança:** `src/shared/security/` (chaves derivadas, CPF, códigos, senhas com Argon2id).
- **API:** `src/app/api/v1/` (rotas de auth, users, sessions e health).
- **Interface:** `src/app/` (páginas), `src/ui/patterns/auth/`, `src/ui/patterns/account/`, `src/shared/http/api-client.ts`.
- **Testes:** `tests/unit/`, `tests/integration/`, `tests/e2e/` (`support/run-app.mjs` sobe o ambiente E2E).
- **Ambiente:** `.env.example`, `docker/docker-compose.dev.yml`, `.github/workflows/ci.yml`.
- **Decisões:** `docs/adr/0008`, `0010`, `0011`, `0012` e `0013`.

**Não modificados:** `AGENTS-gVIANAym.md`, `gVIANAym-requisitos-para-Claude-Code.md`, `RELATORIO-diagnostico-gVIANAym.md`, `ARQUITETURA-proposta-gVIANAym.md`. Os documentos de planejamento estão em `.prettierignore`.

**Apagados:** nenhum dado. Nenhuma exclusão física de conta foi implementada.

---

## 6. Pendências

### 6.1 Bloqueiam a publicação

1. **Hospedagem:** A1 (contêiner gerenciado), A2 (VM com Docker Compose) ou A3 (Vercel). Recomendação: A1. Necessária antes de publicar; a Etapa 1 não publica nada.
2. **Provedor de e-mail e domínio: não necessário para a demonstração.** O projeto usa a caixa simulada (ADR-0014). O envio por SMTP continua implementado para uso futuro, configurável por `SMTP_URL` e `MAIL_FROM`.
3. **Ícones e manifesto do PWA.** O PWA foi decidido (D-017, ADR-0009); falta o manifesto e os ícones do produto.
4. **Idioma:** resolvido em 2026-12-21. Interface, mensagens, botões e formulários em português brasileiro; identificadores de código em inglês (ADR-0004, D-016).

### 6.2 Bloqueiam etapas posteriores

5. Procedimento de ativação de personal (Etapa 2).
6. Procedimento da biblioteca central e limites de mídia (Etapa 3).
7. Fuso horário, horário da transição e tratamento de treinos que atravessam meia-noite (Etapa 5).
8. Forma de entrega das mensagens e acesso ao chat após encerramento (Etapa 8).
9. Exigência de vínculo prévio e moderação das avaliações (Etapa 9).
10. Modelos de relatório PDF e CSV (Etapa 10).
11. Retenção legal (LGPD) e política de backup (Etapa 11). **Bloqueia a exclusão física de contas**, que não será implementada antes disso.
12. Política de bloqueio iniciado pelo aluno.

### 6.3 Segurança e escopo da Etapa 1 (conhecidos)

13. **Confirmação de e-mail simulada (ADR-0014).** A posse do endereço não é verificada de fato. Não usar com e-mails reais de terceiros. Trocar para envio real exige apenas `MAIL_TRANSPORT=smtp`.

14. **Limite de tentativas de login por identificador: implementado (ADR-0013).** Trade-off: quem conhece o e-mail de uma conta consegue bloqueá-la por 15 minutos. Decisão de produto pendente: aceitar esse trade-off ou trocar por limite por IP.
15. **Limite de tentativas por IP: não implementado.** Depende de definir em quais cabeçalhos de proxy a aplicação confia em produção. Em produção, o limite por IP é recomendado.
16. **Exclusão física de contas: não implementada.** O pedido apenas desativa a conta e abre o prazo de recuperação de 7 dias (AGENTS §6). Nenhum dado é apagado. A execução depende da política de retenção (item 11).
17. **Enumeração de contas no cadastro e na confirmação:** o cadastro informa que e-mail, usuário ou CPF já existe. Risco aceito provisoriamente (ADR-0012); decisão de produto pendente.
18. **Rotação de `APP_SECRET`:** invalida códigos pendentes e exige recifrar os CPFs. Sem procedimento próprio ainda; documentado em `.env.example`.
19. **Política de senha provisória:** 8 a 128 caracteres, sem regra de composição (ADR-0012). Confirmar.
20. **Sessão provisória:** 14 dias, configurável por `SESSION_TTL_DAYS` (ADR-0012). Confirmar.
21. **Acessibilidade:** preferências de texto maior, redução de animação e alto contraste são gravadas, mas ainda não alteram a aparência. Dependem do design da Base44 (item 25).

### 6.4 Afetam permissões ou escopo

21. Um personal pode atribuir treino criado por outro personal? Não definido nos requisitos.
22. Calendário e histórico de treinos do aluno: requisito §20 lista, `AGENTS` §5 não lista. Confirmar se entram na primeira versão.
23. **Ordem de implementação:** `AGENTS` §11 e requisito §22 divergem (posição da revisão visual e de relatórios). Este registro segue o `AGENTS`. Confirmar.
24. **Módulos extras:** `reports` e `audit` foram incluídos além dos 16 pedidos (D-014). Confirmar.

### 6.5 Visuais

25. Tons de cinza, tipografia e escala tipográfica: extrair da Base44. Hoje são provisórios (D-015).
26. **Capturas de tela da Base44:** recebidas (10 imagens) e organizadas em `docs/referencias/base44/` (inventário em `INVENTARIO.md`). Resolvido.
27. **Ícone, favicon e logotipo oficial:** pendentes. Usa-se uma marca provisória (`src/ui/patterns/brand/logo.tsx`) até o logotipo em SVG ser fornecido. Não bloqueia o desenvolvimento.
28. **Mídia dos exercícios** (fotos ou vídeos de execução) e **fotos de perfil:** pendentes. Enquanto isso, perfis usam iniciais e exercícios usam uma representação provisória sem mídia.

### 6.6 Técnicas

29. **Limite de cobertura** não definido.
30. **Proteção da branch `main`** e revisão obrigatória de pull request: não configuradas (dependem de decisão do responsável no GitHub).
31. **Conversão de final de linha (LF/CRLF)** aparece nos commits no Windows; pode ser padronizada com `.gitattributes`.
32. **Dockerfile** não criado, porque depende da hospedagem (item 1).
33. **Testes de integração com `TEST_DATABASE_URL`:** o banco precisa terminar em `_test` (os testes truncam tabelas; o `global-setup` recusa outro nome).
34. **`npm test` falhou com "Cannot read properties of undefined (reading 'config')"** em 2026-12-21, em todos os suites, mesmo com o código correto. Chamando `node node_modules/vitest/vitest.mjs run` (e o mesmo para a integração) a suíte passa (89/89 e 84/84). Causa do atalho `npx`/`.bin` não identificada; investigar antes de depender do script.

### 6.9 Decisões da Etapa 2 (ADR-0015, seção 3)

- Bloquear não encerra o vínculo ativo. O bloqueio impede novas conexões e mensagens.
- Pode-se bloquear qualquer aluno existente, mesmo sem vínculo.
- Gerar código não tem limite de quantidade, e cada código vale 24 horas.
- A identificação mostrada na conexão é o nome completo e o usuário.

### 6.8 Decisões de produto de 2026-12-21 (revisão com o responsável)

- **Login social** (Google, Microsoft, Facebook, Apple): fora desta versão. Entrada apenas por e-mail ou usuário e senha, como nos requisitos.
- **MFA adicional:** fora desta versão. Mantém o cadastro com confirmação por código de e-mail e a recuperação de senha com fluxo próprio.
- **Idioma:** português brasileiro em todas as telas e mensagens.
- **Personal de demonstração:** Guilherme Viana (substitui "Rafael Viana"). Os demais usuários de exemplo terão nomes fictícios. **Ainda não há seed no projeto:** o personal de demonstração será criado com a Etapa 2, quando houver papéis e vínculos.
- **Escopo:** aulas, evolução, exercícios e os demais módulos fazem parte do produto completo. A autenticação concluída não encerra o produto.
- **Ordem de implementação:** seção 8.

### 6.7 Resolvidas nesta etapa

- **Schema de autenticação:** tipos corrigidos (`attempts` inteiro, chave composta em `user_roles`), CHECKs e índices (ADR-0011).
- **Divergência entre ADR-0007, `AGENTS.md` e `AGENTS-gVIANAym.md`:** resolvida por ADR-0010. `AGENTS.md` é o arquivo-ponte versionado do Next.js; `AGENTS-gVIANAym.md` continua sendo a fonte das regras do produto. ADR-0007 está substituída.
- **Procedimento de verificação de e-mail:** definido em ADR-0008 (código de 6 dígitos, 10 min, reenvio em 60 s, 5 tentativas), marcado como provisório.
- **Rate limiting no login:** implementado (ADR-0013), com as pendências 13 e 14.
- **Testes de integração com PostgreSQL:** executados e no CI (`.github/workflows/ci.yml`).
- **Divergência de 73 × 79 testes de integração:** explicada na seção 4.1.
- **Cadastro com 500 sem configuração:** causa identificada e corrigida (seção 2.3). Ainda assim, o ambiente precisa de `DATABASE_URL`, `APP_SECRET` e `npm run db:migrate` para o cadastro funcionar.

---

## 7. Como continuar em outro chat

1. Ler `AGENTS-gVIANAym.md`, `ARQUITETURA.md`, `docs/adr/` e este arquivo.
2. Confirmar os itens 13 a 20 (segurança e política provisória) antes de publicar. O idioma (item 4) já foi confirmado.
3. Rodar `npm ci`, `npm test`, `npm run test:integration` e `npm run test:e2e` para confirmar que o ambiente está saudável. O E2E sobe PostgreSQL embarcado sozinho; não precisa de Docker. Se `npm test` falhar com "reading 'config'", usar `node node_modules/vitest/vitest.mjs run` (item 34).
4. Começar a Etapa 2 (`relationships`, `trainers`, `students`) com testes de permissão antes da interface. Incluir nesta etapa o seed de demonstração do personal Guilherme Viana, com alunos fictícios identificados como demo.

---

## 8. Ordem de implementação

Em ordem, cada etapa só começa após a anterior estar concluída (`AGENTS` §11):

0. **Fundação técnica:** concluída.
1. **Autenticação e perfis:** implementada e verificada (seção 4.1).
2. **Papéis e vínculos:** concluída em 2026-12-22 (seção 2.4).
3. **Bibliotecas:** central, particular, autorização entre personais, mídia.
4. **Treinos:** CRUD, duplicação `clone N`, versões imutáveis, atribuição.
5. **Programação e execução:** dois modos, transição automática, cronômetro no servidor, cargas por série, finalização.
6. **Grupos e aulas:** grupos, aulas com exercícios individuais, comunicados.
7. **Metas e evolução:** metas, medidas, gráficos com dados reais.
8. **Chat e comunicados:** chat somente texto, observações com visibilidade.
9. **Avaliações.**
10. **Relatórios PDF e CSV.**
11. **Segurança, auditoria e testes finais.**
12. **Revisão visual e responsividade** (contínua desde a Etapa 1; a comparação com a Base44 depende do item 26).

Documentação: atualizar `PROGRESSO.md` e `ARQUITETURA.md` a cada etapa concluída.

---

## 9. Histórico de sessões

| Data | Sessão | Resultado |
|---|---|---|
| 2026-12-19 | Diagnóstico inicial | Repositório não encontrado na época. Relatório `RELATORIO-diagnostico-gVIANAym.md` criado. |
| 2026-12-19 | Proposta de arquitetura | Proposta completa em `ARQUITETURA-proposta-gVIANAym.md`. |
| 2026-12-19 | Registro de progresso | `ARQUITETURA.md` e `PROGRESSO.md` criados. |
| 2026-12-19 | Início oficial (Etapa 0) | Stack e arquitetura aprovadas. Fundação técnica construída e verificada, ADRs e publicação no GitHub. |
| 2026-12-21 | Web app com PWA complementar | Produto definido como aplicação web (D-017, ADR-0009). |
| 2026-12-21 | Revisão do schema e divergências | Schema corrigido (ADR-0011); ADR-0010 resolve a divergência entre ADR-0007, `AGENTS.md` e `AGENTS-gVIANAym.md`. |
| 2026-12-21 | Correção do cadastro com 500 | Causa: configuração ausente (`DATABASE_URL`, `APP_SECRET`) virava 500 sem registro. Corrigido com 503 e diagnóstico seguro. Confirmação de e-mail simulada no site (ADR-0014). Formulários com POST e envio só após hidratação. |
| 2026-12-21 | Etapa 1 (autenticação e perfis) | Backend, interface, testes unitários, de integração e E2E. Limite de tentativas de login (ADR-0013). CI com PostgreSQL. Ver seção 4.1. |
| 2026-12-21 | Ambiente local no Windows | PostgreSQL 17.6 local (binários do `embedded-postgres`, porta 5432), banco `gvianaym` e `gvianaym_test`, `.env.local`, migrations aplicadas. Lint, typecheck, unitários, integração, E2E e build verificados. Ver seção 6.8 e item 34. |
| 2026-12-21 | Referências Base44 e decisões de produto | 10 capturas organizadas em `docs/referencias/base44/` com inventário. Decisões da seção 6.8. Marca provisória e moldura visual das telas de autenticação (RED CORE). |
| 2026-12-22 | Rodada visual (Base44) | Execução do treino, início do aluno, painel e listas do personal, Modo aluno (somente leitura), busca global, editor com resumo, configurações e autenticação. Ver seção 2.14. |
| 2026-12-22 | Etapa 11 (segurança, auditoria e fechamento) | Trilha de auditoria sem dados pessoais, cabeçalhos de segurança, navegação entre áreas, início com dados reais. ADR-0024. |
| 2026-12-22 | Etapa 10 (relatórios e exportação) | PDF e CSV com permissões de leitura; CSV compatível com Excel pt-BR; modelos provisórios. ADR-0023. |
| 2026-12-22 | Etapa 9 (avaliações de personais) | Avaliação com vínculo prévio (ativo ou encerrado), uma por par, resposta do personal, perfil público com iniciais. ADR-0022. |
| 2026-12-22 | Etapa 8 (chat e observações) | Chat de texto com histórico; encerramento impede envio e tira acesso do personal; observações com visibilidade por anotação. ADR-0021. |
| 2026-12-22 | Etapa 7 (metas e evolução) | Metas pessoais compartilháveis, metas do personal com responsável, medidas e gráficos, leitura pelo personal só com vínculo ativo. ADR-0020. |
| 2026-12-21 | Etapa 6 (grupos, aulas e comunicados) | Grupos com vínculo e bloqueio, atribuição a grupo em lote, aula com exercícios por aluno (tudo ou nada), comunicados com preferência. ADR-0019. Canal de notificação pendente. |
| 2026-12-21 | Etapa 5 (programação e execução) | Início flexível, não realizado automático, cronômetro no servidor, cargas por série, reabertura pelo personal. ADR-0018 (regra de datas provisória). 150 integração, 103 unitários. |
| 2026-12-21 | Etapa 4 (treinos e atribuições) | Modelo editável com trava por execução, atribuição por cópia (decisão do responsável), duplicação com numeração, programação com janela flexível. ADR-0017. 138 integração, 94 unitários. |
| 2026-12-21 | Etapa 3 (biblioteca de exercícios) | Biblioteca central (carga demonstrativa via ops), exercícios particulares, autorização, arquivamento, API e interface mínima. ADR-0016. 123 integração, 94 unitários. |
| 2026-12-22 | Etapa 2 (papéis e vínculos) | Ativação de personal (ops), códigos de conexão, vínculos com limite de dois personais, bloqueio, encerramento, interface e dados de demonstração. ADR-0015. 115 integração, 94 unitários, fluxo HTTP de 20 verificações. |
