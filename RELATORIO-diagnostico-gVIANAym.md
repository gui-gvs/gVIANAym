# Relatório técnico — Diagnóstico inicial do gVIANAym

**Escopo:** primeira etapa (diagnóstico), conforme `AGENTS-gVIANAym.md` §2 e §11 e `gVIANAym-requisitos-para-Claude-Code.md` §22.
**Status:** diagnóstico concluído com bloqueio. Nenhum código foi escrito, alterado ou removido. Nenhuma dependência foi instalada. Nenhum dado foi tocado.
**Escrito para:** a pessoa responsável pelo projeto, para decidir os próximos passos.

---

## 0. Bloqueio principal: não existe repositório de código do gVIANAym nesta máquina

A análise técnica pedida (estrutura, stack, banco, rotas, componentes, dependências, configurações) **não pode ser feita**, porque o repositório não está disponível. O que foi verificado:

| Verificação | Resultado |
|---|---|
| Pasta de trabalho `Documents\cursos do bruno\mentalidade de engenheiro` | Contém apenas `AGENTS-gVIANAym.md` e `gVIANAym-requisitos-para-Claude-Code.md`. Sem código, sem `.git`, sem `package.json`, sem README, sem configuração. |
| Busca por `AGENTS.md`, `*gviana*`, `*base44*`, `*red core*` em `Documents`, `Downloads` e `Desktop` | Só foram encontrados os dois documentos e as cópias deles em `Downloads`. |
| Busca de conteúdo por `gVIANAym`, `gViana`, `Base44` em `Documents` e `Downloads` | Só os dois documentos. A única outra ocorrência é o nome de usuário do GitHub em `Documents\GitHub\Arvertes\package.json`. |
| Repositórios em `Documents\GitHub` | `Arvertes`, `Arvertes-3D`, `Arvertes-Studio`, `TCC---R.O.P.`, `Trabai*`, entre outros. Nenhum é gVIANAym. O `Arvertes` (`package.json` com nome `arvertes`) é um projeto diferente e **não foi analisado**. |
| Memória do projeto do Claude Code | Vazia. |

**Consequência:** as seções 1 a 6 abaixo descrevem o que é possível afirmar com base na documentação. Não há como verificar o que já está implementado. Os itens "já pronto" e "parcialmente implementado" estão vazios por causa disso, e não porque o projeto está vazio.

**Ação necessária do responsável:** informar um dos caminhos abaixo.

- **A)** Caminho do repositório existente do gVIANAym (pasta local ou clone do GitHub). Com ele, a análise técnica completa pode ser feita.
- **B)** Confirmação de que o projeto ainda não tem código, ou seja, é uma construção do zero. Nesse caso, a decisão de stack (ver §5) passa a ser o primeiro passo.

---

## 1. Diagnóstico geral

- **O que existe é a especificação.** Há um `AGENTS-gVIANAym.md` (13 seções, diretrizes permanentes) e um `gVIANAym-requisitos-para-Claude-Code.md` (23 seções, requisitos e regras de negócio). Os dois são consistentes entre si na maior parte, com divergências menores listadas em §4.
- **A especificação de regras de negócio é detalhada** (vínculos, bloqueio, versionamento de treinos, programação, execução com cronômetro, grupos, metas, comunicação, avaliações, exclusão de conta). Ela já aponta a maioria das decisões de modelagem e de segurança.
- **Há muitos pontos em aberto.** O documento de requisitos lista 22 itens "não definidos ou a confirmar" (§21). Vários bloqueiam partes do banco de dados e das permissões, e não podem ser decididos por suposição.
- **A referência visual da Base44 não está acessível como material de trabalho.** Há uma gravação de tela de hoje (`Videos\Gravações de Tela\Gravação de Tela 2026-12-19 184228.mp4`, 195 MB, 18:42), mas esta sessão não tem ferramenta para extrair quadros (sem ffmpeg, sem OpenCV, sem imageio). Não há capturas de tela, tokens de design ou arquivo Figma. A comparação visual exige capturas das telas principais (ver §4, item P8).
- **Risco principal neste momento:** começar a programar sem repositório definido e sem stack aprovada. O `AGENTS` pede explicitamente diagnóstico antes de qualquer alteração e aprovação para a implementação.

