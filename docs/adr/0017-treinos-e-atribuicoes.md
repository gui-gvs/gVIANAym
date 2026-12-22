# ADR-0017: Treinos, atribuições por cópia e duplicação

- **Status:** aceita
- **Data:** 2026-12-21
- **Etapa:** 4 (criação, edição e atribuição de treinos)

## 1. Contexto

REQUISITOS §9 define treinos editáveis, duplicação com sufixo sequencial, reutilização e atribuição. §9.2 pede que alterações em um treino já atribuído atualizem a versão do aluno, mas também que registros antigos e execuções passadas não sejam reescritos. Essas duas exigências se contradizem quando a cópia é compartilhada. A orientação técnica do próprio requisito sugere versionamento ou snapshots.

## 2. Decisões

### 2.1 Decisões do responsável (2026-12-21)

1. **Snapshot por atribuição.** Cada atribuição copia o modelo naquele momento. Alterações posteriores no modelo não modificam atribuições existentes.
2. **Reutilização.** O mesmo treino pode ser atribuído ao mesmo aluno várias vezes, inclusive em datas diferentes. Cada atribuição tem identificador, estado e registros próprios.

**Desvio em relação a REQUISITOS §9.2, primeiro item.** O requisito diz que alterações "atualizam a versão atual do treino do aluno". A decisão 1 substitui essa regra: o aluno recebe o conteúdo que foi atribuído. Essa é uma decisão de produto do responsável e fica registrada aqui. Se o requisito precisar voltar ao texto original, esta ADR deve ser revista.

### 2.2 Modelo

- `workouts`: modelo editável, com autor (`trainer_id`), nome, observações e situação (`active` ou `archived`).
- `workout_items`: exercícios do modelo em ordem, referenciando a biblioteca. A referência tem `RESTRICT`, pois exercícios são arquivados, não apagados.
- `workout_assignments`: uma linha por atribuição, com `workout_name` (snapshot), tipo de programação, período, início escolhido (início flexível) e estado. O estado usa os valores da Etapa 5.
- `workout_assignment_items`: cópia imutável dos exercícios, com nome, grupo, séries, repetições, descanso, carga e observação. Se o exercício de origem for arquivado, a cópia permanece.

O modelo não guarda histórico de versões. Quem preserva o conteúdo entregue é a atribuição, pela cópia. Isso atende §9.2 sem uma tabela de versões que nenhuma tela usaria agora.

### 2.3 Permissões

- Treino é visível só ao autor. Outro personal recebe `NOT_FOUND`, sem revelar que o treino existe.
- Editar e arquivar exigem autoria. Não há edição por outro personal.
- Atribuir exige vínculo ativo com o aluno (`NOT_FOUND` caso contrário) e aluno não bloqueado.
- O aluno vê todas as suas atribuições, de todos os personais. Se o vínculo for encerrado, o personal perde acesso às atribuições desse aluno, mas o aluno mantém as suas.

### 2.4 Bloqueio e atribuição

REQUISITOS §7 lista novas conexões e mensagens. Atribuir não está na lista. Adotou-se a leitura conservadora: aluno bloqueado não recebe nova atribuição (`FORBIDDEN`). Desbloquear reabilita. Isso deve ser confirmado pelo responsável (PROGRESSO, seção 6.9).

### 2.5 Edição durante execução

Enquanto uma atribuição estiver em `in_progress`, o modelo não pode ser editado nem arquivado (`CONFLICT`). O estado é gravado pela Etapa 5. Mesmo sem essa trava, a cópia protege o histórico; a trava evita que o personal confunda o aluno durante a sessão.

### 2.6 Duplicação

O clone recebe o nome original seguido de " clone N", onde N é o maior número já usado para aquele nome base, mais um. Arquivar um clone não libera o número. A numeração é feita sob trava do personal, então duplicações simultâneas não repetem números. Nome com mais de 120 caracteres é recusado em vez de truncado.

### 2.7 Programação

- Período fixo: data inicial e final.
- Início flexível: a janela tem 7 dias a partir da data inicial informada. O aluno escolhe o início dentro da janela (Etapa 5).
- Data inicial não pode estar no passado no calendário de `America/Sao_Paulo`. Esse é o fuso adotado para datas de programação. A regra de transição para "não realizado" (PROGRESSO, 6.2 #7) continua pendente para a Etapa 5.

### 2.8 Excluir é arquivar

Treinos arquivados deixam de aceitar edição e novas atribuições. As atribuições existentes continuam com a cópia.

## 3. Pendências

- Atribuição a grupos (Etapa 6).
- Regra de transição para "não realizado" e tratamento de treinos que atravessam meia-noite (Etapa 5).
- Confirmação da regra de bloqueio para atribuições (seção 2.4).

## 4. Verificação

15 testes de integração (`tests/integration/workouts.test.ts`): criação e visibilidade, edição, arquivamento, trava de execução, duplicação e numeração, snapshot, reatribuição, janela flexível, regras de data, vínculo e bloqueio, treino vazio, término de vínculo, dois personais.
