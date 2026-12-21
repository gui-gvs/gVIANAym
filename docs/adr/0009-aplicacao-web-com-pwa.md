# ADR-0009: Aplicação web com PWA complementar

- **Estado:** Aceita
- **Data:** 2026-12-21
- **Origem:** definição de produto informada pelo responsável; `ARQUITETURA.md` D-017.

## Contexto

O gVIANAym é uma aplicação web. Não haverá aplicativo nativo para Android ou iOS, nem apps separados. O responsável pediu que a arquitetura e as próximas decisões considerem essa definição.

## Decisão

- **Acesso pelo navegador**, com backend e banco de dados centralizados.
- **Interface responsiva.** A experiência do personal é priorizada no desktop; a do aluno, no celular. Ambas funcionam nas duas larguras.
- **PWA como recurso complementar:** o aluno pode instalar o gVIANAym na tela inicial. A instalação não substitui a versão web nem cria uma base de código separada.
- **Sem aplicativo nativo.** React Native, Expo ou qualquer app de loja ficam fora do escopo.
- **Stack mantida:** Next.js, React e TypeScript, conforme ADR-0001.

## Consequências

- Não há duas bases de código para manter. Regras, permissões e dados ficam no servidor, como já previsto na ADR-0002.
- O PWA exige manifesto, ícones e, se for usado cache offline, uma estratégia de service worker. O cache não pode guardar dados pessoais de alunos sem aprovação explícita, porque isso aumentaria o risco de vazamento em dispositivos compartilhados.
- Ícones e identidade de instalação dependem dos arquivos finais do produto, ainda pendentes (ver `PROGRESSO.md`).
- A experiência móvel precisa ser testada em viewports de celular no Playwright, que já cobre `Pixel 7` (ver `playwright.config.ts`).

## Alternativas consideradas

- App nativo para o aluno (React Native/Expo): descartado pelo produto. Ver `ARQUITETURA.md` §2.3.
- PWA sem instalação (apenas web responsiva): descartado. O responsável pediu instalação na tela inicial.