---

## 2. O que já está pronto

- **Especificação funcional e de regras de negócio** (`gVIANAym-requisitos-para-Claude-Code.md`, versão 1.0). Cobre objetivo, identidade visual, papéis, cadastro, autenticação, exclusão de conta, vínculos, bloqueio, bibliotecas, treinos, programação, execução, grupos, metas, evolução, comunicação, avaliações, relatórios e permissões.
- **Diretrizes permanentes de agentes** (`AGENTS-gVIANAym.md`): objetivo, conduta antes de alterar o projeto, identidade RED CORE, navegação por perfil, telas esperadas, regras de negócio, arquitetura, banco, segurança, componentes, testes, ordem de implementação e critério de conclusão.
- **Identidade visual definida em termos de paleta:** preto `#151515` (~60%), vermelho `#D71920` (~25%), branco `#FFFFFF` (~15%), com diretrizes de direção visual.
- **Navegação definida por perfil:** personal (desktop: Início, Alunos, Treinos, Aulas, Evolução, Configurações) e aluno (celular: Início, Meu treino, Evolução, Perfil).
- **Regras de integridade já escritas:** código de conexão de 24 h e uso único, máximo de dois personais ativos por aluno, duplicação com sufixo numérico que não reutiliza números, história preservada, edição bloqueada durante execução.
- **Duplicação de cópias:** as cópias em `Downloads` são idênticas às da pasta de trabalho (conferido com `diff`).

Código funcional: **nenhum verificado** (ver §0).

---

## 3. O que está parcialmente implementado

Não é possível afirmar nada com base em código, pelo motivo da §0.

Com base nos documentos, há pontos que **estão definidos apenas em parte** e precisam de decisão antes de implementar:

- **Dashboard do personal:** a lista de indicadores está definida, mas "Frequência média" e "Gráfico de frequência" dependem de regras de presença que não foram especificadas (§21: "Regras detalhadas de presença e frequência").
- **Programação:** os dois modos existem, mas a transição automática de "pendente" para "não realizado" depende de fuso horário e horário exato, ainda não definidos.
- **Avaliações:** a regra "somente alunos com vínculo" é recomendação, não regra aprovada (requisitos §16 e §21).
- **Chat:** histórico e bloqueio estão definidos; o acesso ao histórico após encerramento do vínculo não está.
- **Relatórios PDF/CSV:** os formatos existem como intenção, mas o conteúdo de cada modelo não foi especificado.
- **Biblioteca central:** existe como requisito, mas o procedimento interno para alimentar o catálogo não foi definido.
- **Ativação de personal:** a função existe como regra, mas o procedimento de ativação antes de haver painel administrativo não foi definido.

---

## 4. O que ainda precisa ser desenvolvido

Como não há código, **tudo** está pendente. Para facilitar o planejamento, a lista abaixo agrupa os requisitos por área.

- **Fundação:** estrutura de projeto, configuração por ambiente, banco com migrações versionadas, camada de serviços e de regras, tratamento de erros padronizado.
- **Autenticação e perfis:** cadastro com CPF validado e único, e-mail e nome de usuário únicos, verificação obrigatória de e-mail, login por e-mail ou usuário, recuperação de senha por código, alteração de e-mail com verificação, sessões ativas com encerramento, senha atual exigida em mudanças importantes, exclusão de conta com período de 7 dias.
- **Papéis e vínculos:** papel de personal habilitado pelo responsável, geração e uso único de código de conexão, limite de dois personais, bloqueio e desbloqueio, encerramento de vínculo com revogação de acesso.
- **Bibliotecas:** central e particular, com autorização do criador para uso por outros personais, pesquisa e filtro por grupo muscular, mídia (imagens e vídeos).
- **Treinos:** CRUD, duplicação com sufixo `clone N`, versionamento ou snapshot, autoria, atribuição a alunos e grupos, programação.
- **Execução:** início, pausa e retomada com cronômetro pausável, registro de carga por exercício ou por série, conclusão de séries, finalização, bloqueio de edição durante execução.
- **Grupos e aulas:** grupos, aulas compartilhadas com exercícios individuais por aluno, comunicados com preferência de notificação separada da área de comunicados.
- **Metas e evolução:** metas pessoais com compartilhamento seletivo, metas do personal, peso, altura, medidas, gráficos com dados reais.
- **Comunicação:** chat somente texto com histórico, observações com visibilidade configurável, avaliações públicas com resposta do personal.
- **Relatórios:** exportação PDF e CSV respeitando permissões.
- **Segurança e auditoria:** hash de senha, proteção de sessão, autorização no servidor, proteção de CPF, registro de autoria, auditoria de acesso (recomendado, ver §6).
- **Testes:** conforme `AGENTS` §10 (cadastro, permissões, vínculos, bloqueio, treinos, versionamento, programação, cronômetro, histórico, grupos, metas, comunicação, exclusão de conta).
- **Interface:** dashboard do personal para desktop, experiência do aluno para celular com responsividade real (não redução proporcional), componentes reutilizáveis, estados de carregamento, vazio, sucesso e erro.
- **Documentação:** atualização a cada etapa (`AGENTS` §11).

