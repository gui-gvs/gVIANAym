# ADR-0007: Instruções do Next.js e do projeto

- **Estado:** Substituída por ADR-0010 (o `AGENTS.md` passa a ser versionado como arquivo-ponte)
- **Data:** 2026-12-19
- **Origem:** instruções de continuidade e diagnóstico do repositório

## Contexto

O Next.js gera um `AGENTS.md` local, não versionado, com orientações específicas da versão instalada. O projeto mantém as regras permanentes de produto em `AGENTS-gVIANAym.md`. Um arquivo não deve apagar nem substituir o outro.

## Decisão

Manter o `AGENTS.md` gerado pelo Next.js e acrescentar nele uma indicação explícita para ler `AGENTS-gVIANAym.md` e os documentos oficiais do projeto. As instruções do Next.js complementam as regras do produto. Conflitos de produto ou requisitos pendentes devem ser registrados e submetidos ao responsável; não se devem inventar decisões.

## Consequências

- O `AGENTS.md` é um arquivo local gerado e não deve ser commitado como fonte permanente.
- As regras gVIANAym continuam versionadas em `AGENTS-gVIANAym.md`.
- Antes de escrever código Next.js, consulta-se a documentação correspondente à versão instalada em `node_modules/next/dist/docs/`.
