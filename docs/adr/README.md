# Registros de decisões de arquitetura (ADR)

Cada decisão técnica relevante tem um arquivo próprio nesta pasta. Os
documentos de planejamento completos continuam na raiz do repositório:
`ARQUITETURA.md` (documento vivo), `ARQUITETURA-proposta-gVIANAym.md`
(registro histórico) e `AGENTS-gVIANAym.md` (diretrizes permanentes).

## Índice

| ADR                                                      | Título                                          | Estado                                   |
| -------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------- |
| [0001](0001-stack-aprovada.md)                           | Stack aprovada                                  | Aceita                                   |
| [0002](0002-arquitetura-em-camadas.md)                   | Arquitetura em camadas e módulos por domínio    | Aceita                                   |
| [0003](0003-tokens-red-core-e-tema-escuro.md)            | Tokens RED CORE e tema escuro                   | Aceita                                   |
| [0004](0004-idioma-do-codigo.md)                         | Idioma do código e da interface                 | Proposta (aplicada provisoriamente)      |
| [0005](0005-shadcn-ui-com-base-radix.md)                 | shadcn/ui com base Radix                        | Aceita                                   |
| [0006](0006-erros-e-logs.md)                             | Formato único de erro e logs sem dados pessoais | Aceita                                   |
| [0007](0007-instrucoes-next-e-projeto.md)                | Instruções do Next.js e do projeto              | Substituída por ADR-0010                 |
| [0008](0008-decisoes-provisorias-etapa-1.md)             | Decisões provisórias de autenticação            | Aceita para a Etapa 1                    |
| [0009](0009-aplicacao-web-com-pwa.md)                    | Aplicação web com PWA complementar              | Aceita                                   |
| [0010](0010-agents-md-como-ponte.md)                     | AGENTS.md como arquivo-ponte versionado         | Aceita                                   |
| [0011](0011-schema-de-autenticacao.md)                   | Schema de autenticação e integridade            | Aceita                                   |
| [0012](0012-seguranca-da-autenticacao.md)                | Segurança da autenticação                       | Aceita (itens provisórios marcados)      |
| [0013](0013-limite-de-tentativas-de-login.md)            | Limite de tentativas de login por identificador | Aceita                                   |
| [0014](0014-simulacao-de-email-de-demonstracao.md)       | Simulação de e-mail para demonstração           | Aceita (projeto de demonstração)         |
| [0015](0015-vinculos-bloqueio-e-ativacao-de-personal.md) | Vínculos, bloqueio e ativação de personal       | Aceita (decisões da seção 3 a confirmar) |
| [0016](0016-biblioteca-de-exercicios.md) | Biblioteca de exercícios (central e particular) | Aceita (mídia por upload pendente) |
| [0017](0017-treinos-e-atribuicoes.md) | Treinos, atribuições por cópia e duplicação | Aceita |
| [0018](0018-programacao-e-execucao-de-treinos.md) | Programação, execução e status de treinos | Aceita (regra de datas a confirmar) |
| [0019](0019-grupos-aulas-e-comunicados.md) | Grupos, aulas compartilhadas e comunicados | Aceita (canal de notificação pendente) |
| [0020](0020-metas-e-evolucao.md) | Metas e evolução | Aceita |
| [0021](0021-chat-e-observacoes.md) | Chat e observações | Aceita |
| [0022](0022-avaliacoes-de-personais.md) | Avaliações de personais | Aceita (moderação pendente) |
| [0023](0023-relatorios-e-exportacao.md) | Relatórios e exportação (PDF e CSV) | Aceita (modelos provisórios) |
| [0024](0024-seguranca-auditoria-e-navegacao.md) | Segurança, auditoria, navegação e início | Aceita (CSP estrita e retenção pendentes) |

## Estados

- **Aceita**: aprovada pelo responsável.
- **Proposta**: recomendada, ainda sem aprovação formal. Pode ser usada
  provisoriamente, mas deve ser confirmada antes de virar regra.
- **Substituída por ADR-NNNN**: quando uma decisão muda, o arquivo antigo
  é mantido com esse estado e uma nova ADR é criada.

## Modelo

Use [`0000-modelo.md`](0000-modelo.md) para novas decisões.
