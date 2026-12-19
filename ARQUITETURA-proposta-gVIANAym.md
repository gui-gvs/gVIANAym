# gVIANAym — Proposta de arquitetura e stack (projeto do zero)

> **Registro histórico.** Esta é a proposta original de 2026-12-19, preservada sem remoções. O documento vivo, com estado de cada decisão, é `ARQUITETURA.md`. A referência de bloqueios na §8 e §10 abaixo está corrigida em `ARQUITETURA.md` §11.

**Status:** proposta para aprovação. Nenhum código foi escrito.
**Base:** `AGENTS-gVIANAym.md` (orientação permanente) e `gVIANAym-requisitos-para-Claude-Code.md` (documento mestre de requisitos).
**Escrito para:** a pessoa responsável pelo produto, para decidir stack e pendências antes da Etapa 1.

---

## 1. Premissas

- Projeto novo. A pasta atual é a raiz do repositório. Não há stack a preservar.
- Aplicação real: banco persistente, autenticação, autorização no servidor e funcionalidades de ponta a ponta.
- Duas experiências: **personal** (desktop/notebook, painel) e **aluno** (celular, com responsividade que também funcione em telas maiores).
- Sem painel administrativo na primeira versão. Operações internas (ativar personal, alimentar biblioteca central) entram por procedimento controlado, ainda a definir.
- Nenhum plano, preço ou regra de cobrança é definido aqui (`AGENTS` §6 e requisito §3).

---

## 2. Recomendação de stack

### 2.1 Visão geral

| Camada | Recomendação | Alternativa principal |
|---|---|---|
| Linguagem | **TypeScript** (modo estrito) em todo o projeto | — |
| Frontend | **Next.js** (React, App Router) | React + Vite (SPA) com API separada |
| Estilo e componentes | **Tailwind CSS** + **shadcn/ui** (código copiado para o repositório, sobre Radix UI) | Mantine ou MUI, com tema próprio |
| Ícones | **lucide-react** | — |
| Estado do servidor | **TanStack Query** | SWR |
| Formulários e validação | **React Hook Form** + **Zod** (mesmos schemas no cliente e no servidor) | — |
| Gráficos | **Recharts**, estilizado com os tokens RED CORE | Chart.js |
| Backend | **Route Handlers do Next.js** (API JSON), com camada de serviços separada | NestJS (API separada) |
| Banco de dados | **PostgreSQL** (versão estável atual) | — |
| ORM e migrações | **Drizzle ORM** com migrações SQL versionadas | Prisma |
| Autenticação | **Própria**, com senha em **argon2id**, sessões no banco e cookie `httpOnly` | Auth.js ou serviço gerenciado (ver §2.3) |
| Filas e tarefas agendadas | **pg-boss** (fila sobre o próprio PostgreSQL) | Agendador da hospedagem |
| Arquivos (imagens e vídeos) | **Armazenamento de objetos compatível com S3** com URLs assinadas | — |
| E-mail transacional | **Provedor dedicado** (verificação, recuperação, exclusão) | — |
| PDF | **HTML para PDF com Playwright** (usa o mesmo visual do app) | @react-pdf/renderer |
| CSV | Geração própria, com escape de campos | — |
| Testes | **Vitest** (unidade e integração), **Playwright** (ponta a ponta), PostgreSQL de teste em Docker | — |
| Qualidade | ESLint, Prettier, verificação de tipos no CI | — |
| CI/CD | **GitHub Actions** | — |
| Contêiner | **Docker** (imagem única da aplicação) | — |

### 2.2 Justificativas

