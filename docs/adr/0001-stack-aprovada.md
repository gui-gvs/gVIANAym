# ADR-0001: Stack aprovada

- **Estado:** Aceita
- **Data:** 2026-12-19
- **Origem:** instrução de início oficial do desenvolvimento (que cita a "stack aprovada"); `ARQUITETURA.md` D-003 e D-013; recomendação em `ARQUITETURA-proposta-gVIANAym.md` §2.

## Contexto

O gVIANAym é uma aplicação real, com banco persistente, autenticação, autorização no servidor e uma experiência para personal (desktop) e outra para aluno (celular). O projeto é novo, sem stack legada.

## Decisão

Usar a seguinte stack:

| Camada             | Tecnologia (versão fixada no `package.json`)                 |
| ------------------ | ------------------------------------------------------------ |
| Linguagem          | TypeScript em modo estrito                                   |
| Frontend e backend | Next.js 16 (App Router), React 19                            |
| Estilo             | Tailwind CSS 4                                               |
| Componentes        | shadcn/ui sobre Radix UI                                     |
| Ícones             | lucide-react                                                 |
| Estado do servidor | TanStack Query (instalado; uso a partir da Etapa 1)          |
| Formulários        | React Hook Form + Zod (schemas compartilhados)               |
| Gráficos           | Recharts, com tokens RED CORE                                |
| Banco              | PostgreSQL 17 (Docker de desenvolvimento)                    |
| ORM e migrações    | Drizzle ORM e Drizzle Kit, migrações SQL versionadas         |
| Testes             | Vitest (unidade e integração), Playwright (ponta a ponta)    |
| Qualidade          | ESLint, Prettier, verificação de tipos, CI no GitHub Actions |

Itens **ainda não** instalados ou decididos, e que seguem pendentes: autenticação própria (argon2id), pg-boss, armazenamento S3, provedor de e-mail, PDF com Playwright e hospedagem (A1, A2 ou A3). Eles entram nas etapas em que forem necessários.

## Consequências

- Uma linguagem do início ao fim, com tipos compartilhados entre interface e API.
- Um único deploy, com a camada de serviços separada por convenção (ADR-0002).
- Drizzle fica próximo do SQL, o que permite índices únicos parciais e `CHECK`, necessários às regras de vínculo.
- Dependência de versões recentes: atualizações futuras devem ser feitas com cuidado e verificadas pela suíte de testes.

## Alternativas consideradas

- React com Vite e NestJS (API separada): mais separação, mais infraestrutura. Reconsiderar se houver equipe de backend ou app nativo.
- Prisma em vez de Drizzle: madura e com migrações versionadas. A escolha foi Drizzle por ficar mais perto do SQL.
- Serviço gerenciado de autenticação: menos código, mas dependência de fornecedor e avaliação de LGPD.
