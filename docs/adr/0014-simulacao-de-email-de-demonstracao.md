# ADR-0014: Simulação de e-mail para demonstração

- **Estado:** Aceita (projeto de estudo e demonstração)
- **Data:** 2026-12-21
- **Origem:** pedido do responsável: o projeto é exclusivamente para estudo e demonstração, não envia e-mails reais, e a confirmação precisa funcionar dentro do próprio site. Complementa ADR-0008 e ADR-0012.

## Contexto

O cadastro exige confirmação por e-mail, mas o projeto não tem provedor de e-mail nem
domínio. Sem SMTP, o transporte padrão era `unavailable`, e o cadastro falhava. Além disso,
a configuração ausente (`DATABASE_URL`, `APP_SECRET`) fazia a rota responder `500 INTERNAL_ERROR`
sem registrar a causa, o que tornava o erro impossível de diagnosticar pelo terminal.

## Decisão

- Novo transporte `demo` (`MAIL_TRANSPORT=demo`). A "mensagem enviada" é gravada na tabela
  `demo_mailbox` do PostgreSQL (migração `0002_demo_mailbox`). Nenhuma mensagem sai do sistema.
- Padrão quando `MAIL_TRANSPORT` não é definido: `smtp` se `SMTP_URL` existir; fora de produção,
  `demo`; em produção, `unavailable`.
- `demo` é recusado em produção (`NODE_ENV=production`): os códigos ficariam visíveis.
- A rota `GET /api/v1/demo/mailbox?email=` lista as mensagens (até 10, mais recentes primeiro).
  Fora do modo demo responde `404`, como se a rota não existisse.
- A interface mostra a "Caixa de entrada simulada" nas telas de confirmação de e-mail e de
  recuperação de senha, com o código de 6 dígitos em destaque. A caixa atualiza a cada 5 s.
- O código em claro fica em `demo_mailbox.body`. Isso só é aceitável porque o modo é de demonstração.
  O banco de produção nunca tem esse modo ativo.
- Configuração ausente agora responde `503 SERVICE_UNAVAILABLE` com a mensagem
  "Configuração do servidor incompleta. Veja as variáveis em .env.example.", e o log registra
  `config.invalid` com os nomes das variáveis (nunca os valores).
- Falhas inesperadas registram `detail` com o código técnico mais interno da cadeia de erros
  (SQLSTATE, como `42P01` para tabela inexistente, ou código de rede, como `ECONNREFUSED`).
  Mensagens de erro não entram no log, porque podem conter SQL ou dados pessoais.

## Consequências

- Cadastro, confirmação, recuperação e login funcionam de ponta a ponta sem SMTP.
  A verificação ocorre com PostgreSQL real (testes de integração e E2E).
- A confirmação de e-mail é **simulada**: a posse do endereço não é provada de fato. Isso é
  registrado em `PROGRESSO.md` e na documentação de cada tela. Não deve ser usado com e-mails reais
  de terceiros.
- Trocar para envio real exige apenas `MAIL_TRANSPORT=smtp` com `SMTP_URL` e `MAIL_FROM`,
  sem mudança de código. A caixa de demonstração deixa de ser exibida (rota 404).
- O transporte `outbox` (arquivos) continua disponível para desenvolvimento, mas o E2E deixou de usá-lo.

## Alternativas consideradas

- **Devolver o código na resposta da API do cadastro:** mais simples, mas mistura a demonstração com
  o contrato da API e facilita uso indevido se a rota for mantida em produção.
- **Gravar em arquivos (`outbox`) e ler pela interface:** descartado. Persistência local em arquivo
  não é o padrão do projeto (AGENTS: nada de simular persistência com estado local).
- **Mock de e-mail sem persistência:** descartado. O código não sobreviveria a outra requisição.
