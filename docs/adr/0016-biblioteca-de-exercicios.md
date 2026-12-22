# ADR-0016: Biblioteca de exercícios (central e particular)

- **Status:** aceita (mídia por upload continua pendente, ver seção 5)
- **Data:** 2026-12-21
- **Etapa:** 3 (bibliotecas)

## 1. Contexto

REQUISITOS §8 define duas bibliotecas: a central, mantida pela equipe, e a particular, criada por cada personal. Um personal só usa exercício particular de outro se o dono autorizar (§8.2). Treinos já criados não podem perder a referência quando um exercício muda ou sai da biblioteca (§9.2). A área de mídia (imagens e vídeos) depende de armazenamento, que ainda não foi definido (PROGRESSO, item 6.2 #6).

## 2. Decisões

### 2.1 Modelo

- `exercises`: `scope` é `central` (sem dono) ou `private` (com `owner_trainer_id`). Uma restrição de tabela garante essa consistência. Campos: nome, descrição, grupo muscular (enum de dez grupos), séries e repetições padrão, descanso, carga sugerida, URL de imagem e de vídeo (somente `https`), `is_demo`, `archived_at`.
- `exercise_authorizations`: concessão do dono a outro personal habilitado. Um índice parcial impede duas concessões ativas para o mesmo par. Revogar preenche `revoked_at`.

### 2.2 Permissões

- Central: qualquer personal habilitado vê. Ninguém altera pela API. A alteração é feita só pelo procedimento operacional (`npm run ops:biblioteca-central`).
- Particular: o dono cria, altera e arquiva. Um personal autorizado vê e usa, mas não altera. Quem não tem visibilidade recebe `NOT_FOUND`. Quem tem visibilidade e tenta alterar recebe `FORBIDDEN`.
- Concessão: só para personal habilitado. Não se concede ao próprio dono nem em duplicidade.

### 2.3 Excluir é arquivar

Exercícios não são apagados. Arquivar tira o exercício das listagens e impede alterações posteriores. Treinos já criados (Etapa 4) continuam apontando para ele. A decisão atende REQUISITOS §9.2.

### 2.4 Conteúdo demonstrativo

A carga inicial (`scripts/ops/dados/biblioteca-central.json`) tem 17 exercícios marcados com `is_demo = true`, sem mídia. A carga é idempotente pelo nome. Antes de publicar, o conteúdo deve ser revisado pelo responsável, pois instruções de execução são conteúdo de saúde.

## 3. Consequências

- Exercício arquivado continua no banco, então a restrição de integridade dos treinos não depende de cópia.
- A concessão não copia o exercício, então alterações do dono valem para quem tem acesso. Quem usa um treino antigo vê a versão atual do exercício. A versão do treino (Etapa 4) deve registrar um instantâneo dos valores usados.

## 4. Verificação

8 testes de integração (`tests/integration/exercises.test.ts`): visibilidade de central e particular, edição só pelo dono, arquivamento, concessão e revogação, personal habilitado obrigatório, aluno sem acesso, filtros e busca.

## 5. Pendências

- Upload de imagem e vídeo: depende de armazenamento (PROGRESSO 6.2 #6). Até lá, apenas URL `https`.
- Conteúdo definitivo da biblioteca central: a carga atual é demonstrativa.