- **TypeScript + Next.js:** uma linguagem do início ao fim, com tipos compartilhados entre interface e API. Reduz erros de contrato, que são frequentes em sistemas com muitas regras de permissão. Next.js entrega a interface do personal e a do aluno no mesmo projeto, com rotas separadas por experiência.
- **Route Handlers em vez de API separada:** um único deploy e um único conjunto de tipos. A separação em camadas (rota → serviço → repositório) é mantida por convenção e por testes de arquitetura. Se o projeto crescer ou surgir um aplicativo nativo, a API pode ser extraída sem reescrever as regras, porque elas ficam nos serviços.
- **PostgreSQL:** o domínio é fortemente relacional (vínculos, versões, execuções, permissões). Integridade referencial, restrições `CHECK`, índices únicos parciais (por exemplo, um vínculo ativo por par personal–aluno) e transações são necessários para cumprir as regras do `AGENTS` §6.
- **Drizzle:** fica próximo do SQL, facilitando restrições e índices que o ORM não expressa bem. Prisma é uma alternativa madura, com migrações também versionadas; a escolha é de preferência.
- **Autenticação própria:** o requisito exige sessões ativas com encerramento de outras sessões, recuperação por código, verificação de e-mail e CPF protegido. Sessões no banco permitem listar e revogar sessões diretamente. Serviços de terceiros cobrem parte disso, mas a lógica de código de e-mail e de CPF continuaria no projeto.
- **argon2id:** algoritmo recomendado para hash de senha pela OWASP.
- **Tailwind + shadcn/ui:** os componentes ficam no próprio repositório, o que permite aplicar a identidade RED CORE sem brigar com um tema pronto. Radix dá acessibilidade (foco, teclado, leitores de tela).
- **Playwright para PDF:** gera o relatório com o mesmo visual do app, em vez de reconstruir o layout em outra biblioteca.
- **pg-boss:** o job de transição de status, o envio de e-mails e a exclusão de conta após 7 dias precisam ser confiáveis e reexecutáveis. Usar o próprio PostgreSQL evita mais um serviço para operar.

### 2.3 Alternativas relevantes

- **A. Next.js + Postgres (recomendada).** Uma aplicação, um deploy, um banco.
- **B. React (Vite) + NestJS + Postgres.** Separação forte entre front e back, com estrutura de módulos e injeção de dependência prontas. Mais código de infraestrutura e dois deploys. Recomendada se houver equipe de backend dedicada ou previsão de app nativo.
- **C. Serviço gerenciado de autenticação (por exemplo, Supabase Auth ou Clerk).** Menos código de autenticação, mas parte do fluxo de CPF, sessões e exclusão continua no projeto, e há dependência de fornecedor. Exige avaliação de custos e de localização dos dados (LGPD) antes de escolher.
- **D. Aplicativo nativo para o aluno (React Native / Expo).** Não recomendado na primeira versão. Os requisitos pedem "experiência adequada para celular", que uma web responsiva e instalável (PWA) atende. Decisão pendente (ver §6).

---

## 3. Arquitetura

### 3.1 Visão de componentes

```
┌────────────────────────┐        HTTPS / cookie httpOnly
│ Navegador (desktop)    │◄──────────────────────────────┐
│ Painel do personal     │                               │
├────────────────────────┤                               │
│ Navegador (celular)    │◄──────────────────────────────┤
│ Experiência do aluno   │                               │
└────────────────────────┘                               │
                                                         ▼
                                ┌──────────────────────────────────────┐
                                │ Aplicação Next.js (contêiner)         │
                                │  ├ Interface (páginas, componentes)   │
                                │  ├ Route Handlers (API JSON)          │
                                │  ├ Serviços (regras de negócio)       │
                                │  ├ Autorização (política central)     │
                                │  ├ Validação (Zod)                    │
                                │  └ Worker (pg-boss)                   │
                                └───────┬───────────────┬──────────────┘
                                        │               │
                        ┌───────────────▼───┐   ┌───────▼────────────┐   ┌───────────────┐
                        │ PostgreSQL         │   │ Armazenamento S3   │   │ E-mail         │
                        │ (dados, filas,     │   │ (imagens, vídeos)  │   │ transacional   │
                        │  sessões, auditoria)│  └────────────────────┘   └───────────────┘
                        └────────────────────┘
```

