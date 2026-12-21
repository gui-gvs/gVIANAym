# PROGRESSO — gVIANAym

**Última atualização:** 2026-12-19
**Leia primeiro, nesta ordem:** `AGENTS-gVIANAym.md` → `gVIANAym-requisitos-para-Claude-Code.md` → `ARQUITETURA.md` → este arquivo.

---

## 1. Estado atual

**Etapa 0 (fundação técnica) concluída.** A branch `main` e `origin/main` estavam no commit `7bbf8dd7a0d5d0ef6df3449d9fc8f8c7fd317ad6` quando este diagnóstico foi realizado. O commit `45e7649` citado anteriormente era um registro desatualizado.

Nenhuma funcionalidade de negócio estava implementada no commit de referência. As verificações locais do diagnóstico passaram: formatação, lint, TypeScript, 26 testes unitários e 4 testes E2E; build também passou. PostgreSQL não foi validado: Docker e `.env.local` não estavam disponíveis.

**Estado de continuidade:** autorizado iniciar a Fase 1 de organização documental e a Etapa 1 de autenticação e perfis. O `AGENTS.md` local é o arquivo gerado pelo Next.js e deve ser mantido junto das regras completas de `AGENTS-gVIANAym.md`; veja ADR-0007.

**Próxima etapa recomendada:** Etapa 1 (autenticação e perfis), depois de confirmar as pendências bloqueantes da seção 6.

---

## 2. O que foi construído na Etapa 0

- **Repositório:** Git inicializado na pasta do projeto, com histórico começando pelos documentos de planejamento (preservados sem alteração).
- **Stack:** Next.js 16, React 19, TypeScript estrito, Tailwind CSS 4, shadcn/ui (base Radix), Drizzle ORM e Drizzle Kit, PostgreSQL 17 (Docker de desenvolvimento), Zod, TanStack Query, React Hook Form, Recharts, lucide-react.
- **Qualidade:** ESLint, Prettier, verificação de tipos, Vitest (com cobertura), Playwright (desktop e celular), CI no GitHub Actions.
- **Identidade visual:** tokens RED CORE em `globals.css` e `tokens.ts`, com teste que impede divergência. Tema escuro. Tons intermediários e tipografia marcados como provisórios.
- **Fundação do código:**
  - Configuração de ambiente validada (`src/shared/config/env.ts`).
  - Erros com formato único e mensagens seguras (`src/shared/errors/`).
  - Validação com Zod (`src/shared/validation/`).
  - Logger restrito, sem dados pessoais (`src/shared/logging/`).
  - Envoltório de Route Handler que converte erros (`src/shared/http/`).
  - Ator e exigência de autenticação (`src/authorization/`).
  - Cliente do banco criado sob demanda (`src/db/client.ts`).
  - Relógio injetável para regras de data (`src/shared/time/`).
  - Estados de carregamento, vazio e erro (`src/ui/patterns/`).
- **Rota de API:** `GET /api/v1/health`, que responde sem acessar o banco.
- **Módulos:** 18 pastas de domínio em `src/modules/` (ver seção 3), todas como marcadores, sem regra de negócio.
- **Documentação:** `README.md`, `docs/adr/` (índice, modelo e 6 ADRs), `ARQUITETURA.md` atualizada (D-013 a D-016), este arquivo.

---

## 3. Estrutura de módulos

Os 16 domínios pedidos, mais `reports` e `audit` previstos em `ARQUITETURA.md` §6. Nomes de pasta em inglês (D-010).

| Pasta | Domínio | Etapa prevista |
|---|---|---|
| `auth` | Autenticação | 1 |
| `users` | Usuários e perfis | 1 |
| `relationships` | Vínculos | 2 |
| `trainers` | Personais | 2 |
| `students` | Alunos | 2 |
| `exercises` | Exercícios | 3 |
| `libraries` | Bibliotecas | 3 |
| `workouts` | Treinos | 4 |
| `scheduling` | Programação | 5 |
| `execution` | Execução | 5 |
| `groups` | Grupos | 6 |
| `classes` | Aulas | 6 |
| `goals` | Metas | 7 |
| `evolution` | Evolução | 7 |
| `messaging` | Comunicação | 8 |
| `reviews` | Avaliações | 9 |
| `reports` | Relatórios | 10 |
| `audit` | Auditoria | 11 |

As etapas numeradas seguem `PROGRESSO.md` §8 (que segue `AGENTS` §11).

---

## 4. Verificações executadas na Etapa 0

Executadas em 2026-12-19, na máquina de desenvolvimento (Windows 11, Node 24.14.0):