**Lacuna visual:** a paleta é conhecida, mas faltam tipografia (o `AGENTS` pede "tipografia moderna e legível" sem nomear fonte), conjunto de ícones, espaçamentos, raios e sombras. Esses valores precisam ser extraídos das capturas da Base44 ou definidos com a aprovação do responsável.

---

## 5. Problemas encontrados

### 5.1 Bloqueadores

- **P1. Repositório ausente.** Ver §0. Impede qualquer análise técnica e qualquer alteração segura.
- **P2. Stack não definida.** O `AGENTS` §7 manda "preservar a stack existente quando estiver funcional", mas não há stack a preservar. O requisito §21 lista "Stack tecnológica, arquitetura de deploy e infraestrutura" como não definido. Escolher a stack é decisão do responsável. Duas opções possíveis, sem preferência técnica imposta:
  - **Opção 1 (JavaScript/TypeScript full stack):** Next.js + TypeScript + PostgreSQL, com ORM versionado por migrações (por exemplo, Prisma ou Drizzle).
  - **Opção 2 (separado):** API em Node.js/TypeScript (por exemplo, NestJS ou Fastify) + frontend React/Vite + PostgreSQL.
  - Qualquer outra stack pode ser considerada. Escolher uma exige aprovação antes da implementação.
- **P3. Decisões de negócio pendentes que afetam o modelo de dados e as permissões.** Ver §21 do requisito: fuso horário e horário da transição de status, regra de acesso ao chat após encerramento, procedimento de ativação de personal, procedimento da biblioteca central, política de bloqueio iniciado pelo aluno, regra de avaliação com vínculo, prazos de retenção legal (LGPD) por categoria de dado, processo de confirmação de exclusão.

### 5.2 Divergências entre documentos

- **P4. Nome do arquivo.** O `AGENTS` se chama `AGENTS-gVIANAym.md`, mas o próprio texto se refere a `AGENTS.md`, e o requisito §22 também cita `AGENTS.md`. Ferramentas que procuram `AGENTS.md` por nome não vão encontrá-lo. Não foi renomeado, porque a mudança precisa de autorização.
- **P5. Ordem de implementação diferente.** O `AGENTS` §11 coloca "Revisão visual e responsividade" como etapa 15 e "Relatórios" como 12. O requisito §22 não tem etapa visual e coloca relatórios em 9. A ordem deste relatório segue o `AGENTS`, por ser a diretriz permanente, e marca a revisão visual como contínua (ver §7).
- **P6. Calendário e histórico do aluno.** O requisito §20 lista "Calendário e próximos treinos" e "Histórico de treinos" para o aluno. O `AGENTS` §5 não os inclui na experiência do aluno. Precisa ser confirmado se fazem parte do escopo inicial.

### 5.3 Lacunas de referência visual

