# ADR-0002: Arquitetura em camadas e módulos por domínio

- **Estado:** Aceita
- **Data:** 2026-12-19
- **Origem:** `ARQUITETURA.md` §4.2 e §6 (D-004); `AGENTS-gVIANAym.md` §7.

## Contexto

As regras de permissão e de histórico são o ponto mais sensível do sistema. Elas não podem ficar espalhadas pelas rotas nem depender da interface.

## Decisão

- **Dependências no sentido único:** interface → Route Handlers → serviços → repositórios → banco.
- **Route Handlers** validam a entrada, identificam o usuário e chamam serviços. Não contêm regra de negócio.
- **Serviços** recebem o `Actor` autenticado e chamam a autorização antes de cada operação.
- **Autorização** fica em `src/authorization/`, com funções explícitas e testadas.
- **Módulos por domínio** em `src/modules/<domínio>/`. Cada um terá `service.ts`, `rules.ts`, `schemas.ts`, `repository.ts`, `policy.ts` e `tests/`, conforme cada etapa.
- **Módulos não importam repositórios uns dos outros.** A comunicação é por serviço ou evento.
- **`src/ui/` não importa de `src/modules/`.**
- **Banco:** `src/db/client.ts` é o único ponto de criação da conexão.

Nesta etapa, os 18 módulos existem apenas como marcadores (`status: "planned"`, com a etapa prevista). Nenhuma regra de negócio foi implementada.

## Consequências

- Cada regra fica em um lugar, e os testes de permissão cobrem esse lugar.
- Fica mais fácil extrair a API para um app nativo no futuro, porque as regras ficam nos serviços.
- Há mais arquivos do que em um projeto simples. Isso é intencional.

## Alternativas consideradas

- Lógica dentro das rotas: mais rápido no início, mas espalha permissões e dificulta testes.
- API separada (NestJS): ver ADR-0001.