| Verificação | Comando | Resultado |
|---|---|---|
| Formatação | `npm run format:check` | OK |
| Lint | `npm run lint` | OK, sem avisos |
| Tipos | `npm run typecheck` | OK |
| Testes unitários e de integração | `npm run test:coverage` | 8 arquivos, 26 testes, todos passando |
| Build de produção | `npm run build` | OK. Rotas: `/`, `/_not-found`, `/api/v1/health` |
| Ponta a ponta | `npm run test:e2e` | 4 testes (página inicial e saúde da API, desktop e celular), todos passando |

**Não executado:** testes de integração com PostgreSQL. Docker e PostgreSQL não estão instalados nesta máquina, então `docker/docker-compose.dev.yml` foi escrito mas não foi executado. Também não houve comparação visual com a Base44, porque não há capturas de tela (ver seção 6).

**Cobertura:** 49% das linhas. Os módulos vazios e os componentes shadcn copiados aparecem como não cobertos. Não há limite mínimo configurado ainda.

---

## 5. Arquivos criados e modificados

**Criados (na raiz do repositório):** `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `next-env.d.ts` (gerado, ignorado pelo Git), `postcss.config.mjs`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `vitest.config.mts`, `playwright.config.ts`, `drizzle.config.ts`, `components.json`, `.gitignore`, `.env.example`, `README.md`, `docker/docker-compose.dev.yml`, `.github/workflows/ci.yml`, `docs/adr/*` (índice, modelo e 6 ADRs), `src/` e `tests/` (arquivos listados na seção 2 e na seção 3).

**Modificados:** `ARQUITETURA.md` (atualização de estado, decisões D-013 a D-016 e estrutura). `PROGRESSO.md` (este arquivo, reescrito preservando o histórico).

**Não modificados:** `AGENTS-gVIANAym.md`, `gVIANAym-requisitos-para-Claude-Code.md`, `RELATORIO-diagnostico-gVIANAym.md`, `ARQUITETURA-proposta-gVIANAym.md`. Os documentos de planejamento foram excluídos da formatação do Prettier para não serem alterados.

**Apagados:** nenhum arquivo do projeto. O scaffold do Next.js gerou um `AGENTS.md` próprio e uma pasta `.git` temporária; ambos foram descartados antes de qualquer commit.

**Arquivos do template ainda presentes:** `public/*.svg` e `src/app/favicon.ico` são os padrões do Next.js e não fazem parte da identidade RED CORE. Devem ser substituídos quando houver o ícone do produto (pendência visual).

---

## 6. Pendências

### 6.1 Bloqueiam a Etapa 1

1. **Hospedagem:** A1 (contêiner gerenciado), A2 (VM com Docker Compose) ou A3 (Vercel). Recomendação: A1. Não bloqueia o código, mas é necessária antes de publicar.
2. **Provedor de e-mail e domínio.** Necessário para verificação de cadastro e recuperação de senha.
3. **PWA para o aluno:** decidido em 2026-12-21 como recurso complementar de instalação na tela inicial, sem app nativo (D-017, ADR-0009). Falta o manifesto e os ícones do produto.
4. **Idioma do código** (ADR-0004, D-016): aplicado provisoriamente (identificadores em inglês, interface em português). Precisa de confirmação.
5. **Procedimento de verificação de e-mail:** expiração, reenvio e número de tentativas.

### 6.2 Bloqueiam etapas posteriores

6. Procedimento de ativação de personal (Etapa 2).
7. Procedimento da biblioteca central e limites de mídia (Etapa 3).
8. Fuso horário, horário da transição e tratamento de treinos que atravessam meia-noite (Etapa 5).
9. Forma de entrega das mensagens e acesso ao chat após encerramento (Etapa 8).
10. Exigência de vínculo prévio e moderação das avaliações (Etapa 9).
11. Modelos de relatório PDF e CSV (Etapa 10).
12. Retenção legal (LGPD) e política de backup (Etapa 11).
13. Política de bloqueio iniciado pelo aluno.

### 6.3 Afetam permissões ou escopo

14. Um personal pode atribuir treino criado por outro personal? Não definido nos requisitos.
15. Calendário e histórico de treinos do aluno: requisito §20 lista, `AGENTS` §5 não lista. Confirmar se entram na primeira versão.
16. **Ordem de implementação:** `AGENTS` §11 e requisito §22 divergem (posição da revisão visual e de relatórios). Este registro segue o `AGENTS`. Confirmar.
17. **Nome do arquivo de diretrizes:** o arquivo se chama `AGENTS-gVIANAym.md`, mas o texto e o requisito §22 se referem a `AGENTS.md`. Não renomeado. Decidir: renomear, ou manter o nome e atualizar as referências.
18. **Módulos extras:** `reports` e `audit` foram incluídos além dos 16 pedidos (D-014). Confirmar.

### 6.4 Visuais

19. Tons de cinza, tipografia e escala tipográfica: extrair da Base44. Hoje são provisórios (D-015).
20. **Capturas de tela da Base44** das telas principais. Sem elas, a comparação visual não é possível. A gravação `Videos\Gravações de Tela\Gravação de Tela 2026-12-19 184228.mp4` existe, mas não foi lida: a sessão não tem ferramenta de extração de quadros de vídeo.
21. Ícone e favicon do produto (hoje são os padrões do template).

### 6.5 Itens em aberto nos requisitos

Os 22 itens da §21 de `gVIANAym-requisitos-para-Claude-Code.md` continuam pendentes, incluindo política de backup, limites de mídia, regras de presença e processo de exclusão de conta. Nenhum foi respondido por suposição.

### 6.6 Pendências técnicas da Etapa 0

22. **Testes de integração com PostgreSQL** ainda não executados (Docker não instalado nesta máquina). Devem rodar antes da Etapa 1 ser concluída.
23. **Hospedagem da imagem Docker** (Dockerfile) não criada, porque depende da hospedagem (item 1).
24. **Limite de cobertura** não definido.
25. **Proteção da branch `main`** e revisão obrigatória de pull request: não configuradas (dependem de decisão do responsável no GitHub).
26. **Ambiente de Git no Windows:** o aviso de conversão de final de linha (LF/CRLF) aparece nos commits; não afeta o funcionamento, mas pode ser padronizado com `.gitattributes`.
27. **`AGENTS.md` gerado pelo Next.js** existe na raiz, não versionado. O `next dev` e o `next build` o criam com regras do Next 16 (ler `node_modules/next/dist/docs/`). Conflita com o nome das diretrizes do projeto (`AGENTS-gVIANAym.md`, item 17). Decidir: versionar, ignorar no `.gitignore` ou remover, sabendo que o Next o recria a cada execução.

---

## 7. Como continuar em outro chat

1. Ler `AGENTS-gVIANAym.md`, `ARQUITETURA.md` e este arquivo.
2. Confirmar os itens 4 e 5 da seção 6.1 (idioma e verificação de e-mail) antes de começar a Etapa 1.
3. Rodar `npm ci` e `npm run test:coverage` para confirmar que o ambiente está saudável.
4. Começar a Etapa 1 (`auth` e `users`) com testes de permissão e de cadastro antes da interface.

---

## 8. Ordem de implementação

Em ordem, cada etapa só começa após a anterior estar concluída (`AGENTS` §11):

0. **Fundação técnica:** concluída (esta etapa).
1. **Autenticação e perfis:** cadastro com verificação de e-mail, login, recuperação, sessões, perfil, exclusão de conta com estado.
2. **Papéis e vínculos:** ativação de personal, códigos de conexão, limite de dois personais, bloqueio, encerramento.
3. **Bibliotecas:** central, particular, autorização entre personais, mídia.
4. **Treinos:** CRUD, duplicação `clone N`, versões imutáveis, atribuição.
5. **Programação e execução:** dois modos, transição automática, cronômetro no servidor, cargas por série, finalização.
6. **Grupos e aulas:** grupos, aulas com exercícios individuais, comunicados.
7. **Metas e evolução:** metas, medidas, gráficos com dados reais.
8. **Chat e comunicados:** chat somente texto, observações com visibilidade.
9. **Avaliações.**
10. **Relatórios PDF e CSV.**
11. **Segurança, auditoria e testes finais.**
12. **Revisão visual e responsividade** (contínua desde a Etapa 1).

Documentação: atualizar `PROGRESSO.md` e `ARQUITETURA.md` a cada etapa concluída.

---

## 9. Histórico de sessões

| Data | Sessão | Resultado |
|---|---|---|
| 2026-12-19 | Diagnóstico inicial | Repositório não encontrado na época. Relatório `RELATORIO-diagnostico-gVIANAym.md` criado. |
| 2026-12-19 | Proposta de arquitetura | Informado que o projeto é novo. Proposta completa em `ARQUITETURA-proposta-gVIANAym.md`. |
| 2026-12-19 | Registro de progresso | `ARQUITETURA.md` e `PROGRESSO.md` criados. Nota de registro histórico adicionada à proposta original. |
| 2026-12-19 | Início oficial (Etapa 0) | Arquitetura e stack aprovadas. Git inicializado, remote `origin` configurado, fundação técnica construída e verificada, ADRs e documentação criados. Publicação no GitHub. |
