# ADR-0004: Idioma do código e da interface

- **Estado:** Proposta (aplicada provisoriamente; aguarda confirmação do responsável)
- **Data:** 2026-12-19
- **Origem:** `ARQUITETURA.md` D-010 e pendência 5 da `PROGRESSO.md` (bloqueia a Etapa 1).

## Contexto

O responsável e a interface são em português. Identificadores de código têm convenção mais estável em inglês, e as bibliotecas usadas (Next.js, Drizzle, Zod, shadcn) também.

## Decisão proposta

- **Identificadores** (arquivos, funções, tipos, tabelas, colunas, rotas de API técnicas): inglês. Exemplo: `src/modules/relationships/`.
- **Interface, mensagens ao usuário, documentação e comentários de regra de negócio:** português (pt-BR).
- **Nomes de domínio** seguem o termo do requisito, traduzidos para inglês nos identificadores (ex.: "Vínculos" → `relationships`, "Programação" → `scheduling`).

Esta ADR foi aplicada na Etapa 0 porque a estrutura de pastas precisava existir. Se o responsável preferir outra regra, as pastas e identificadores devem ser renomeados antes da Etapa 1.

## Consequências

- Mensagens de erro para o usuário (`AppError`) são em português; os códigos (`VALIDATION_ERROR`, etc.) são em inglês.
- Rotas de API técnicas usam nomes em inglês (`/api/v1/health`).

## Alternativas consideradas

- Tudo em português: mais coerente com o domínio, mas nomes de biblioteca e padrões técnicos ficam misturados.