### 3.2 Camadas e regras de dependência

Dependência sempre de fora para dentro:

1. **Interface e rotas de página** → chamam a API ou os serviços de leitura.
2. **Route Handlers (API)** → validam entrada com Zod, identificam o usuário e chamam serviços. Não contêm regra de negócio.
3. **Serviços (regras de negócio)** → recebem um `ator` (usuário autenticado) e chamam a **política de autorização** antes de cada operação.
4. **Autorização** → funções explícitas e testadas, por exemplo `podeVerAluno(ator, aluno)`, `podeEditarTreino(ator, treino)`, `podeUsarExercicio(ator, exercicio)`. Nenhuma tela decide permissão sozinha.
5. **Repositórios / acesso a dados** → único lugar que fala com o banco.

Regra: nenhum componente de interface contém verificação de permissão como única proteção. A interface pode esconder botões, mas o servidor sempre rejeita.

### 3.3 Padrões transversais

- **Erros:** formato único de resposta (código, mensagem segura, campos inválidos). Erros internos nunca chegam ao cliente. Os códigos de erro seguem uma tabela, para que a interface mostre estados de erro consistentes.
- **Identificadores:** UUID v7 (ordenável por tempo) ou UUID v4. A decisão é técnica e fica a critério da implementação.
- **Tempo:** armazenado em UTC (`timestamptz`). Fuso de exibição definido pela decisão pendente (§6).
- **Autoria:** toda entidade criada por personal ou aluno registra `criado_por` e `criado_em`. Edições que afetam histórico criam nova versão, não sobrescrevem.
- **Soft delete:** arquivamento de aluno e exclusão de conta usam estado, não remoção física, até a regra de retenção legal ser definida.
- **Auditoria:** tabela de eventos sensíveis (acesso e alteração de CPF, metas compartilhadas, observações, exclusão de conta, mudança de vínculo e bloqueio). Não registra conteúdo de mensagens.
- **Configuração:** variáveis de ambiente validadas na inicialização. Nenhum segredo em código, em log ou no frontend.

### 3.4 Fluxos críticos

**Vínculo personal–aluno**
1. Personal gera código: sorteio aleatório com entropia suficiente, armazenado apenas como hash, com expiração de 24 h.
2. Aluno informa o código. O servidor valida: não expirado, não usado, personal habilitado, sem bloqueio, aluno com menos de dois personais ativos, sem vínculo ativo duplicado.
3. Antes de confirmar, o servidor devolve a identificação do personal (nome). O aluno confirma.
4. Confirmação e consumo do código ocorrem na mesma transação, com bloqueio de linha, para impedir uso duplo em requisições simultâneas.

**Treino, versão e execução**
1. Editar treino cria uma nova `workout_version` imutável. Treino editado não altera versões antigas.
2. Atribuição referencia o treino. Quando o treino é atualizado, o aluno passa a receber a versão atual, conforme requisito §9.2.
3. Ao iniciar uma execução, o sistema **copia** exercícios, séries, repetições e descanso para a tabela de execução. A partir daí o histórico não depende mais da versão atual.
4. Enquanto houver execução em andamento para o treino, a edição do personal é bloqueada (verificação no servidor, com estado de execução).

**Programação**
- Dois modos: período fixo (definido pelo personal) e início flexível (aluno escolhe dentro de sete dias).
- Transição automática (pendente → não realizado) feita pelo worker, com regra de fuso e horário definida na decisão pendente. Reabertura só pelo personal.

**Cronômetro**
- O tempo ativo é acumulado no servidor a partir de eventos de início, pausa e retomada. O cliente exibe, mas não é fonte da verdade. Isso evita que o tempo seja alterado com recarregar a página.

**Exclusão de conta**
- Solicitação grava o estado e a data de execução (7 dias). Cancelar recupera a conta. Um job executa a exclusão após o prazo, aplicando a retenção legal definida.