- **P8. Referência Base44 não está disponível como material analisável.** A gravação existe, mas esta sessão não consegue lê-la. Para avaliar fidelidade visual, são necessárias capturas de tela das telas principais (dashboard do personal, lista de alunos, perfil do aluno, treinos, criação de treino, execução, dashboard e "Meu treino" do aluno no celular). Alternativa: enviar quadros extraídos da gravação.
- **P9. Dados de demonstração.** O `AGENTS` §9 permite dados fictícios da Base44 apenas em desenvolvimento, identificados e separados de dados reais. Não há dados de demonstração neste ambiente. Nenhuma conta de demonstração deve ser publicada com credencial insegura.

### 5.4 Riscos de segurança e integridade (a tratar no desenho, pois ainda não há código)

Estes são riscos que o projeto terá se for implementado sem cuidado. Não são falhas verificadas.

- Autorização apenas no frontend (proibido pelo `AGENTS` §6 e §12.7). Mitigação: política de autorização centralizada no servidor, usada por toda rota que acessa dados de outro usuário.
- Vazamento entre personais e alunos por listagem, exportação, grupo ou relatório (requisito §18, regras 1 a 12). Mitigação: testes de permissão em cada endpoint, incluindo tentativas de acesso cruzado.
- Código de conexão reutilizável ou previsível. Mitigação: código aleatório com entropia suficiente, armazenado apenas como hash, expiração de 24 h, uso único verificado no servidor e limitação de tentativas.
- Alteração de treino retroativa (o histórico some). Mitigação: versão imutável por atribuição e snapshot da execução.
- CPF em texto claro, em logs ou em respostas de API. Mitigação: validação de dígitos verificadores, unicidade, armazenamento protegido, mascaramento em qualquer saída e exclusão de logs.
- Sessões sem revogação. Mitigação: sessões com identificador próprio, revogação individual e em massa, e expiração.
- Credenciais em repositório ou frontend. Mitigação: segredos apenas em variáveis de ambiente, verificação no repositório e nenhum arquivo `.env` versionado.
- Injeção SQL e XSS no chat e nas observações (texto livre). Mitigação: consultas parametrizadas pelo ORM ou driver, escape de saída e sanitização do conteúdo.
- Força bruta em login, recuperação e verificação de e-mail. Mitigação: limitação de taxa e mensagens de erro genéricas.
- Exclusão de conta sem período de recuperação ou que apague dados retidos por obrigação legal. Mitigação: estado de solicitação registrado, job de exclusão após 7 dias e tratamento de retenção legal definido antes da implementação.

### 5.5 Riscos de processo

- **Começar sem repositório ou sem stack** levaria a uma estrutura improvisada, contra a regra do `AGENTS` §2.
- **Implementar pontos pendentes** (§21 do requisito) como se estivessem aprovados, contra as regras §22 e §12.3 do `AGENTS`.

---

## 6. Melhorias arquiteturais recomendadas

Estas recomendações valem para qualquer stack escolhida. Não impõem tecnologia.

1. **Módulos por domínio**, cada um com seus serviços, regras, validações e rotas: `auth`, `users`, `profiles`, `relationships` (vínculos, códigos e bloqueios), `library`, `workouts` (com versões), `scheduling`, `execution`, `groups`, `goals`, `evolution`, `messaging`, `reviews`, `reports`, `audit`.
2. **Camada de autorização central**, com funções explícitas, por exemplo `canViewStudent(actor, student)`, `canEditWorkout(actor, workout)`, `canUseExercise(actor, exercise)`. Toda rota usa essa camada, e nenhuma regra de permissão fica em componente de interface.
3. **Versionamento de treinos por imutabilidade.** Cada edição cria uma nova versão. Atribuições apontam para uma versão. Execuções guardam snapshot dos exercícios, séries e cargas no momento da execução. Isso atende ao requisito §9.2 e à regra de histórico.
4. **Regras de estado centralizadas.** A máquina de estados de programação (agendado, pendente, realizado, não realizado, reaberto pelo personal) fica em um único módulo, com testes de transição.
5. **Tempo em UTC no banco**, com fuso definido por usuário ou por academia, quando a decisão for tomada. A transição automática de status roda em job agendado, não na interface.
6. **Auditoria de acesso e de alteração** para dados sensíveis (CPF, metas compartilhadas, observações, exclusão de conta). Não é requisito explícito, mas é coerente com §13 do `AGENTS` ("Segurança e auditoria") e com a LGPD.
7. **Mídia fora do banco.** Imagens e vídeos em armazenamento de objetos, com URLs assinadas e limites de tamanho e formato (a definir).
8. **Serviço de e-mail por abstração**, para verificação, recuperação e exclusão.
9. **Configuração validada na inicialização.** Variáveis de ambiente obrigatórias são checadas ao subir a aplicação, e segredos nunca aparecem em log.
10. **Design tokens** para as cores RED CORE e tipografia, com componentes reutilizáveis alimentados por esses tokens. Isso garante a fidelidade visual sem repetir valores.
11. **Estratégia de testes em camadas:** testes unitários para regras, testes de integração para permissões com matriz de papéis, testes de ponta a ponta para fluxos principais (cadastro, vínculo, treino, execução).
12. **Documentação de decisões** (ADRs curtos) para cada decisão de stack, de modelo de dados e de regra pendente.

