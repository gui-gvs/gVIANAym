# ADR-0015: Vínculos personal-aluno, bloqueio e ativação de personal

- **Status:** aceita, com decisões marcadas como "a confirmar" (ver seção 4)
- **Data:** 2026-12-22
- **Etapa:** 2 (papéis e vínculos)

## 1. Contexto

REQUISITOS §3, §6, §7 e §18 definem o vínculo entre personal e aluno: código de conexão de uso único com validade de 24 horas, no máximo dois personais ativos por aluno, um vínculo ativo por par, encerramento por qualquer lado, bloqueio que impede novas conexões e mensagens, e histórico separado por vínculo. A função de personal não é escolhida no cadastro e depende de ativação pelo responsável. O procedimento de ativação ainda não estava definido (REQUISITOS §21).

## 2. Decisões

### 2.1 Modelo

- `trainers`: uma linha por personal habilitado, com `activated_at` e `activated_by` (rótulo do procedimento, sem dados pessoais).
- `relationships`: cada conexão cria uma linha. Um índice parcial único impede dois vínculos **ativos** com o mesmo par. Encerrar preenche `ended_at` e `ended_by` (`trainer` ou `student`). Uma nova conexão após o encerramento é uma linha nova, o que separa o histórico de cada período (REQUISITOS §6.2).
- `connection_codes`: guarda apenas o HMAC do código (chave derivada de `APP_SECRET`). O uso é atômico: o `UPDATE` só marca o código como usado se ele ainda estiver livre e dentro do prazo.
- `blocks`: uma linha por bloqueio. Desbloquear preenche `unblocked_at`, preservando o histórico.

### 2.2 Ativação de personal

Não há rota pública. O procedimento é `npm run ops:ativar-personal -- <e-mail>`, executado por quem tem acesso ao banco. A conta precisa existir, ter o e-mail confirmado e estar ativa. O comando é idempotente. Isso atende ao requisito de procedimento "seguro e controlado" sem criar painel administrativo, que está fora do escopo inicial (REQUISITOS §3.5).

### 2.3 Limite de dois personais

A verificação do limite e a criação do vínculo acontecem na mesma transação, com a linha do aluno travada (`SELECT ... FOR UPDATE`). Dois resgates simultâneos de códigos diferentes para o mesmo aluno não podem ultrapassar o limite. Há teste de corrida para o mesmo código.

### 2.4 Tentativas de resgate

Resgates com código inválido contam no mesmo mecanismo de limite de tentativas do login (ADR-0013), chaveado pelo aluno. Após cinco falhas em 15 minutos, o resgate fica bloqueado por 15 minutos. Isso impede enumeração de códigos. Código inexistente, expirado, já usado, de si mesmo ou de personal que bloqueou o aluno recebem a **mesma** mensagem, sem revelar o motivo.

### 2.5 Autorização

Políticas centralizadas em `src/authorization/policies.ts`: `requireTrainer`, `assertTrainerCanAccessStudent` e `isBlockedBy`. Acesso a dados de outra pessoa que não existe para o ator responde `NOT_FOUND`, não `FORBIDDEN`, para não revelar existência.

## 3. Decisões tomadas sem aprovação explícita (a confirmar)

1. **Bloqueio não encerra vínculo ativo.** Os requisitos dizem que o bloqueio impede novas conexões e mensagens, e não mencionam encerramento. Mantido conservador: o bloqueio atua só sobre conexões novas e mensagens. Se o responsável quiser que bloquear também encerre o acesso do personal aos dados do aluno, a mudança é localizada em `blockStudent`.
2. **Bloqueio pode ser aplicado a qualquer aluno existente**, mesmo sem vínculo atual, para impedir uma conexão futura.
3. **Código válido por 24 horas**, gerado sem limite de quantidade por personal.
4. **Identificação mostrada ao aluno:** nome completo e nome de usuário do personal.

## 4. Consequências

- Encerrar um vínculo não apaga nenhum dado (REQUISITOS §6.2). Os dados que o aluno registrou continuam pertencendo a ele.
- Quando a Etapa 4 (treinos) existir, a leitura de treinos precisará usar `assertTrainerCanAccessStudent`, e a edição precisará checar autoria.
- Pendências: limite de tentativas por IP (ADR-0013), regra de bloqueio iniciado pelo aluno (REQUISITOS §7), regra de acesso ao chat após encerramento (Etapa 8).

## 5. Verificação

- `tests/integration/relationships.test.ts`: 31 testes com PostgreSQL real, incluindo limite de dois personais, unicidade de código, expiração, resgate simultâneo, bloqueio, encerramento e matriz de permissões.
- `tests/unit/relationship-rules.test.ts`: formato e normalização do código.
- Fluxo HTTP com o servidor de desenvolvimento e o PostgreSQL local: 20 verificações.