### 3.5 Modelo de dados (visão inicial)

Tabelas principais, derivadas do `AGENTS` §7 e do requisito:

- **Identidade:** `users` (CPF com hash para unicidade e campo criptografado para uso, nome, username único sem diferenciação de maiúsculas, e-mail único, data de nascimento, hash de senha, e-mail verificado em, estado da conta), `user_roles` (aluno, personal; concessão de personal com quem ativou), `sessions` (hash do token, expiração, revogação), `verification_codes` (propósito, hash, expiração, tentativas), `profiles` (avatar, preferências, acessibilidade), `account_deletions`.
- **Vínculos:** `connection_codes` (hash, expiração, uso), `relationships` (personal, aluno, estado, início, fim, quem encerrou), `blocks` (personal, aluno, criado e removido em).
- **Bibliotecas:** `exercises` (escopo central ou particular, dono personal quando particular, nome, descrição, grupo muscular, valores padrão), `exercise_grants` (autorização do criador para outro personal), `exercise_media`.
- **Treinos:** `workouts` (autor, nome, objetivo, arquivado), `workout_versions` (número sequencial, autor, imutável), `workout_version_items` (exercício, posição, séries, repetições, carga, descanso, observações).
- **Programação e execução:** `assignments` (treino, aluno ou grupo, modo de programação, datas), `schedule_entries` (data, estado), `executions` (snapshot da versão, início, fim, tempo ativo), `execution_pauses`, `execution_sets` (série, carga, repetições realizadas, conclusão).
- **Grupos e aulas:** `groups`, `group_members` (entrada e saída), `classes`, `class_items` (exercícios individuais por aluno), `group_announcements`, `notification_preferences`.
- **Metas e evolução:** `goals` (dono, aluno, compartilhada ou não, progresso, estado), `measurements` (tipo, valor, unidade, data).
- **Comunicação:** `messages` (vínculo, remetente, texto, data), `notes` (autor, aluno, visibilidade).
- **Avaliações:** `reviews` (personal, aluno, nota, comentário, resposta).
- **Operação:** `audit_events`, `jobs` (gerenciada pelo pg-boss).

Integridade: chaves estrangeiras em todas as relações, `CHECK` para estados e notas, índices únicos parciais para vínculo ativo e códigos não usados, e transações nas operações com múltiplas tabelas.

---

## 4. Estrutura de pastas

