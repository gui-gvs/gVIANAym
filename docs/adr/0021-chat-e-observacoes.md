# ADR-0021: Chat e observações

- **Status:** aceita (decisões de acesso ao histórico definidas pelo responsável em 2026-12-21)
- **Data:** 2026-12-22
- **Etapa:** 8 (chat e comunicados)

## 1. Contexto

REQUISITOS §15.1 pede chat somente de texto, com histórico, e bloqueio que impede novas mensagens. A regra de acesso ao histórico após o encerramento do vínculo estava pendente (ARQUITETURA §10, REQUISITOS §21). O responsável decidiu: preservar o histórico, mas impedir novas mensagens entre personal e aluno após o encerramento. §18, regra 7, exige que o encerramento revogue o acesso do personal.

## 2. Decisões

### 2.1 Histórico
- Mensagens ficam guardadas por par personal-aluno. Encerrar o vínculo não apaga nada.
- **Aluno** continua lendo o histórico com um personal com quem já teve vínculo, ativo ou encerrado. É o histórico dele.
- **Personal** lê o histórico somente com vínculo ativo. Depois do encerramento, o acesso dele é removido, em linha com §18, regra 7 e §15.1 ("sem reabrir o acesso do personal aos dados do aluno").

### 2.2 Envio de mensagens
- Exige vínculo ativo **e** ausência de bloqueio ativo do personal sobre o aluno.
- Vínculo encerrado: `FORBIDDEN` com mensagem explicando que o histórico continua disponível.
- Bloqueio: `FORBIDDEN` nos dois sentidos. Interpretação conservadora de §18, regra 9 ("bloqueio impede novas conexões e mensagens"), que não distingue quem enviou. Registrado para confirmação.
- Quem nunca teve vínculo com o personal recebe `NOT_FOUND`.

### 2.3 Entrega
- Atualização periódica (10 s) enquanto a tela está aberta. Entrega em tempo real fica pendente (ARQUITETURA §10, "forma de entrega das mensagens"); a escolha mínima atende o requisito sem infraestrutura adicional.
- Histórico limitado às últimas 200 mensagens por leitura. Paginação antiga fica como melhoria pendente.

### 2.4 Observações e avisos
- Só o personal autor cria, altera e arquiva. Outro personal, mesmo com vínculo ativo, não vê as observações de quem não é o autor.
- Visibilidade por anotação: `private` (só o personal) ou `student` (o aluno também lê).
- Anotações `student` continuam disponíveis para o aluno depois do encerramento do vínculo, porque foram destinadas a ele. Anotações `private` deixam de ser lidas pelo personal após o encerramento.
- Arquivamento é lógico (`archivedAt`); nada é apagado.
- Tipos: `observation` (observação) e `notice` (aviso sobre alteração de treino ou recomendação individual).

### 2.5 Comunicados de grupo
- Continuam na área do grupo (Etapa 6). Esta etapa não altera essa regra.

## 3. Pendências
- Entrega em tempo real (hoje: atualização periódica).
- Paginação do histórico de mensagens.
- Confirmar se o bloqueio impede também o envio do personal ao aluno (hoje sim).
- Notificação de nova mensagem depende do canal de notificação (pendente desde a Etapa 6).
- Moderação e denúncia de mensagens: não definidas pelos requisitos.

## 4. Verificação
- `tests/integration/messaging.test.ts`: 8 testes cobrindo troca de mensagens, envio sem vínculo, bloqueio, encerramento de vínculo com histórico preservado, leitura de aluno sem vínculo, visibilidade de observações, acesso após o encerramento e restrição ao autor.
