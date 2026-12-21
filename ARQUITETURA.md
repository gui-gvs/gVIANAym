# gVIANAym — Arquitetura (documento vivo)

**Última atualização:** 2026-12-19
**Documento consolidado.** Detalhes completos da proposta original estão em `ARQUITETURA-proposta-gVIANAym.md`, que é preservado como registro histórico.
**Regras permanentes:** `AGENTS-gVIANAym.md` (o arquivo ainda se chama assim; o texto dele se refere a `AGENTS.md`).
**Requisitos:** `gVIANAym-requisitos-para-Claude-Code.md`.
**Estado do projeto:** ver `PROGRESSO.md`.

---

## 0. Legenda de estado

- **[DECIDIDO]** — aprovado explicitamente pelo responsável.
- **[RECOMENDADO]** — proposto, ainda **não aprovado**. Não deve ser implementado sem aprovação.
- **[PENDENTE]** — depende de decisão do responsável. Não inventar resposta.
- **[PLANEJADO]** — estrutura prevista. **Nada disto existe no disco ainda.**

Até o fechamento da versão de 2026-12-19 (antes do início oficial), nenhuma decisão técnica tinha sido aprovada formalmente. **Atualização:** a instrução de início oficial aprovou a arquitetura e a stack (D-013). Os itens de stack da §2 que não tinham marcação [PENDENTE] passam a [DECIDIDO]. A hospedagem, o provedor de e-mail, o provedor de mídia e o PWA continuam [PENDENTE].

---

## 1. Contexto e premissas

- Projeto **novo, do zero**. A pasta raiz é a raiz do repositório, que já está versionado com Git e vinculado a `origin` (ver `PROGRESSO.md`). Não há stack a preservar.
- Aplicação real: banco persistente, autenticação, autorização no servidor, funcionalidades de ponta a ponta. Não é protótipo visual.
- **Aplicação web** (D-017): acesso pelo navegador, interface responsiva, backend e banco centralizados. Não há aplicativo nativo Android ou iOS. PWA é recurso complementar para instalar na tela inicial.
- Duas experiências: **personal** (desktop/notebook, prioritário) e **aluno** (celular, prioritário, responsivo também em telas maiores).
- Sem painel administrativo na primeira versão. Operações internas (ativar personal, alimentar biblioteca central) por procedimento controlado — [PENDENTE].
- Sem planos, preços, cobrança nem limites comerciais — [PENDENTE]. Não há integração de pagamento neste escopo.
- Base44 é **referência visual e de experiência**, não especificação funcional.

---

## 2. Stack

| Camada | Escolha | Estado |
|---|---|---|
| Linguagem | TypeScript (modo estrito), em todo o projeto | [RECOMENDADO] |
| Frontend | Next.js (React, App Router) | [RECOMENDADO] |
| Estilo e componentes | Tailwind CSS + shadcn/ui (código no repositório, sobre Radix UI) | [RECOMENDADO] |
| Ícones | lucide-react | [RECOMENDADO] |
| Estado do servidor | TanStack Query | [RECOMENDADO] |
| Formulários e validação | React Hook Form + Zod (schemas compartilhados cliente/servidor) | [RECOMENDADO] |
| Gráficos | Recharts, com tokens RED CORE | [RECOMENDADO] |
| Backend | Route Handlers do Next.js (API JSON) + camada de serviços | [RECOMENDADO] |
| Banco | PostgreSQL (versão estável atual) | [RECOMENDADO] |
| ORM e migrações | Drizzle ORM, migrações SQL versionadas | [RECOMENDADO] |
| Autenticação | Própria: argon2id, sessões no banco, cookie httpOnly | [RECOMENDADO] |
| Tarefas agendadas e filas | pg-boss (sobre o PostgreSQL) | [RECOMENDADO] |
| Mídia | Armazenamento de objetos compatível com S3, URLs assinadas | [RECOMENDADO] — provedor [PENDENTE] |
| E-mail transacional | Provedor dedicado — provedor e domínio [PENDENTE] | [RECOMENDADO] |
| PDF | HTML para PDF com Playwright | [RECOMENDADO] |
| CSV | Geração própria, com escape de campos | [RECOMENDADO] |
| Testes | Vitest (unidade e integração), Playwright (ponta a ponta), PostgreSQL de teste em Docker | [RECOMENDADO] |
| Qualidade | ESLint, Prettier, verificação de tipos no CI | [RECOMENDADO] |
| CI/CD | GitHub Actions | [RECOMENDADO] |
| Contêiner | Docker (imagem única da aplicação) | [RECOMENDADO] |
| Hospedagem | Opção A1 (contêiner gerenciado + PostgreSQL gerenciado), A2 (VM com Docker Compose) ou A3 (Vercel + PostgreSQL gerenciado) | [PENDENTE] — recomendação: A1 |
| Aplicativo instalável (PWA) para o aluno | Recurso complementar de instalação na tela inicial; sem app nativo (D-017, ADR-0009) | [DECIDIDO] — ícones e manifesto pendentes |

