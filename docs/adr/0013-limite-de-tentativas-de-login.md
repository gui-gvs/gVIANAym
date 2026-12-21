# ADR-0013: Limite de tentativas de login por identificador

- **Estado:** Aceita
- **Data:** 2026-12-21
- **Origem:** pedido do responsável para tratar a ausência de rate limiting no login (`PROGRESSO.md`, item de segurança); `AGENTS-gVIANAym.md` §7; ADR-0012.

## Contexto

Até a Etapa 1, o login não tinha limite de tentativas. Isso permite tentar
senhas sem freio contra qualquer conta. O limite precisa valer com várias
instâncias da aplicação, então não pode ficar só em memória. Também não pode
revelar se um e-mail ou usuário está cadastrado.

## Decisão

- Contagem de falhas por identificador (e-mail ou usuário), normalizado em
  minúsculas e sem espaços. A chave guardada é HMAC-SHA256 com uma chave
  derivada própria (`loginThrottle`), então o identificador não fica em claro
  no banco.
- Após **5 falhas em 15 minutos**, o identificador fica bloqueado por **15 minutos**.
  Durante o bloqueio, a resposta é `RATE_LIMITED` (HTTP 429), mesmo com a senha
  correta.
- O limite vale para identificadores inexistentes também, então a resposta não
  diferencia conta existente de inexistente.
- Login com senha correta zera a contagem, inclusive quando o e-mail ainda não foi confirmado.
- O estado vive na tabela `login_throttles` (migração `0001_login_throttle`).
  A falha é gravada em transação com `FOR UPDATE`, para que falhas simultâneas não percam contagem.

Constantes em `src/modules/auth/rules.ts`: `LOGIN_MAX_FAILURES`, `LOGIN_WINDOW_MS`, `LOGIN_LOCK_MS`.

## Consequências

- Protege contas contra tentativas automatizadas com senhas comuns.
- **Trade-off:** quem conhece o e-mail de uma conta consegue bloquear a entrada
  dela por 15 minutos. Isso é uma negação de serviço localizada. É o custo aceito
  até existir limite por IP.
- Limite por IP ainda não está implementado. Depende de definir em quais
  cabeçalhos de proxy a aplicação pode confiar em produção, o que ainda não existe.
  Fica como pendência em `PROGRESSO.md`.
- Testes de integração cobrem bloqueio, expiração, janela de contagem, zeramento
  no sucesso, identificador inexistente e ausência de e-mail em claro
  (`tests/integration/login-throttle.test.ts`).

## Alternativas consideradas

- **Limite em memória do processo:** descartado. Não vale com várias instâncias e perde o estado a cada reinício (AGENTS: não simular persistência com estado local).
- **Limite só por IP:** não escolhido agora. Depende de cabeçalhos de proxy ainda não definidos e de IP confiável.
- **Atraso progressivo (backoff) em vez de bloqueio:** mais brando contra negação de serviço, mas mais complexo de testar e com ganho pequeno para o escopo atual. Pode ser revisto.
