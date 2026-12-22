# gVIANAym

Plataforma para personal trainers e alunos. Aplicação web, acessada pelo navegador, com interface responsiva: experiência do personal priorizada no desktop e do aluno no celular, com a identidade visual RED CORE. O aluno pode instalar a aplicação na tela inicial (PWA, recurso complementar). Não há aplicativo nativo Android ou iOS ([ADR-0009](docs/adr/0009-aplicacao-web-com-pwa.md)).

> **Estado:** Etapa 1 concluída — cadastro com confirmação de e-mail, entrada com limite de tentativas, recuperação de senha, perfil, troca de e-mail e senha, sessões e pedido de exclusão com prazo de recuperação. Vínculos e os demais módulos entram nas próximas etapas. Veja [PROGRESSO.md](PROGRESSO.md).

## Documentação

| Documento                                                                          | Para quê                                                          |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [AGENTS-gVIANAym.md](AGENTS-gVIANAym.md)                                           | Diretrizes permanentes para quem altera o projeto                 |
| [gVIANAym-requisitos-para-Claude-Code.md](gVIANAym-requisitos-para-Claude-Code.md) | Requisitos de produto (documento mestre)                          |
| [ARQUITETURA.md](ARQUITETURA.md)                                                   | Arquitetura viva: stack, decisões com estado, modelo, pendências  |
| [ARQUITETURA-proposta-gVIANAym.md](ARQUITETURA-proposta-gVIANAym.md)               | Proposta original, preservada como registro histórico             |
| [PROGRESSO.md](PROGRESSO.md)                                                       | O que foi feito e onde o desenvolvimento parou                    |
| [docs/adr/](docs/adr/README.md)                                                    | Registros de decisões de arquitetura (ADR)                        |
| [docs/referencias/base44/](docs/referencias/base44/INVENTARIO.md)                  | Capturas do protótipo Base44 e inventário das referências visuais |
| [RELATORIO-diagnostico-gVIANAym.md](RELATORIO-diagnostico-gVIANAym.md)             | Diagnóstico inicial (§0 desatualizada; ver PROGRESSO.md)          |

## Stack

Next.js 16 (App Router) e React 19 · TypeScript (estrito) · Tailwind CSS 4 · shadcn/ui sobre Radix UI · PostgreSQL 17 · Drizzle ORM · Zod · TanStack Query · React Hook Form · Recharts · Vitest · Playwright · ESLint · Prettier · GitHub Actions.

Versões exatas em `package.json`. Detalhes em [ADR-0001](docs/adr/0001-stack-aprovada.md).

## Requisitos locais

- Node.js 22.9 ou superior (testado com Node 24). A versão 22.9 é necessária para `--env-file-if-exists`, usado por `npm run db:migrate`.
- npm (o projeto usa `package-lock.json`).
- Docker, para o PostgreSQL de desenvolvimento e de testes de integração.

## Configuração

```bash
npm ci
cp .env.example .env.local   # Windows: copie o arquivo manualmente
```

Preencha `.env.local` com credenciais locais. **Nunca faça commit de `.env.local`.** O `.gitignore` já o exclui. Nomes e formatos das variáveis estão em [.env.example](.env.example).

Para subir o PostgreSQL local:

```bash
docker compose -f docker/docker-compose.dev.yml --env-file .env.local up -d
```

### Primeira execução (o cadastro depende disto)

1. Em `.env.local`, preencha `DATABASE_URL` com um PostgreSQL em execução e `APP_SECRET` com um segredo de pelo menos 32 caracteres. Gere o segredo com:
   ```bash
   node -e "console.log(require(crypto).randomBytes(48).toString(base64url))"
   ```
2. Aplique as migrações no banco: `npm run db:migrate`. O comando carrega o `.env.local` sozinho; não é preciso exportar variáveis. Sem migrações, o cadastro falha porque as tabelas não existem.
3. Rode `npm run dev` e abra http://localhost:3000/cadastro.