```
gvianaym/
├── AGENTS.md                      # diretrizes permanentes (renomear é decisão pendente)
├── README.md                      # como rodar, testar e implantar
├── docs/
│   ├── requisitos/                # documento mestre e pendências
│   ├── arquitetura/               # esta proposta e diagramas
│   ├── adr/                       # decisões de arquitetura (uma por arquivo)
│   └── operacao/                  # deploy, backup, variáveis de ambiente
├── src/
│   ├── app/                       # rotas (Next.js App Router)
│   │   ├── (publico)/             # entrada, cadastro, login, recuperação
│   │   ├── (personal)/            # painel desktop: inicio, alunos, treinos, aulas, evolucao, configuracoes
│   │   ├── (aluno)/               # experiência celular: inicio, meu-treino, evolucao, perfil
│   │   └── api/                   # Route Handlers (API JSON, versionada em /api/v1)
│   ├── modules/                   # regras de negócio por domínio
│   │   ├── auth/                  # senha, sessões, códigos por e-mail
│   │   ├── users/                 # perfil, CPF, exclusão de conta
│   │   ├── relationships/         # códigos de conexão, vínculos, bloqueios
│   │   ├── library/               # biblioteca central e particular, autorizações
│   │   ├── workouts/              # treinos, versões, duplicação
│   │   ├── scheduling/            # programação e máquina de estados
│   │   ├── execution/             # execução, cronômetro, cargas
│   │   ├── groups/                # grupos, aulas, comunicados
│   │   ├── goals/                 # metas pessoais e do personal
│   │   ├── evolution/             # medidas, peso, altura
│   │   ├── messaging/             # chat e observações
│   │   ├── reviews/               # avaliações e respostas
│   │   ├── reports/               # PDF e CSV
│   │   └── audit/                 # eventos sensíveis
│   │       # cada módulo: service.ts, rules.ts, schemas.ts, repository.ts, policy.ts, tests/
│   ├── authorization/             # política central (podeVerAluno, podeEditarTreino…)
│   ├── db/
│   │   ├── schema/                # definição das tabelas (Drizzle)
│   │   ├── migrations/            # migrações SQL versionadas (nunca editar as já aplicadas)
│   │   └── seeds/                 # dados de desenvolvimento (identificados como demo)
│   ├── ui/
│   │   ├── components/            # componentes base (shadcn, adaptados)
│   │   ├── patterns/              # cards de aluno, cards de treino, indicadores, gráficos
│   │   └── theme/                 # tokens RED CORE (cores, tipografia, espaçamento)
│   ├── shared/
│   │   ├── config/                # variáveis de ambiente validadas
│   │   ├── errors/                # erros de domínio e formato de resposta
│   │   ├── validation/            # utilitários Zod (CPF, username, datas)
│   │   ├── time/                  # fuso, datas, regras de calendário
│   │   └── logging/               # log sem dados pessoais
│   └── workers/                   # jobs: transição de status, e-mails, exclusão de conta
├── tests/
│   ├── unit/                      # regras puras
│   ├── integration/               # serviços com banco de teste e matriz de permissões
│   ├── e2e/                       # fluxos completos com Playwright
│   └── fixtures/                  # dados de teste (nunca credenciais reais)
├── public/                        # ícones, favicon, manifesto (PWA, se aprovado)
├── docker/                       # Dockerfile, compose de desenvolvimento
├── .github/workflows/             # CI: tipos, lint, testes, build
├── .env.example                   # nomes das variáveis, sem valores
└── drizzle.config.ts, package.json, tsconfig.json, ...
```

Regras de organização:
- Um módulo não importa o repositório de outro módulo. A comunicação é por serviço ou por evento.
- `authorization/` é o único lugar onde as permissões são definidas.
- `ui/` não importa de `modules/`. Os dados chegam por props ou por consultas.

---

## 5. Identidade visual RED CORE

- **Tokens** definidos uma vez em `src/ui/theme/` e usados pelo Tailwind:
  - Preto `#151515` (fundo predominante, ~60%).
  - Vermelho `#D71920` (ações principais, progresso, indicadores, ~25%).
  - Branco `#FFFFFF` (texto e destaques, ~15%).
  - Tons de cinza para cartões, bordas e texto secundário: **valores a definir** a partir das capturas da Base44. Não serão inventados.
- **Tema escuro como padrão.** Não haverá tema claro na primeira versão, a menos que seja decidido.
- **Tipografia:** o `AGENTS` pede "moderna e legível", sem nome de fonte. Fonte e escala ficam pendentes das capturas.
- **Ícones:** um único conjunto (lucide), com espessura e tamanho padronizados.
- **Componentes:** cartões discretos, bordas finas, raio moderado, sombras sutis. Sem gradientes fortes.
- **Gráficos:** cores somente da paleta, com o vermelho como série principal.
- **Verificação:** cada tela é comparada com a captura da Base44 antes de ser aprovada, conforme `AGENTS` §3 e §11.

**Lacuna:** sem capturas de tela, não há como confirmar espaçamentos, cores de cartão e hierarquia. A gravação de hoje não pôde ser lida nesta sessão.

---

## 6. Decisões pendentes

Nenhuma destas foi decidida. Cada uma tem a opção que eu recomendaria, mas a escolha é sua.

### 6.1 Técnicas (bloqueiam a Etapa 1)

