# ADR-0020: Metas e evolução

- **Status:** aceita
- **Data:** 2026-12-22
- **Etapa:** 7 (metas e evolução)

## 1. Contexto

REQUISITOS §13 define metas pessoais (criadas pelo aluno, compartilhadas seletivamente) e metas do personal (criadas para o aluno, acompanháveis pelos dois, respeitando permissões). REQUISITOS §14 define registro de peso, altura e medidas, histórico e gráficos. §18 define as regras de acesso.

## 2. Decisões

### 2.1 Metas pessoais
- Criadas, alteradas e removidas só pelo aluno dono. Não há remoção nesta versão (cancelar é o status `cancelled`).
- `sharedWithTrainers` é um booleano por meta. Quando verdadeiro, **todos** os personais com vínculo ativo veem a meta. Compartilhamento por personal específico fica para uma versão futura, registrado como pendência (o requisito diz "com seus personais", sem detalhar).
- Sem vínculo ativo, o personal não vê a meta, mesmo que ela esteja compartilhada.

### 2.2 Metas do personal
- Criadas por um personal com vínculo ativo com o aluno.
- O **aluno sempre vê** as metas que lhe foram atribuídas: são dados dele, e o encerramento do vínculo não as apaga.
- O personal criador altera todos os campos. Outro personal com vínculo ativo com o mesmo aluno lê, sem editar (REQUISITOS §18, regra 4). Sem vínculo, recebe `NOT_FOUND`.
- Campo **responsável** (`student` ou `trainer`): decide quem atualiza progresso e status. O personal criador sempre pode atualizar. Se o responsável for o aluno, ele altera progresso e status; caso contrário, recebe `FORBIDDEN`.

### 2.3 Regras comuns
- `progress` é inteiro de 0 a 100. Meta `achieved` tem progresso 100: ao concluir sem informar progresso, o sistema define 100. Ao informar progresso abaixo de 100 numa meta concluída, o status volta a "em andamento".
- Prazo não pode ser anterior ao início (validado no contrato e no serviço).
- A regra completa de quem altera cada campo está em `src/modules/goals/service.ts` (`updateGoal`).

### 2.4 Evolução
- O aluno registra, altera e remove as próprias medidas, quando quiser (sem limite por dia). A remoção é permanente, porque é dado que o próprio aluno digitou; a auditoria de exclusões entra na Etapa 11.
- Cada registro exige pelo menos um valor. Faixas de valores são checadas no contrato e no banco.
- O personal lê as medidas somente com vínculo ativo. Encerrar o vínculo não apaga nada (REQUISITOS §14).
- Não há campo de último acesso nem status online (REQUISITOS §14).

### 2.5 Gráficos
- Gráficos com recharts, a partir dos registros reais. Peso e cintura (quando houver ao menos dois pontos). Demais medidas aparecem no histórico.

## 3. Pendências
- Compartilhamento de meta pessoal por personal específico (hoje: todos os personais com vínculo ativo).
- Regras de exclusão de metas (hoje: não há exclusão; cancelar).
- Notificação ao personal quando o aluno concluir uma meta (depende do canal de notificação, pendente na Etapa 6).

## 4. Verificação
- `tests/integration/goals.test.ts`: 11 testes cobrindo compartilhamento, responsabilidade, leitura por outro personal, encerramento de vínculo, medidas do aluno, validação de medidas e isolamento entre usuários.