---

## 7. Plano de implementação por etapas

Cada etapa só começa após aprovação. Cada etapa deve entregar: o que foi feito, arquivos alterados, testes executados, problemas remanescentes e próxima etapa (`AGENTS` §11).

**Etapa 0 — Decisões e repositório (bloqueia tudo)**
- Localizar o repositório existente ou confirmar construção do zero.
- Escolher a stack (§5.1, P2).
- Decidir os itens pendentes que afetam banco e permissões (§5.1, P3), ao menos os que bloqueiam a Etapa 1.
- Obter capturas de tela da Base44 (P8).
- Complexidade: **Baixa** em código, mas **alta em dependência de decisões**.

**Etapa 1 — Fundação, autenticação e perfis** (`AGENTS` §11 itens 2 e 3)
- Estrutura de projeto, configuração por ambiente, banco com migrações versionadas, camada de autorização vazia mas presente, componentes base e tokens RED CORE.
- Cadastro, verificação de e-mail, login, recuperação, sessões, perfil e exclusão de conta (com estado registrado, sem apagar dados).
- Testes: cadastro, login, recuperação, sessões, isolamento básico.
- Complexidade: **Alta.**

**Etapa 2 — Papéis e vínculos** (`AGENTS` §11 item 4)
- Papel de personal habilitado pelo responsável, código de conexão, limite de dois personais, bloqueio, encerramento de vínculo.
- Testes: expiração, uso único, limite, duplicidade, bloqueio e desbloqueio, revogação após encerramento.
- Complexidade: **Alta.** Depende da decisão sobre ativação de personal (P3).

**Etapa 3 — Bibliotecas** (`AGENTS` §11 item 5)
- Biblioteca central (conteúdo inicial por procedimento interno a definir), biblioteca particular, autorização de uso entre personais, pesquisa e filtros, upload de mídia.
- Complexidade: **Média a alta.** Upload de mídia depende de limites ainda não definidos.

**Etapa 4 — Treinos** (`AGENTS` §11 item 6)
- CRUD, duplicação com sufixo, versionamento, autoria, atribuição a alunos e grupos.
- Testes: duplicação com números ocupados, autoria, edição apenas pelo autor, versionamento.
- Complexidade: **Alta.**

**Etapa 5 — Programação e execução** (`AGENTS` §11 item 7)
- Dois modos de programação, máquina de estados, job de transição, execução com cronômetro pausável, cargas por série, finalização, bloqueio de edição durante execução.
- Testes: transições, pausa do cronômetro, bloqueio durante execução, histórico.
- Complexidade: **Alta.** Depende do fuso horário (P3).

**Etapa 6 — Grupos e aulas** (`AGENTS` §11 item 8)
- Grupos, participantes, aulas compartilhadas com exercícios individuais, comunicados, preferência de notificação.
- Complexidade: **Média.**

**Etapa 7 — Metas e evolução** (`AGENTS` §11 item 9)
- Metas pessoais e do personal, compartilhamento seletivo, peso, altura, medidas, gráficos com dados reais.
- Complexidade: **Média.** Gráficos e frequência dependem de regras de presença (P3).

**Etapa 8 — Chat e comunicados** (`AGENTS` §11 item 10)
- Chat somente texto, histórico, bloqueio, observações com visibilidade configurável.
- Decisão necessária: forma de entrega das mensagens (atualização periódica ou em tempo real). Não há requisito que defina isso.
- Complexidade: **Média.**