**Estado após a Etapa 0:** os itens de Linguagem, Frontend, Estilo, Ícones, Estado do servidor, Formulários, Gráficos, Backend, Banco, ORM, Testes, Qualidade e CI/CD estão [DECIDIDOS] e instalados ou configurados (ver `docs/adr/0001-stack-aprovada.md`). Autenticação própria, pg-boss, mídia, e-mail, PDF e Docker de produção continuam **não instalados** e serão introduzidos nas etapas que os usam. A versão exata de cada pacote está em `package.json`.

**Alternativas consideradas e não escolhidas:**
- React (Vite) + NestJS + PostgreSQL (opção B): mais separação, mais infraestrutura. Reconsiderar se houver equipe de backend ou app nativo.
- Serviço gerenciado de autenticação (Supabase Auth, Clerk): menos código, dependência de fornecedor e avaliação de LGPD necessária.
- App nativo para o aluno (React Native/Expo): descartado. O produto é aplicação web (D-017).

---

## 3. Decisões técnicas (registro)

Formato: data, decisão, estado, origem. Decisões nunca são apagadas; se mudarem, entra uma nova linha que substitui a anterior.

| ID | Data | Decisão | Estado | Origem |
|---|---|---|---|---|
| D-001 | 2026-12-19 | Projeto é novo, construído do zero; sem stack legada a preservar | [DECIDIDO] | Informado pelo responsável |
| D-002 | 2026-12-19 | Aplicação real com banco, auth e permissões no servidor; não é protótipo visual | [DECIDIDO] | Informado pelo responsável |
| D-003 | 2026-12-19 | Stack recomendada: Next.js + TypeScript + PostgreSQL + Drizzle + auth própria | [RECOMENDADO] | `ARQUITETURA-proposta-gVIANAym.md` §2 |
| D-004 | 2026-12-19 | Permissões centralizadas em `src/authorization/`; nenhuma regra só na interface | [RECOMENDADO] | `AGENTS` §6 e §12.7 |
| D-005 | 2026-12-19 | Versões de treino imutáveis; execução guarda snapshot | [RECOMENDADO] | Requisito §9.2; `AGENTS` §6 |
| D-006 | 2026-12-19 | Tempo do cronômetro calculado no servidor a partir de eventos | [RECOMENDADO] | Requisito §11 |
| D-007 | 2026-12-19 | Tempo armazenado em UTC; fuso de exibição pendente | [RECOMENDADO] — fuso [PENDENTE] | Requisito §10.1 |
| D-008 | 2026-12-19 | Códigos de conexão e de verificação armazenados como hash | [RECOMENDADO] | `AGENTS` §7 (segurança) |
| D-009 | 2026-12-19 | Exclusão de conta por estado com janela de 7 dias; sem remoção física até retenção legal definida | [RECOMENDADO] — retenção [PENDENTE] | Requisito §5 |
| D-010 | 2026-12-19 | Idioma: identificadores em inglês, interface em português | [RECOMENDADO] | — |
| D-011 | 2026-12-19 | Tema escuro como padrão; sem tema claro na primeira versão | [RECOMENDADO] | `AGENTS` §3 |
| D-012 | 2026-12-19 | Ordem de implementação: seguir `AGENTS` §11 | [RECOMENDADO] — conflito com requisito §22 [PENDENTE] | `AGENTS` §11; requisito §22 |
| D-013 | 2026-12-19 | Início oficial do desenvolvimento autorizado. Arquitetura e stack aprovadas (D-003 passa a [DECIDIDO]). Git autorizado: repositório local com remote `origin` em `gui-gvs/gVIANAym`. Publicação no GitHub autorizada após verificação. Sem publicação da aplicação, sem serviços pagos e sem autenticação completa nesta etapa | [DECIDIDO] | Instrução do responsável (início oficial) |
| D-014 | 2026-12-19 | Módulos de domínio: 16 domínios pedidos pelo responsável (Autenticação, Usuários e perfis, Vínculos, Alunos, Personais, Exercícios, Bibliotecas, Treinos, Programação, Execução, Grupos, Aulas, Metas, Evolução, Comunicação, Avaliações), mais `reports` e `audit` previstos na §6. Nomes de pasta em inglês (D-010) | [DECIDIDO] — nomes [RECOMENDADO] | Instrução do responsável; §6 |
| D-015 | 2026-12-19 | Tons de cartão, borda, secundário e texto apagado são derivados de branco com transparência, provisórios até a extração da Base44. Tipografia do sistema, provisória | [RECOMENDADO] — provisório | Etapa 0; `docs/adr/0003` |
| D-016 | 2026-12-19 | Idioma aplicado provisoriamente (identificadores em inglês, interface em pt-BR) | [RECOMENDADO] — confirmar | `docs/adr/0004` |
| D-017 | 2026-12-21 | O gVIANAym é uma **aplicação web**, não um app nativo Android ou iOS. Acesso pelo navegador, interface responsiva, backend e banco centralizados. Experiência desktop priorizada para o personal e mobile para o aluno. PWA como recurso complementar de instalação na tela inicial. Sem apps nativos separados. Stack Next.js, React e TypeScript mantida | [DECIDIDO] | Definição de produto do responsável; `docs/adr/0009` |