1. **Stack:** aprovar a opção A (Next.js) ou B (React + NestJS). **Recomendo A.**
2. **Hospedagem:**
   - **A1.** Contêiner gerenciado (Azure Container Apps, por exemplo) + PostgreSQL gerenciado. Menos administração de servidor. **Recomendo se a prioridade for operação simples.**
   - **A2.** Máquina virtual com Docker Compose (aplicação, PostgreSQL, proxy com TLS e backups). Mais controle e mais responsabilidade de operação. Você tem material de estudo sobre VM Azure e Docker na pasta de Downloads, o que pode facilitar.
   - **A3.** Vercel para a aplicação + PostgreSQL gerenciado. Simples para o frontend, com ponto a avaliar em relação a jobs e worker.
   - Decisão de custo e de localização de dados (LGPD) depende desta escolha.
3. **Autenticação:** própria (recomendada) ou serviço gerenciado (opção C do §2.3).
4. **Provedor de e-mail transacional** e domínio para envio (SPF, DKIM).
5. **Armazenamento de mídia:** provedor e limites de tamanho e formato (ainda não definidos no requisito §21).
6. **PDF:** HTML com Playwright (recomendado) ou biblioteca de PDF em código.
7. **Idioma do código:** identificadores em inglês com textos da interface em português, ou tudo em português. Recomendo inglês nos identificadores e português na interface.
8. **Aplicativo instalável (PWA) para o aluno:** sim ou não na primeira versão. Recomendo sim, por ser barato de implementar e melhorar a experiência no celular, mas é decisão de produto.

### 6.2 De negócio (do requisito §21, mais as que afetam a arquitetura)

9. **Fuso horário e horário da transição** de pendente para não realizado.
10. **Tratamento de treinos que atravessam meia-noite** e dias sem atividade.
11. **Procedimento de ativação de personal** antes de existir painel administrativo.
12. **Procedimento de alimentação da biblioteca central.**
13. **Política de bloqueio iniciado pelo aluno** (ainda não definida).
14. **Regra de avaliação com vínculo prévio** e regras de moderação, edição e denúncia.
15. **Acesso ao histórico de chat após encerramento do vínculo.**
16. **Forma de entrega das mensagens:** atualização periódica ou tempo real. Afeta a arquitetura (tempo real exige canal persistente).
17. **Conteúdo e modelos dos relatórios PDF e CSV.**
18. **Política de backup:** frequência, retenção, teste de restauração.
19. **Limites de imagens e vídeos:** tamanho, formato, armazenamento e entrega.
20. **Regras de presença e frequência.**
21. **Fluxo de verificação de e-mail:** expiração, reenvio, número de tentativas.
22. **Processo de confirmação e de recuperação da exclusão de conta.**
23. **Prazos de retenção legal por categoria de dado** (LGPD). Recomendo validação jurídica antes da implementação da Etapa 11.
24. **Um personal pode atribuir treino criado por outro personal?** O requisito não diz. Afeta permissões.
25. **Escopo inicial de calendário e histórico do aluno** (requisito §20, sem equivalente no `AGENTS` §5).
26. **Ordem de implementação:** `AGENTS` §11 (recomendada, por ser a diretriz permanente) ou requisito §22. Divergem na posição da revisão visual e de relatórios.

### 6.3 Visuais

27. **Fonte, escala tipográfica e tons de cinza** (a partir das capturas da Base44).
28. **Capturas da Base44** das telas principais, ou quadros extraídos da gravação.

---

## 7. Custos e dependências externas

**Não há preços definidos neste projeto.** Os itens abaixo são categorias. Os valores devem ser consultados nas páginas oficiais de cada fornecedor no momento da contratação, e a escolha depende das decisões da §6.

