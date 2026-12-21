# ADR-0012: Segurança da autenticação (senhas, sessões, códigos e CPF)

- **Estado:** Aceita (implementação da Etapa 1). Itens marcados como **provisórios** precisam de confirmação do responsável.
- **Data:** 2026-12-21
- **Origem:** `AGENTS-gVIANAym.md` §7 (segurança) e §5 (configurações); `ARQUITETURA.md` §4.4 e D-008; `docs/adr/0008` (códigos e envio de e-mail).

## Decisão

### Senhas

- Hash com **argon2id** (biblioteca `argon2`, parâmetros padrão da biblioteca). Nunca armazenar a senha em claro.
- Política **provisória**: entre 8 e 128 caracteres. Não há regra de composição (AGENTS não define; mínimo de comprimento é a recomendação atual do NIST).
- Login com identificador desconhecido executa a mesma verificação de hash contra um hash fictício, para não revelar pela duração da resposta se a conta existe.
- Mensagem de falha de login é única: "E-mail, usuário ou senha inválidos." Não diz qual campo está errado.

### Sessões

- Token aleatório de 32 bytes, em base64url, entregue em cookie `gvianaym_session`.
- O banco guarda apenas o SHA-256 do token (`sessions.token_hash`). Vazamento do banco não entrega sessões válidas.
- Cookie `HttpOnly`, `SameSite=Lax`, `Path=/`, e `Secure` em produção.
- Duração **provisória**: 14 dias, configurável por `SESSION_TTL_DAYS`.
- Sessões são revogadas (campo `revoked_at`) no logout, na troca ou recuperação de senha (todas as outras), e pelo usuário na tela de sessões.
- Estado da conta é verificado a cada requisição autenticada: conta sem e-mail verificado não é ator válido.

### Proteção contra CSRF

- Requisições que alteram estado exigem `Content-Type: application/json`. Formulários HTML simples não conseguem enviar esse tipo sem preflight, e o `SameSite=Lax` cobre o restante.

### Códigos de verificação (ADR-0008)

- Seis dígitos gerados com `crypto.randomInt`. Validade de dez minutos. Reenvio só após sessenta segundos. Até cinco tentativas por código.
- Armazenado como HMAC-SHA256 com chave derivada de `APP_SECRET`, vinculado a finalidade, usuário e código. O código em claro nunca vai para o banco nem para logs.
- Comparação em tempo constante (`timingSafeEqual`).
- Pedidos de recuperação de senha respondem sempre da mesma forma, existindo ou não a conta.

### CPF

- Validação dos dígitos verificadores antes de qualquer gravação.
- `cpf_hash`: HMAC-SHA256 dos onze dígitos, com chave derivada de `APP_SECRET`. Usado só para unicidade.
- `cpf_encrypted`: AES-256-GCM com chave derivada de `APP_SECRET`, formato `v1:iv:tag:ciphertext`. Usado só para exibição mascarada e para o titular.
- Nunca aparece em resposta de API completo: a exibição é `***.***.***-DD` (dois últimos dígitos).
- CPF não é editável: a atualização de perfil rejeita esse campo.

### Envio de e-mail

- Adaptador SMTP (`nodemailer`) configurado por `SMTP_URL` e `MAIL_FROM`. Nenhum fornecedor é escolhido nesta etapa.
- Se o envio não estiver configurado ou falhar, a operação é cancelada e responde `SERVICE_UNAVAILABLE`. Cadastro e troca de e-mail são feitos dentro de transação, para que o envio falho desfaça a operação.
- Em testes, o envio é substituído por um transporte em memória.
- Modo `demo` (ADR-0014): a mensagem é gravada numa caixa de entrada simulada no banco e exibida no próprio site. Não há envio real. Recusado em produção.

### Segredos

- `APP_SECRET` (mínimo de 32 caracteres) é obrigatório. Deriva as chaves de HMAC e de cifragem, separadas por finalidade.
- Sem valor padrão. A aplicação não sobe sem ele quando um fluxo de autenticação é usado.

## Consequências

- Rotação de `APP_SECRET` invalida códigos pendentes e exige recifrar CPFs. Isso precisa de procedimento próprio antes de produção (pendência).
- Limitação de tentativas de login por identificador implementada (ADR-0013). Limite por IP continua pendente: depende de definir confiança nos cabeçalhos do proxy de produção.
- Respostas de e-mail existente no cadastro: o cadastro informa "e-mail já cadastrado". Enumeração de contas é um risco aceito provisoriamente até decisão de produto.

## Alternativas consideradas

- Serviço gerenciado de autenticação: rejeitado nesta etapa (ADR-0001).
- JWT como sessão: rejeitado; sessões no banco permitem listar e revogar, exigência do requisito §4.
- Armazenar o código de verificação em claro: rejeitado.
