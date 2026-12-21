# ADR-0010: AGENTS.md como arquivo-ponte versionado

- **Estado:** Aceita
- **Data:** 2026-12-21
- **Origem:** revisão pedida pelo responsável sobre a divergência entre ADR-0007, `AGENTS.md` e `AGENTS-gVIANAym.md`. Substitui a ADR-0007.

## Contexto

Havia três fontes com instruções sobre o mesmo assunto:

1. `AGENTS-gVIANAym.md`: regras permanentes de produto e engenharia (documento mestre das diretrizes).
2. `AGENTS.md`: arquivo gerado pelo `next dev` e `next build` com o bloco de regras do Next.js 16 (ler `node_modules/next/dist/docs/` antes de escrever código Next). O Next recria o bloco a cada execução.
3. ADR-0007, que dizia que o `AGENTS.md` não devia ser versionado como fonte permanente.

Versionar o `AGENTS.md` sem uma regra clara criava ambiguidade: um agente poderia tomar o arquivo do Next como a fonte das regras do produto.

## Decisão

- **`AGENTS-gVIANAym.md` continua sendo a única fonte das regras de produto e engenharia.** Nenhum requisito ou regra foi alterado.
- **`AGENTS.md` é versionado como arquivo-ponte.** Ele contém o bloco do Next.js, sem alterações, e uma seção que aponta para `AGENTS-gVIANAym.md`, `gVIANAym-requisitos-para-Claude-Code.md` e os documentos de arquitetura.
- **Os blocos marcados com `BEGIN:nextjs-agent-*` / `END:nextjs-agent-*` são mantidos como estão.** Eles são regenerados pelo Next; a seção do projeto fica fora deles e não é alterada pelo Next.
- **Em caso de conflito**, vale `AGENTS-gVIANAym.md` para produto e engenharia, e a documentação do Next para o framework. Conflitos de produto são registrados e levados ao responsável (regra já existente em `AGENTS.md`).
- A ADR-0007 fica com o estado "Substituída por ADR-0010", conforme a convenção de `docs/adr/README.md`.

## Consequências

- Um agente que lê só `AGENTS.md` chega às regras do projeto e às do Next.
- Se o Next alterar o bloco gerado, o diff aparece como mudança no arquivo; isso é esperado e deve ser commitado junto com a alteração que o causou.
- Pendência 17 do `PROGRESSO.md` (renomear as diretrizes) fica resolvida: não será renomeado, e as duas referências convivem por este arquivo-ponte.

## Alternativas consideradas

- Renomear `AGENTS-gVIANAym.md` para `AGENTS.md`: exigiria reescrever referências em todos os documentos e apagaria o nome já aprovado. Rejeitada.
- Não versionar `AGENTS.md`: agentes que leem o repositório não receberiam as instruções do Next. Rejeitada.
