# ADR-0019: Grupos, aulas compartilhadas e comunicados

- **Status:** aceita
- **Data:** 2026-12-21
- **Etapa:** 6 (grupos e aulas)

## 1. Contexto

REQUISITOS §12 define grupos de alunos, aulas compartilhadas com exercícios diferentes por aluno, e comunicados de grupo com preferência de notificação que não oculta o comunicado. §18 exige que dados de alunos diferentes nunca se misturem em grupos, aulas ou relatórios.

## 2. Decisões

### 2.1 Grupos

- O grupo pertence ao personal que o criou. Outro personal recebe `NOT_FOUND`.
- Membro precisa de vínculo ativo com o personal e não pode estar bloqueado. Quem não atende é recusado (ao adicionar) ou pulado (ao atribuir a grupo), com motivo.
- Participação é registrada com início e fim. Sair ou ser removido preenche o fim e não apaga o histórico. A tabela tem `left_by` (`student` ou `trainer`).
- **Encerrar o vínculo encerra as participações do aluno nos grupos desse personal.** O requisito diz que o encerramento revoga o acesso do personal; manter o aluno em grupo sem vínculo deixaria uma participação sem base. A ação ocorre na mesma transação do encerramento.
- O aluno vê os grupos de que participa e o nome do personal. Não vê a lista de outros membros.
- Grupo arquivado não aceita membros, comunicados nem treinos. "Excluir" arquiva.

### 2.2 Atribuição a grupo

- Um treino atribuído a grupo cria uma atribuição individual para cada membro elegível, todas ligadas a um lote (`assignment_batches`, tipo `group`).
- Membros adicionados depois **não** recebem retroativamente um treino já atribuído ao grupo. A atribuição é um evento datado.
- Cada aluno tem seu registro de execução, como em qualquer atribuição (REQUISITOS §12.1).

### 2.3 Aula compartilhada

- A aula é um lote do tipo `class`, com nome e lista de alunos.
- Cada aluno recebe uma atribuição individual. Quem tem exercícios personalizados recebe a lista própria; os demais recebem o modelo.
- Exercícios personalizados precisam ser visíveis ao personal e não arquivados (mesma regra de treinos, Etapa 4). Personalização só é aceita para alunos da própria aula.
- Regra de tudo ou nada: se um aluno da aula não puder receber o treino (sem vínculo ou bloqueado), nenhuma atribuição da aula é criada.

### 2.4 Comunicados e preferência

- Só o personal dono publica. O aluno lê se for membro ativo; outros recebem `NOT_FOUND`.
- A preferência `notify_announcements` é gravada por membro, com padrão ligado. Ela **não** oculta o comunicado na área do grupo (REQUISITOS §12.3).
- **Canal de notificação não implementado.** Não há e-mail nem push configurado (demo mailbox é o único canal). A preferência fica guardada e vale quando houver canal. Registrado como pendência.

### 2.5 Isolamento de dados

- Listas do personal mostram só alunos com vínculo ativo no momento da consulta.
- Atribuições de lote são individuais, sem campos compartilhados de resultado.

## 3. Pendências

- Canal de notificação de comunicados (e-mail ou push), quando houver provedor (fora do escopo sem provedor configurado).
- Confirmar com o responsável se o aluno pode sair de um grupo sem perder treinos já atribuídos. Hoje ele mantém as atribuições existentes, sem novas.
- Confirmar se membros adicionados depois devem receber treinos já atribuídos ao grupo (hoje não recebem).

## 4. Verificação

- 11 testes de integração (`tests/integration/groups.test.ts`): visibilidade do dono, regras de vínculo e bloqueio, duplicidade, remoção, saída, encerramento de vínculo, comunicado com preferência, grupo arquivado, atribuição a grupo com bloqueado, aula com exercícios personalizados e isolamento, tudo ou nada.
