# PROGRESSO — gVIANAym

**Última atualização:** 2026-12-19
**Leia primeiro, nesta ordem:** `AGENTS-gVIANAym.md` → `gVIANAym-requisitos-para-Claude-Code.md` → `ARQUITETURA.md` → este arquivo.

> **Aviso para qualquer novo chat:** até esta data **não existe código**. Nenhuma tecnologia foi instalada, nenhum repositório git foi criado e nenhuma decisão técnica foi aprovada formalmente. Tudo que aparece como "recomendado" ou "planejado" **não está implementado**.

---

## 1. Objetivo atual

Construir o **gVIANAym**, uma plataforma real para personal trainers e alunos: cadastro e autenticação reais, banco persistente, permissões no servidor, treinos com versionamento, execução com cronômetro, grupos, metas, evolução, comunicação e relatórios. A aparência segue o protótipo Base44 (identidade RED CORE), mas o projeto não é um protótipo visual.

**Fase atual:** planejamento concluído e aguardando aprovação. A próxima fase é a Etapa 0 (decisões e criação do repositório), que só começa após autorização.

---

## 2. Arquitetura

- **Status:** proposta completa em `ARQUITETURA.md` (documento vivo) e `ARQUITETURA-proposta-gVIANAym.md` (registro original).
- **Aprovação formal:** **não recebida.** O responsável pediu a proposta e aguarda aprovação para começar a construção.
- **Forma:** uma aplicação Next.js com camada de serviços, autorização central e worker de tarefas, usando PostgreSQL. Detalhes em `ARQUITETURA.md` §4.

---

## 3. Tecnologias

**Estado: todas [RECOMENDADAS], nenhuma instalada, nenhuma aprovada formalmente.**

| Camada | Recomendação |
|---|---|
| Linguagem | TypeScript (estrito) |
| Frontend | Next.js (App Router), Tailwind CSS, shadcn/ui, lucide-react, TanStack Query, React Hook Form, Zod, Recharts |
| Backend | Route Handlers do Next.js, camada de serviços |
| Banco | PostgreSQL, Drizzle ORM, migrações SQL versionadas |
| Autenticação | Própria: argon2id, sessões no banco, cookie httpOnly |
| Filas | pg-boss |
| Mídia | Armazenamento compatível com S3 (provedor pendente) |
| E-mail | Provedor transacional (pendente) |
| PDF | Playwright (HTML para PDF) |
| Testes | Vitest, Playwright, PostgreSQL de teste em Docker |
| CI/CD e contêiner | GitHub Actions, Docker |

Pendentes: hospedagem (A1, A2 ou A3), provedor de e-mail, provedor de mídia, PWA sim ou não.

---

## 4. O que já foi realizado

**Concluído (e verificado):**
- Leitura integral de `AGENTS-gVIANAym.md` e `gVIANAym-requisitos-para-Claude-Code.md`.
- Verificação de que não há repositório de código do gVIANAym na máquina. Confirmado pelo responsável que o projeto é novo.
- Diagnóstico inicial do estado do projeto (`RELATORIO-diagnostico-gVIANAym.md`).
- Proposta de arquitetura, stack, estrutura de pastas, etapas e custos (`ARQUITETURA-proposta-gVIANAym.md`).
- Consolidação da arquitetura em documento vivo (`ARQUITETURA.md`), com estado de cada decisão.
- Este arquivo de progresso.

**Não realizado (apenas planejado):**
- Qualquer código, pasta de aplicação, banco, migração, dependência, configuração de ambiente, teste, CI, Docker ou repositório git.

---

## 5. Arquivos criados ou modificados

