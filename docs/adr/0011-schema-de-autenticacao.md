# ADR-0011: Schema de autenticação e garantias de integridade

- **Estado:** Aceita
- **Data:** 2026-12-21
- **Origem:** revisão do schema de `c5073af` pedida pelo responsável; `AGENTS-gVIANAym.md` §6 e §7; `docs/adr/0008`.

## Contexto

O primeiro schema de autenticação tinha defeitos que permitiriam dados inconsistentes:

- `verification_codes.attempts` era `varchar(1)`, e não podia ser comparado nem limitado com segurança.
- `user_roles_pk` era um índice único, e não uma chave primária. Isso não impedia `NULL` nem era reconhecido como chave pelo banco.
- Os índices únicos de username e e-mail não aplicavam `lower()`. Assim, "Ana" e "ana" podiam coexistir.
- `profiles.accessibility` era `text` guardando JSON, sem validação no banco.
- Não havia garantia de que uma conta pendente de exclusão tivesse a data do pedido.

## Decisão

- `attempts` é `integer NOT NULL DEFAULT 0`, com `CHECK (attempts >= 0)`. O limite de cinco tentativas (ADR-0008) é aplicado pela aplicação, dentro de transação.
- `user_roles` tem `PRIMARY KEY (user_id, role)`.
- E-mail e username têm índice único sobre `lower(...)`. Além disso, `CHECK` exige e-mail em minúsculas e username no formato `^[a-z0-9_.]{3,30}$`. Assim, a normalização vale mesmo para escritas fora da aplicação.
- `profiles.accessibility` é `jsonb NOT NULL DEFAULT '{}'`.
- `CHECK users_deletion_consistency`: uma conta fora de `active` exige `deletion_requested_at`.
- `CHECK verification_codes_target_normalized`: e-mail de destino em minúsculas.
- Migração inicial: `src/db/migrations/0000_init_auth.sql`, gerada a partir do schema. Como o banco ainda não tem dados de produção, não há backup a fazer antes desta migração. Esta regra precisa ser repetida nas próximas migrações que alterem dados.

## Consequências

- Violações de integridade falham no banco, mesmo que a aplicação tenha um erro.
- Testes de integração verificam cada `CHECK` e índice (`tests/integration/schema.test.ts`).
- Qualquer alteração futura de schema passa por `drizzle-kit generate` e fica versionada em `src/db/migrations/`.

## Alternativas consideradas

- Manter `varchar` e validar só na aplicação: rejeitada, porque a regra de integridade deve estar no banco (AGENTS §7).
- Extensão `citext` para e-mail e username: rejeitada por ser mais uma dependência de extensão do PostgreSQL. Índices sobre `lower()` atendem ao mesmo fim.