---

## 4. Arquitetura

### 4.1 Componentes

```
Navegador desktop (painel do personal) ─┐
Navegador celular (experiência do aluno) ┴─ HTTPS / cookie httpOnly
                                         │
                    Aplicação Next.js (contêiner)
                    ├─ Interface (páginas, componentes)
                    ├─ Route Handlers (API JSON, /api/v1)
                    ├─ Serviços (regras de negócio)
                    ├─ Autorização (política central)
                    ├─ Validação (Zod)
                    └─ Worker (pg-boss)
                         │             │              │
                    PostgreSQL    Armazenamento S3   E-mail transacional
```

### 4.2 Regras de dependência

1. Interface → chama a API ou leituras dos serviços.
2. Route Handlers → validam entrada, identificam o usuário, chamam serviços. **Sem regra de negócio.**
3. Serviços → recebem o `ator` autenticado e chamam a autorização **antes** de cada operação.
4. Autorização → funções explícitas e testadas: `podeVerAluno`, `podeEditarTreino`, `podeUsarExercicio`, etc.
5. Repositórios → único ponto de acesso ao banco.

Módulos não importam repositórios uns dos outros; comunicação por serviço ou evento. `ui/` não importa de `modules/`.

### 4.3 Padrões transversais

- **Erros:** formato único (código, mensagem segura, campos inválidos). Erro interno nunca vai ao cliente.
- **Autoria:** toda entidade registra criador e data. Edições que afetam histórico criam nova versão.
- **Soft delete:** arquivamento e exclusão de conta por estado.
- **Auditoria:** eventos sensíveis (CPF, metas compartilhadas, observações, exclusão, vínculos, bloqueios). Não registra conteúdo de mensagens.
- **Configuração:** variáveis de ambiente validadas na inicialização; segredos fora do código, dos logs e do frontend.
- **Logs:** sem dados pessoais.

### 4.4 Fluxos críticos

**Vínculo.** Código aleatório, hash, expiração de 24 h. Na confirmação, mesma transação com bloqueio de linha: código não expirado e não usado, personal habilitado, sem bloqueio, aluno com menos de dois personais ativos, sem vínculo ativo duplicado. Índices únicos parciais como última barreira.

**Treino, versão e execução.** Edição cria versão imutável. Atribuição aponta para o treino e recebe a versão atual. Ao iniciar execução, o sistema copia exercícios, séries, repetições e descanso. Edição do personal é bloqueada enquanto houver execução em andamento.

**Programação.** Período fixo (personal) ou início flexível em até sete dias (aluno). Transição pendente → não realizado pelo worker, com regra de fuso e horário [PENDENTE]. Reabertura só pelo personal.

