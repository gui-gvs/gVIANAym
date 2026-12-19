# ADR-0005: shadcn/ui com base Radix

- **Estado:** Aceita
- **Data:** 2026-12-19
- **Origem:** `ARQUITETURA-proposta-gVIANAym.md` §2.1 e §2.2; `ARQUITETURA.md` §2.

## Contexto

O projeto precisa de componentes acessíveis (foco, teclado, leitores de tela) e de identidade RED CORE própria, sem brigar com um tema pronto.

## Decisão

- Usar **shadcn/ui** com **base Radix UI**. O código dos componentes fica no repositório, em `src/ui/components/`, e não em um pacote externo.
- Aliases configurados em `components.json`: `@/ui/components`, `@/shared/lib/utils` (função `cn`).
- Tema por variáveis CSS (`globals.css`), usando os tokens da ADR-0003.
- Componentes instalados nesta etapa: `button`, `card`, `badge`. Os demais entram conforme a necessidade de cada tela.
- Estados de carregamento, vazio e erro são componentes próprios em `src/ui/patterns/state-message.tsx`, porque não fazem parte do shadcn.

## Consequências

- Os componentes podem ser alterados livremente para a identidade RED CORE.
- Atualizações do shadcn não são automáticas: cada mudança precisa ser revisada no diff.
- O `components.json` foi escrito manualmente, porque o assistente interativo de preset não roda em terminal sem entrada. A configuração equivale à base Radix com variáveis CSS.

## Alternativas consideradas

- Mantine ou MUI com tema próprio: mais peso e tema mais difícil de adaptar ao RED CORE.