**Como ler falhas no terminal:**

- `config.invalid` com `detail`: variáveis obrigatórias ausentes ou inválidas. O nome delas está no `detail`.
- `request.failed` com `detail=code=42P01`: tabela inexistente. Falta `npm run db:migrate`.
- `request.failed` com `detail=code=ECONNREFUSED`: o PostgreSQL não está no endereço de `DATABASE_URL`.
- `request.failed` com `detail=code=28P01`: usuário ou senha do banco incorretos.

**Confirmação de e-mail simulada:** o projeto não envia e-mails reais (ADR-0014). Com `MAIL_TRANSPORT=demo`, o código de confirmação aparece na caixa de entrada simulada na própria tela de confirmação.

## Comandos

| Comando                                   | O que faz                                                                                                      |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                             | Servidor de desenvolvimento em http://localhost:3000                                                           |
| `npm run build`                           | Build de produção                                                                                              |
| `npm start`                               | Executa o build de produção                                                                                    |
| `npm run lint`                            | ESLint                                                                                                         |
| `npm run typecheck`                       | Verificação de tipos (TypeScript)                                                                              |
| `npm run format` / `npm run format:check` | Prettier (escrever / verificar)                                                                                |
| `npm test`                                | Testes unitários e de integração (Vitest)                                                                      |
| `npm run test:coverage`                   | Testes com cobertura                                                                                           |
| `npm run test:e2e`                        | Testes ponta a ponta (Playwright, desktop e celular). Requer `npx playwright install chromium` na primeira vez |
| `npm run db:generate`                     | Gera migração SQL a partir do schema (Drizzle Kit)                                                             |
| `npm run db:migrate`                      | Aplica as migrações no banco de `DATABASE_URL`, lida de `.env.local` (ou do ambiente, se já estiver definida)  |
| `npm run db:studio`                       | Interface do Drizzle Studio                                                                                    |

Antes de publicar uma alteração, rode: `npm run format:check && npm run lint && npm run typecheck && npm run test:coverage && npm run build`.

## Estrutura

```
src/
├── app/                  rotas (App Router), layout e tema global (globals.css)
│   └── api/v1/health/    verificação de saúde da API
├── authorization/        quem pode fazer o quê (ator e políticas)
├── db/                   cliente do banco e schema (Drizzle)
├── modules/              um pasta por domínio (marcadores na Etapa 0)
├── shared/               config, errors, http, logging, time, validation, lib
├── ui/                   components (shadcn), patterns (estados), theme (tokens)
└── workers/              tarefas em segundo plano (vazio na Etapa 0)
tests/
├── unit/                 regras puras, schemas, rotas e componentes
├── integration/          serviços com banco (ainda sem testes)
└── e2e/                  fluxos completos (Playwright)
docker/                   PostgreSQL de desenvolvimento
docs/adr/                 decisões de arquitetura
```

Regras de dependência: a interface chama a API; as rotas não têm regra de negócio; os serviços recebem o ator autenticado e chamam a autorização; só os repositórios acessam o banco ([ADR-0002](docs/adr/0002-arquitetura-em-camadas.md)).

## Identidade visual

Paleta RED CORE: preto `#151515`, vermelho `#D71920`, branco `#FFFFFF`. Tema escuro. Os tokens estão em `src/app/globals.css` e `src/ui/theme/tokens.ts` ([ADR-0003](docs/adr/0003-tokens-red-core-e-tema-escuro.md)). Tons intermediários e tipografia ainda são provisórios, até a extração dos valores do protótipo Base44.

## Segurança

- Segredos apenas em variáveis de ambiente. Nenhuma credencial no código.
- Variáveis de ambiente são validadas na leitura; erros citam apenas os nomes.
- Logs não aceitam dados pessoais ([ADR-0006](docs/adr/0006-erros-e-logs.md)).
- Dados de demonstração devem ser identificados e nunca misturados com dados reais.