**Cronômetro.** Eventos de início, pausa e retomada gravados no servidor; tempo ativo calculado no servidor. O cliente só exibe.

**Exclusão de conta.** Solicitação registra estado e data de execução (7 dias). Cancelamento recupera a conta. Worker executa a exclusão após o prazo, com retenção legal [PENDENTE].

---

## 5. Modelo de dados (planejado)

Nenhuma tabela existe ainda. Lista derivada de `AGENTS` §7 e do requisito.

- **Identidade:** `users`, `user_roles`, `sessions`, `verification_codes`, `profiles`, `account_deletions`.
- **Vínculos:** `connection_codes`, `relationships`, `blocks`.
- **Bibliotecas:** `exercises` (escopo central ou particular), `exercise_grants`, `exercise_media`.
- **Treinos:** `workouts`, `workout_versions` (imutáveis), `workout_version_items`.
- **Programação e execução:** `assignments`, `schedule_entries`, `executions` (snapshot), `execution_pauses`, `execution_sets`.
- **Grupos e aulas:** `groups`, `group_members`, `classes`, `class_items`, `group_announcements`, `notification_preferences`.
- **Metas e evolução:** `goals`, `measurements`.
- **Comunicação:** `messages`, `notes`.
- **Avaliações:** `reviews`.
- **Operação:** `audit_events`; tabelas de fila do pg-boss.

Integridade: chaves estrangeiras em todas as relações; `CHECK` para estados e notas; índices únicos parciais para vínculo ativo e códigos não usados; transações em operações com várias tabelas.

---

## 6. Organização dos módulos (planejado)

Cada módulo de `src/modules/` terá: `service.ts`, `rules.ts`, `schemas.ts`, `repository.ts`, `policy.ts`, `tests/`.

| Módulo | Responsabilidade |
|---|---|
| `auth` | senha, sessões, códigos por e-mail |
| `users` | perfil, CPF, exclusão de conta |
| `relationships` | códigos de conexão, vínculos, bloqueios |
| `library` | biblioteca central e particular, autorizações |
| `workouts` | treinos, versões, duplicação |
| `scheduling` | programação e máquina de estados |
| `execution` | execução, cronômetro, cargas |
| `groups` | grupos, aulas, comunicados |
| `goals` | metas pessoais e do personal |
| `evolution` | medidas, peso, altura |
| `messaging` | chat e observações |
| `reviews` | avaliações e respostas |
| `reports` | PDF e CSV |
| `audit` | eventos sensíveis |

Fora de `modules/`: `authorization/` (única fonte de permissões), `db/` (schema, migrações, seeds identificados como demo), `ui/` (components, patterns, theme), `shared/` (config, errors, validation, time, logging), `workers/`.

---

## 7. Estrutura de pastas

**Estado após a Etapa 0:** a estrutura abaixo existe, com os módulos como marcadores e sem regra de negócio. Diferenças em relação ao planejado: `src/app/` tem só `layout.tsx`, `page.tsx` e a rota `api/v1/health` (os grupos `(publico)`, `(personal)` e `(aluno)` entram na Etapa 1); `src/ui/patterns/` tem só os estados de tela; `docker/` tem só o PostgreSQL de desenvolvimento (sem Dockerfile, pois a hospedagem é [PENDENTE]); `tests/integration/` ainda não tem testes.

Estrutura planejada original:

```
gvianaym/                          [PLANEJADO] raiz do repositório
├── AGENTS.md                      nome a decidir (hoje: AGENTS-gVIANAym.md) [PENDENTE]
├── README.md
├── docs/                          requisitos/, arquitetura/, adr/, operacao/
├── src/
│   ├── app/                       (publico)/, (personal)/, (aluno)/, api/
│   ├── modules/                   ver §6
│   ├── authorization/
│   ├── db/                        schema/, migrations/, seeds/
│   ├── ui/                        components/, patterns/, theme/
│   ├── shared/                    config/, errors/, validation/, time/, logging/
│   └── workers/
├── tests/                         unit/, integration/, e2e/, fixtures/
├── public/
├── docker/
├── .github/workflows/
├── .env.example                   nomes das variáveis, sem valores
└── drizzle.config.ts, package.json, tsconfig.json
```

