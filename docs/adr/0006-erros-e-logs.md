# ADR-0006: Formato único de erro e logs sem dados pessoais

- **Estado:** Aceita
- **Data:** 2026-12-19
- **Origem:** `ARQUITETURA.md` §4.3 (padrões transversais) e `AGENTS-gVIANAym.md` §7 (segurança).

## Contexto

Erros precisam ser úteis ao usuário sem vazar detalhes internos. Logs não podem registrar CPF, senhas, e-mails, nem o conteúdo de mensagens.

## Decisão

- **Erros de aplicação:** `AppError` com código (`VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `INTERNAL_ERROR`), mensagem segura e lista de campos. O status HTTP é derivado do código.
- **Formato de resposta:** `{ "error": { "code", "message", "fields"? } }`.
- **Erro inesperado:** vira `500` com mensagem genérica. A mensagem e a causa originais nunca vão ao cliente.
- **Route Handlers** são envolvidos por `withErrorHandling` (`src/shared/http/route-handler.ts`).
- **Logs:** `logger` aceita apenas `event` e `code`. Não aceita objetos livres, o que impede registrar dados pessoais por descuido.
- **Validação:** `parseOrThrow` valida com Zod e converte o erro para `AppError` com os campos inválidos.
- **Configuração:** variáveis de ambiente são validadas na leitura. Mensagens de erro citam apenas os nomes das variáveis, nunca os valores.

## Consequências

- Todo erro da API tem o mesmo formato, o que simplifica o tratamento na interface.
- Testes verificam que nenhum detalhe interno aparece na resposta (`tests/unit/app-error.test.ts`, `tests/unit/route-handler.test.ts`).
- Auditoria de eventos sensíveis (ARQUITETURA §4.3) será um módulo próprio (`audit`), separado destes logs técnicos.

## Alternativas consideradas

- Logger genérico com objeto livre: mais flexível, mas facilita vazamento de dados pessoais.