| Item | Para quê | Observação |
|---|---|---|
| Domínio | Endereço do sistema e e-mail | Anual |
| Hospedagem da aplicação | Executar o contêiner ou a VM | Varia muito entre A1, A2 e A3 |
| PostgreSQL gerenciado (ou na própria VM) | Dados | Backups automáticos devem ser verificados no plano |
| Armazenamento de objetos | Imagens e vídeos | Cobra armazenamento e transferência de saída; vídeos pesam mais |
| E-mail transacional | Verificação, recuperação, exclusão | Cobrança por volume |
| Certificado TLS | HTTPS | Geralmente sem custo com provedores comuns |
| Monitoramento e erros | Diagnóstico em produção | Pode começar com logs; ferramenta paga é opcional |
| Backups externos | Retenção e restauração | Depende da política (pendente, item 18) |
| Ambiente de desenvolvimento e CI | Testes, build | GitHub Actions tem cota gratuita; confirmar limites atuais |
| Fontes e ícones | Identidade visual | Verificar licença da fonte escolhida para uso comercial |
| Assessoria jurídica (LGPD) | Retenção e exclusão | Item de processo, não de infraestrutura |

**Dependências de terceiros que bloqueiam etapas:**
- Provedor de e-mail e domínio: bloqueiam a Etapa 1 (cadastro com verificação).
- Armazenamento de mídia: bloqueia a Etapa 3 (biblioteca com vídeos).
- Assessoria para LGPD: bloqueia a Etapa 11 (exclusão e retenção).

**Não há integração com pagamento, contratação ou cobrança** neste escopo, conforme `AGENTS` §6 e requisito §3. Se for necessário, será uma etapa própria, após definição de planos.

---

## 8. Etapas de desenvolvimento

Cada etapa só começa após aprovação e entrega o que está em `AGENTS` §11: o que foi feito, arquivos alterados, testes, problemas e próxima etapa.

**Etapa 0 — Decisões.** Responder os itens 1 a 8 e os itens 9 a 17 que bloqueiam a Etapa 1. Criar repositório, `README`, ADRs iniciais, configuração de CI vazia. Complexidade: baixa em código, alta em decisão.

**Etapa 1 — Fundação, autenticação e perfis.**
- Projeto Next.js, Tailwind e tokens RED CORE, componentes base (botão, campo, cartão, modal, estados de carregamento, vazio e erro).
- Banco, migrações iniciais, configuração validada, logs sem dados pessoais.
- Cadastro com CPF validado e único, verificação de e-mail, login por e-mail ou usuário, recuperação, sessões com revogação, perfil, exclusão de conta com estado registrado (sem apagar).
- Telas de entrada, com identidade RED CORE.
- Testes: cadastro, login, recuperação, sessões, limitação de tentativas, isolamento básico entre usuários.
- Complexidade: **Alta.**

**Etapa 2 — Papéis e vínculos.** Papel de personal (ativação controlada), códigos de conexão, limite de dois personais, bloqueio e desbloqueio, encerramento de vínculo com revogação de acesso. Painel do personal com lista de alunos (sem dados de treino ainda).
- Testes: expiração, uso único, concorrência, limite, duplicidade, bloqueio, revogação.
- Complexidade: **Alta.**

**Etapa 3 — Bibliotecas.** Biblioteca central (conteúdo por procedimento interno), particular, autorizações entre personais, pesquisa e filtros, mídia com armazenamento de objetos.
- Complexidade: **Média a alta.** Depende dos itens 5, 12 e 19.

**Etapa 4 — Treinos.** Criação, edição, duplicação com sufixo incremental, versões imutáveis, autoria, atribuição a alunos.
- Testes: duplicação com números ocupados, autoria, edição apenas pelo autor, versionamento.
- Complexidade: **Alta.**

**Etapa 5 — Programação e execução.** Dois modos, máquina de estados, worker de transição, execução com cronômetro no servidor, cargas por série, finalização, bloqueio de edição durante execução, painel de resultados para o personal após finalização. Experiência do aluno no celular.
- Testes: transições, pausa do cronômetro, bloqueio, snapshot, histórico.
- Complexidade: **Alta.** Depende dos itens 9 e 10.

