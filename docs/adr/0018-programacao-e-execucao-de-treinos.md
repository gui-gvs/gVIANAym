# ADR-0018: Programação, execução e status de treinos

- **Status:** aceita para a regra de datas, a confirmar pelo responsável (ver seção 4)
- **Data:** 2026-12-21
- **Etapa:** 5 (programação e execução)

## 1. Contexto

REQUISITOS §10 define dois tipos de programação e o status "pendente" e "não realizado". Deixa em aberto o fuso, o horário da transição e o tratamento de treinos que atravessam a meia-noite (REQUISITOS §21; PROGRESSO 6.2 #7). REQUISITOS §11 define execução pelo aluno, com cronômetro que pausa, cargas por exercício ou por série, e o personal vê os dados só depois da finalização.

## 2. Decisões

### 2.1 Fuso e calendário

Todas as datas de programação usam o calendário de `America/Sao_Paulo` (ADR-0017, seção 2.7). A virada do dia acontece à meia-noite de Brasília, não em UTC. Testes unitários cobrem essa fronteira.

### 2.2 Regra de datas (provisória)

- **Período fixo:** o treino abre na data inicial. A data programada é o último dia do período. Fica pendente até essa data e vira "não realizado" a partir do dia seguinte.
- **Início flexível:** o aluno escolhe um dia dentro da janela de 7 dias, uma única vez. A data programada é o dia escolhido. Se não escolher, a data programada é o último dia da janela.
- **Não realizado:** atribuição programada cuja data já passou e que não foi iniciada vira `not_done`. A transição é feita na leitura (lista e início), de forma idempotente. Uma execução iniciada nunca vira "não realizado".
- **Reabertura:** só o personal reabre (REQUISITOS §10.1). No período fixo informa-se nova data final, a partir de hoje. No início flexível a janela é recalculada a partir de hoje e o aluno escolhe o dia de novo.

Esta regra resolve o que o requisito deixa aberto, mas não foi confirmada pelo responsável. Se ele definir outra regra (por exemplo, uma tolerância de horas ou um horário fixo de virada), a mudança fica restrita a `src/modules/workouts/schedule.ts` e aos testes unitários.

### 2.3 Execução

- O aluno inicia só com o treino pendente e programado. Antes da data, responde-se "ainda não está disponível". Depois, "o prazo terminou".
- O cronômetro é do servidor. Pausar congela o tempo e retomar soma a pausa ao total. Finalizar fixa a duração efetiva (sem as pausas). O cliente só exibe o valor, avançando localmente enquanto roda.
- Cargas: uma geral por exercício (série 0) ou uma por série (1 a N). Podem ser atualizadas durante a execução, não depois de finalizar.
- Finalizar muda o treino para realizado e congela o registro. Não há nova execução.
- O personal só vê a execução depois da finalização. Enquanto o aluno treina, ele vê apenas o estado "em andamento".
- Cada atribuição tem uma execução (restrição única). Como "não realizado" nunca foi iniciado, a reabertura não gera segunda execução.

### 2.4 Estados gravados e derivados

Gravados: `scheduled`, `in_progress`, `completed`, `not_done`. Derivados da data: `awaiting_start_choice`, `pending` (programado com data já alcançada). A tela mostra o derivado; o banco guarda só o que muda por ação ou pela transição.

## 3. Consequências

- Sem job agendado: a transição depende de uma leitura. Enquanto ninguém consultar, o registro pode ficar `scheduled` mesmo depois do prazo, mas a exibição já mostra "não realizado" e a ação de iniciar é recusada. Um job de conciliação pode ser acrescentado depois, sem mudar regras.
- A tabela de execuções guarda a duração calculada no servidor, então relatórios futuros não dependem do relógio do cliente.

## 4. Pendências

- Confirmação da regra de datas (seção 2.2) pelo responsável, em particular a data programada do período fixo.
- Atribuição a grupos e aulas (Etapa 6).
- Modelo de presença e frequência (REQUISITOS §21, "regras detalhadas de presença").

## 5. Verificação

- Testes unitários de programação e cronômetro (`tests/unit/workout-schedule.test.ts`, 9 testes): datas, escolha de início, fronteira de Brasília e pausas.
- Testes de integração de execução (`tests/integration/execution.test.ts`, 12 testes): cronômetro, cargas, finalização, visibilidade do personal, trava de edição, não realizado, reabertura e início flexível.