Nota: `docs/` aqui é a pasta do repositório futuro. Os documentos atuais estão na raiz da pasta de trabalho e serão movidos apenas com autorização.

---

## 8. Identidade visual RED CORE

- Tokens em `src/ui/theme/`, usados pelo Tailwind.
- Preto `#151515` (~60%), vermelho `#D71920` (~25%), branco `#FFFFFF` (~15%). Fonte: `AGENTS` §3.
- Tons de cinza para cartões, bordas e texto secundário: **[PENDENTE]** — extrair da Base44. Não inventar. **Provisório (Etapa 0):** derivados de branco com transparência (D-015, `src/app/globals.css`).
- Tipografia e escala: **[PENDENTE]** — extrair da Base44. **Provisório (Etapa 0):** fonte do sistema.
- Tokens: `src/app/globals.css` (variáveis `--rc-*`) e `src/ui/theme/tokens.ts`, verificados por `tests/unit/theme-tokens.test.ts`.
- Ícones: lucide, tamanho e espessura padronizados.
- Gráficos: somente a paleta; vermelho como série principal.
- Cada tela comparada com a referência antes de aprovação.

**Bloqueio visual:** sem capturas da Base44. A gravação `Videos\Gravações de Tela\Gravação de Tela 2026-12-19 184228.mp4` existe, mas não foi lida (sem ferramenta de vídeo disponível na sessão).

---

## 9. Riscos arquiteturais

| Risco | Mitigação |
|---|---|
| Permissão espalhada pelo código | `authorization/` central; matriz de permissões em testes |
| Histórico alterado por edição de treino | Versões imutáveis; snapshot na execução |
| Corrida em código de conexão ou limite de personais | Transação com bloqueio de linha; índices únicos parciais |
| Cronômetro manipulável pelo cliente | Tempo calculado no servidor |
| Jobs perdidos (transição, exclusão) | Fila persistente, reexecução e idempotência |
| Dependência de fornecedor (auth, hospedagem) | Contêiner padrão; auth própria |
| Vazamento de CPF em logs ou respostas | Mascaramento centralizado; testes de saída |
| Dificuldade para migrar a app para mobile nativo | Regras nos serviços; API JSON versionada |

---

## 10. Pendências de decisão (resumo)

Lista completa e numerada na §6 de `ARQUITETURA-proposta-gVIANAym.md`. Resumo por bloqueio:

- **Resolvido na Etapa 0:** aprovação da stack (D-003, D-013) e autorização para Git (D-013).
- **Bloqueiam a publicação (não o código da Etapa 1):** hospedagem; provedor de e-mail e domínio (o envio SMTP já está pronto, falta a conta); ícones do PWA (o PWA em si está decidido, D-017). Procedimento de verificação de e-mail definido em `docs/adr/0008` (provisório). Idioma do código (D-010, aplicado provisoriamente em D-016) continua pendente de confirmação.
- **Bloqueiam a Etapa 2:** procedimento de ativação de personal.
- **Bloqueiam a Etapa 3:** procedimento da biblioteca central; limites e provedor de mídia.
- **Bloqueiam a Etapa 5:** fuso horário e horário da transição; regra para treinos que atravessam meia-noite.
- **Bloqueiam a Etapa 8:** forma de entrega das mensagens (periódica ou tempo real); acesso ao histórico do chat após encerramento.
- **Bloqueiam a Etapa 9:** exigência de vínculo prévio para avaliação; moderação.
- **Bloqueiam a Etapa 10:** modelos de relatório PDF e CSV.
- **Bloqueiam a Etapa 11:** retenção legal por categoria de dado (LGPD); política de backup.
- **Afetam permissões em qualquer etapa:** um personal pode atribuir treino criado por outro? (não definido).
- **Escopo:** calendário e histórico do aluno (requisito §20, ausente em `AGENTS` §5); ordem de implementação (`AGENTS` §11 × requisito §22).
- **Visual:** tons de cinza, tipografia, escala, capturas da Base44.

---

## 11. Correção de referência na proposta original

`ARQUITETURA-proposta-gVIANAym.md`, §8 e §10, diz "itens 9 a 17 que bloqueiam a Etapa 1". Isso está errado: os itens 9 a 17 da §6 bloqueiam etapas posteriores (ver §10 deste documento). A lista correta de bloqueios da Etapa 1 é a da seção 10 acima.