**Etapa 9 — Avaliações** (`AGENTS` §11 item 11)
- Nota e comentário, exibição pública, resposta do personal.
- Decisão necessária: exigência de vínculo anterior e regras de moderação (P3).
- Complexidade: **Baixa a média.**

**Etapa 10 — Relatórios PDF e CSV** (`AGENTS` §11 item 12)
- Geração de PDF e CSV respeitando permissões.
- Bloqueio: modelos de relatório não especificados. Esta etapa não deve começar sem especificação.
- Complexidade: **Média.**

**Etapa 11 — Segurança, auditoria e testes finais** (`AGENTS` §11 itens 13 e 14)
- Auditoria, revisão de permissões, testes de acesso cruzado em todos os endpoints, exclusão de conta com retenção legal, revisão de LGPD.
- Complexidade: **Alta.**

**Etapa 12 — Revisão visual e responsividade** (`AGENTS` §11 item 15)
- Comparação com as capturas da Base44. Recomendação: não deixar para o fim. Cada etapa deve ser comparada visualmente antes de ser aprovada, porque a fidelidade visual depende de tokens e componentes já definidos na Etapa 1.
- Complexidade: **Média**, mas contínua.

### Resumo de complexidade

| Etapa | Área | Complexidade | Bloqueios principais |
|---|---|---|---|
| 0 | Decisões e repositório | Baixa (código) / Alta (decisões) | Repositório, stack, pendências, capturas |
| 1 | Fundação, auth, perfis | Alta | Stack; e-mail (provedor) |
| 2 | Papéis e vínculos | Alta | Ativação de personal |
| 3 | Bibliotecas | Média a alta | Procedimento da biblioteca central; limites de mídia |
| 4 | Treinos | Alta | — |
| 5 | Programação e execução | Alta | Fuso e horário da transição |
| 6 | Grupos e aulas | Média | — |
| 7 | Metas e evolução | Média | Regras de presença |
| 8 | Chat e comunicados | Média | Forma de entrega das mensagens |
| 9 | Avaliações | Baixa a média | Vínculo prévio; moderação |
| 10 | Relatórios | Média | Modelos PDF/CSV |
| 11 | Segurança, auditoria, testes | Alta | Retenção legal (LGPD) |
| 12 | Revisão visual | Média, contínua | Capturas da Base44 |

*Complexidade é uma classificação relativa, não uma estimativa de prazo. Ela assume que as decisões da Etapa 0 foram tomadas.*

---

## 8. Próximos passos e decisões necessárias do responsável

1. Informar o caminho do repositório existente **ou** confirmar construção do zero.
2. Escolher a stack (opção 1 ou 2 do §5.1, ou outra).
3. Enviar capturas de tela das telas principais da Base44, ou quadros extraídos da gravação `Gravação de Tela 2026-12-19 184228.mp4`.
4. Decidir, ao menos para a Etapa 1: envio de e-mail (provedor), fuso horário padrão e procedimento de ativação de personal.
5. Confirmar a ordem de implementação (`AGENTS` §11 ou requisito §22) e se calendário e histórico do aluno fazem parte do escopo inicial (P5 e P6).
6. Decidir se o `AGENTS-gVIANAym.md` deve ser renomeado para `AGENTS.md` (P4).

**Não será iniciada nenhuma implementação até a autorização explícita.**

---

## Anexo — Escopo verificado nesta sessão

- Leitura integral de `AGENTS-gVIANAym.md` e `gVIANAym-requisitos-para-Claude-Code.md`.
- Comparação das cópias em `Downloads` com as da pasta de trabalho (idênticas).
- Busca de arquivos e conteúdo por `gVIANAym`, `Base44`, `AGENTS.md` e variações, em `Documents`, `Downloads` e `Desktop`.
- Inspeção de metadados da gravação de tela de 2026-12-19 (apenas tamanho e data, sem leitura de conteúdo).
- Nenhuma execução de testes, build ou aplicação, porque não há código.
- Nenhum arquivo existente foi alterado, apagado ou movido.
- Único arquivo criado: este relatório.