**Etapa 6 — Grupos e aulas.** Grupos, aulas com exercícios individuais, comunicados, preferência de notificação separada.
- Complexidade: **Média.**

**Etapa 7 — Metas e evolução.** Metas pessoais com compartilhamento, metas do personal, peso, altura, medidas, gráficos com dados reais.
- Complexidade: **Média.** Depende do item 20 para frequência.

**Etapa 8 — Chat e comunicados.** Chat somente texto com histórico e bloqueio, observações com visibilidade.
- Complexidade: **Média.** Se houver tempo real, a complexidade sobe para média-alta. Depende dos itens 15 e 16.

**Etapa 9 — Avaliações.** Nota, comentário, resposta do personal. Depende do item 14.
- Complexidade: **Baixa a média.**

**Etapa 10 — Relatórios PDF e CSV.** Geração respeitando permissões. Depende do item 17.
- Complexidade: **Média.**

**Etapa 11 — Segurança, auditoria e testes finais.** Revisão completa de autorização, testes de acesso cruzado em todos os endpoints, exclusão com retenção legal, backup e restauração testados, revisão de LGPD.
- Complexidade: **Alta.** Depende dos itens 18 e 23.

**Etapa 12 — Revisão visual e responsividade.** Contínua desde a Etapa 1, com fechamento aqui. Comparação com a Base44 e teste em celular e desktop.
- Complexidade: **Média.**

### Resumo de complexidade

| Etapa | Complexidade | Bloqueios |
|---|---|---|
| 0 Decisões | Baixa (código) / Alta (decisão) | Itens 1 a 17 |
| 1 Fundação e auth | Alta | Stack, hospedagem, e-mail |
| 2 Vínculos | Alta | Ativação de personal |
| 3 Bibliotecas | Média a alta | Biblioteca central, mídia |
| 4 Treinos | Alta | — |
| 5 Programação e execução | Alta | Fuso, meia-noite |
| 6 Grupos e aulas | Média | — |
| 7 Metas e evolução | Média | Presença |
| 8 Chat | Média (média-alta com tempo real) | Entrega de mensagens, histórico |
| 9 Avaliações | Baixa a média | Regra de vínculo |
| 10 Relatórios | Média | Modelos |
| 11 Segurança | Alta | Retenção legal, backup |
| 12 Visual | Média, contínua | Capturas da Base44 |

*Complexidade é relativa, não um prazo. Assume as decisões da Etapa 0.*

---

## 9. Riscos de arquitetura

- **Permissão espalhada pelo código.** Mitigação: `authorization/` central, testes de matriz de permissões em todo endpoint.
- **Histórico alterado por edição de treino.** Mitigação: versões imutáveis e snapshot na execução.
- **Corrida no uso de código de conexão ou no limite de dois personais.** Mitigação: transação com bloqueio de linha e índices únicos parciais.
- **Cronômetro manipulável pelo cliente.** Mitigação: tempo ativo calculado no servidor a partir de eventos.
- **Jobs perdidos** (transição de status, exclusão de conta). Mitigação: fila persistente com reexecução e idempotência.
- **Dependência de um fornecedor** em autenticação ou hospedagem. Mitigação: contêiner padrão e camada de autenticação própria.
- **Vazamento de CPF** em logs ou respostas. Mitigação: mascaramento centralizado e testes de saída.
- **Crescimento para app nativo.** Mitigação: regras nos serviços, não nas rotas; API em JSON versionada.

---

## 10. Próximo passo

1. Responder os itens 1 a 8 e os itens 9 a 17 da §6.
2. Enviar capturas de tela da Base44 (item 28).
3. Aprovar esta arquitetura.

Depois disso, começo pela Etapa 0 (repositório, README, ADRs iniciais e pastas), sem implementar regras de negócio.

**Nenhum código foi escrito nesta etapa.**