**Criados nesta sessão** (todos na raiz `c:\Users\gvian\Documents\cursos do bruno\mentalidade de engenheiro\`):

| Arquivo | Conteúdo |
|---|---|
| `RELATORIO-diagnostico-gVIANAym.md` | Diagnóstico inicial. **§0 está desatualizada:** ela diz que o repositório não foi encontrado, mas o responsável esclareceu que o projeto é novo. O restante continua válido. |
| `ARQUITETURA-proposta-gVIANAym.md` | Proposta original completa. Ganhou uma nota no topo apontando para `ARQUITETURA.md`. Nada foi removido. |
| `ARQUITETURA.md` | Documento vivo: stack, decisões com estado e origem, arquitetura, módulos, estrutura planejada, pendências. |
| `PROGRESSO.md` | Este arquivo. |

**Modificados:**
- `ARQUITETURA-proposta-gVIANAym.md`: apenas a nota de registro histórico no topo.

**Não modificados:**
- `AGENTS-gVIANAym.md` e `gVIANAym-requisitos-para-Claude-Code.md`. Os documentos mestres não foram alterados.

**Não apagados:** nenhum arquivo.

**Fora da pasta do projeto:** cópias idênticas de `AGENTS-gVIANAym.md` e `gVIANAym-requisitos-para-Claude-Code.md` existem em `C:\Users\gvian\Downloads\`. Não foram tocadas. Não são usadas pelo projeto, e podem ser removidas quando o responsável quiser.

---

## 6. Configurações realizadas

**Nenhuma.** Não foram feitas:
- Instalação de dependências ou de ferramentas.
- Criação de `.env` ou de qualquer variável de ambiente.
- Inicialização de repositório git (`git init`).
- Configuração de hospedagem, domínio, e-mail, armazenamento ou CI.
- Qualquer alteração em configuração de produção (não há produção).

---

## 7. Ponto exato em que o desenvolvimento parou

Após a proposta de arquitetura, o desenvolvimento parou **na porta de aprovação**. A última instrução do responsável foi: "Depois, aguarde minha aprovação para iniciar a construção." A esta sessão foi pedido o registro do estado, e não a continuação.

Nada está em andamento. Nenhum processo, job ou alteração parcial ficou pendente.

---

## 8. O que ainda falta fazer

Em ordem, cada etapa só começa após aprovação (`AGENTS` §11):

0. **Decisões e repositório:** responder as pendências bloqueantes, criar o repositório git, criar `README.md` e os ADRs iniciais, configurar CI vazio.
1. **Fundação, autenticação e perfis:** estrutura, tokens RED CORE, componentes base, banco e migrações, cadastro com verificação de e-mail, login, recuperação, sessões, perfil, exclusão de conta com estado.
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

## 9. Próxima tarefa recomendada

**Obter a aprovação da arquitetura e as respostas das pendências bloqueantes** (ver §10). Sem isso, a Etapa 0 não deve começar.

Após a aprovação, a primeira tarefa técnica é a Etapa 0:
1. Criar o repositório git na raiz, com `.gitignore` adequado.
2. Criar `README.md` com o estado do projeto.
3. Criar `docs/adr/` com um ADR para cada decisão aprovada.
4. Não criar regras de negócio nem tabelas nesta etapa.

---

## 10. Problemas e decisões pendentes

### 10.1 Bloqueiam a Etapa 0 / 1

1. **Aprovação formal da stack** (`ARQUITETURA.md` D-003).
2. **Hospedagem:** A1 (contêiner gerenciado), A2 (VM com Docker) ou A3 (Vercel). Recomendação: A1.
3. **Provedor de e-mail e domínio.**
4. **PWA para o aluno:** sim ou não. Recomendação: sim.
5. **Idioma do código** (D-010). Recomendação: inglês nos identificadores, português na interface.
6. **Procedimento de verificação de e-mail:** expiração, reenvio, número de tentativas.
7. **Git:** autorização para criar o repositório (`git init`) na raiz.

### 10.2 Bloqueiam etapas posteriores

8. Procedimento de ativação de personal (Etapa 2).
9. Procedimento da biblioteca central e limites de mídia (Etapa 3).
10. Fuso horário, horário da transição e tratamento de treinos que atravessam meia-noite (Etapa 5).
11. Forma de entrega das mensagens e acesso ao chat após encerramento (Etapa 8).
12. Exigência de vínculo prévio e moderação das avaliações (Etapa 9).
13. Modelos de relatório PDF e CSV (Etapa 10).
14. Retenção legal (LGPD) e política de backup (Etapa 11).
15. Política de bloqueio iniciado pelo aluno.

### 10.3 Afetam permissões ou escopo

16. Um personal pode atribuir treino criado por outro personal? Não definido nos requisitos.
17. Calendário e histórico de treinos do aluno: requisito §20 lista, `AGENTS` §5 não lista. Confirmar se entram na primeira versão.
18. **Ordem de implementação:** `AGENTS` §11 e requisito §22 divergem (posição da revisão visual e de relatórios). Este registro segue o `AGENTS`, por ser a diretriz permanente. Confirmar.
19. **Nome do arquivo de diretrizes:** o arquivo se chama `AGENTS-gVIANAym.md`, mas o próprio texto e o requisito §22 se referem a `AGENTS.md`. Não renomeado, por exigir autorização. Decidir: renomear para `AGENTS.md`, ou manter o nome e atualizar as referências.
20. **Nome do arquivo de arquitetura:** o responsável pediu `ARQUITETURA.md`. Criado com esse nome. A proposta original foi mantida como `ARQUITETURA-proposta-gVIANAym.md`.

### 10.4 Visuais

21. Tons de cinza, tipografia e escala tipográfica (extrair da Base44).
22. **Capturas de tela da Base44** das telas principais. Sem elas, a comparação visual não é possível. A gravação `Videos\Gravações de Tela\Gravação de Tela 2026-12-19 184228.mp4` existe, mas não foi lida: a sessão não tem ferramenta de extração de quadros de vídeo.

### 10.5 Itens em aberto nos requisitos

Os 22 itens da §21 de `gVIANAym-requisitos-para-Claude-Code.md` continuam pendentes, incluindo os não listados acima (política de backup, limites de mídia, regras de presença, processo de exclusão de conta). Nenhum foi respondido por suposição.

---

## 11. Verificação de coerência entre documentos

Verificação feita em 2026-12-19:

| Item | Resultado |
|---|---|
| `AGENTS` ↔ requisitos: regras de negócio | Consistentes. Sem conflito de regra. |
| `AGENTS` ↔ requisitos: ordem de implementação | **Divergente** (item 18). |
| `AGENTS` ↔ requisitos: calendário do aluno | **Divergente** (item 17). |
| Nome do arquivo `AGENTS` | **Divergente** entre o nome real e as referências internas (item 19). |
| `ARQUITETURA.md` ↔ `ARQUITETURA-proposta-gVIANAym.md` | Consistentes. O documento vivo corrige a referência de bloqueios da proposta original (`ARQUITETURA.md` §11). |
| `ARQUITETURA.md` ↔ `AGENTS` | Consistentes. Nenhuma decisão viola `AGENTS` §6, §7 ou §12. |
| `RELATORIO-diagnostico` ↔ estado atual | **Desatualizada na §0** (repositório ausente). Corrigido por este registro: o projeto é novo. |
| Pastas e arquivos citados como existentes | Nenhum. Todas as pastas da estrutura são planejadas. |
| Tecnologias citadas como instaladas | Nenhuma. |

**Nota sobre `AGENTS` §12.14:** a instrução pede verificar se as instruções do arquivo e os requisitos da tarefa são compatíveis antes de iniciar. Verificado: a divergência de ordem (itens 18 e 17) não impede a Etapa 0, mas precisa de confirmação antes da Etapa 1.

---

## 12. Histórico de sessões

| Data | Sessão | Resultado |
|---|---|---|
| 2026-12-19 | Diagnóstico inicial | Repositório não encontrado. Relatório `RELATORIO-diagnostico-gVIANAym.md` criado. |
| 2026-12-19 | Proposta de arquitetura | Informado que o projeto é novo. Proposta completa em `ARQUITETURA-proposta-gVIANAym.md`. Aguardando aprovação. |
| 2026-12-19 | Registro de progresso | `ARQUITETURA.md` e `PROGRESSO.md` criados. Nota de registro histórico adicionada à proposta original. |
