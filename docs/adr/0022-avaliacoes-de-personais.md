# ADR-0022: Avaliações de personais

- **Status:** aceita (regra de vínculo prévio definida pelo responsável em 2026-12-21)
- **Data:** 2026-12-22
- **Etapa:** 9 (avaliações de personais)

## 1. Contexto

REQUISITOS §16 pede que o aluno avalie o personal com nota e comentário, que as avaliações sejam públicas e que o personal possa responder. A recomendação de restringir avaliações a alunos com vínculo estava pendente (ARQUITETURA §10, REQUISITOS §21). Moderação, denúncia, edição e remoção também estavam em aberto.

## 2. Decisões

### 2.1 Quem pode avaliar
- Aluno que **teve vínculo com o personal**, ativo ou já encerrado. Regra aprovada pelo responsável em 2026-12-21.
- O personal não avalia a si mesmo (`FORBIDDEN`).
- Aluno sem vínculo com o personal recebe `FORBIDDEN` com mensagem explicando a regra.
- Bloqueio não impede a avaliação. Não está previsto nos requisitos e não é mensagem nem conexão. Registrado como pendência para confirmação.

### 2.2 Limite de avaliações
- **Uma avaliação por par aluno-personal**, sem limite de tempo. Para mudar a avaliação, o aluno edita a existente; criar outra retorna `CONFLICT`.
- A remoção pelo aluno é lógica (`removedAt`). O par continua ocupado, então o aluno não consegue avaliar de novo depois de remover. Isso evita contornar o limite removendo e repetindo. Se o responsável preferir permitir nova avaliação após remoção, a regra muda para um índice único parcial.

### 2.3 Edição, remoção e resposta
- Só o autor edita (nota e comentário) ou remove a avaliação. Outro usuário recebe `NOT_FOUND`.
- Só o personal avaliado responde. A resposta é única; responder de novo substitui a anterior, com data nova.
- O personal **não** remove avaliações. Moderação e denúncia dependem de regra ainda não definida (pendência).

### 2.4 Exibição pública
- Qualquer usuário autenticado lê as avaliações públicas e o resumo (média e quantidade).
- O nome do aluno aparece como **iniciais** (por exemplo, "U. A."), seguindo a regra de iniciais no lugar de foto (§2.1 do requisito e ARQUITETURA). Assim o perfil público não expõe o nome completo.
- Avaliações removidas somem da listagem, mas continuam no banco.

## 3. Pendências
- Moderação: denúncia, ocultação pelo personal e remoção pela equipe.
- Permitir nova avaliação depois de remoção (hoje: não permitido).
- Bloqueado pode ou não avaliar (hoje: pode).
- Avaliações de personal que deixou de estar habilitado (sem regra definida).

## 4. Verificação
- `tests/integration/reviews.test.ts`: 7 testes cobrindo vínculo ativo e encerrado, aluno sem vínculo, limite de uma avaliação por par, autoria na edição e na remoção, resposta restrita ao personal, personal que avalia a si mesmo e restrição de nota no banco.
