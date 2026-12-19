# ADR-0003: Tokens RED CORE e tema escuro

- **Estado:** Aceita (paleta e tema escuro). Tons intermediários são **provisórios**.
- **Data:** 2026-12-19
- **Origem:** `AGENTS-gVIANAym.md` §3; `gVIANAym-requisitos-para-Claude-Code.md` §2.1; `ARQUITETURA.md` D-011.

## Contexto

A identidade visual deve reproduzir o protótipo Base44 com a paleta RED CORE, sem inventar outra identidade. O tema escuro é o padrão, e não há tema claro na primeira versão.

## Decisão

- **Paleta oficial:** preto `#151515`, vermelho `#D71920`, branco `#FFFFFF`. Proporção de referência: 60% / 25% / 15%.
- **Fonte de verdade:** variáveis `--rc-*` em `src/app/globals.css`, espelhadas em `src/ui/theme/tokens.ts`. O teste `tests/unit/theme-tokens.test.ts` falha se elas divergirem.
- **Vermelho** é o primário, o anel de foco e a série principal dos gráficos.
- **Tons de cartão, borda, secundário e texto apagado** são derivados do branco com transparência. Eles são **provisórios**: a arquitetura pede a extração dos valores da Base44 (pendência visual, `ARQUITETURA.md` §8).
- **Tipografia** é a do sistema, também provisória, até a extração da Base44.
- **Sem tema claro** na primeira versão.

## Consequências

- Qualquer mudança de cor precisa atualizar `globals.css` e `tokens.ts` juntos; o teste obriga isso.
- Quando a Base44 for analisada, bastará trocar os valores derivados em `globals.css`, sem mudar componentes.
- Comparação visual com o protótipo ainda não foi feita (sem capturas de tela da Base44).

## Alternativas consideradas

- Tema claro e escuro desde o início: aumenta o escopo sem aprovação.
- Biblioteca de tema pronta: ver ADR-0005.
