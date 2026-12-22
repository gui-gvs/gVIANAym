# Implantação do gVIANAym em VM Ubuntu (Azure)

**Estado:** roteiro preparado, **não executado**. A VM não estava acessível no momento da preparação (porta 22 não respondeu a partir da máquina de desenvolvimento). Nenhum comando abaixo foi testado na VM.

Este roteiro não contém segredos. Valores entre `< >` devem ser definidos na própria VM e nunca commitados.

## 0. Bloqueio a decidir antes de implantar

`next start` roda em modo de produção (documentação do Next, `next start`). Com `NODE_ENV=production`, `MAIL_TRANSPORT=demo` é recusado (ADR-0014, `src/shared/config/env.ts`), e a caixa simulada e o cadastro respondem 503. Opções:

- **A.** Manter `npm run start` e permitir o modo demo por uma variável explícita (por exemplo `ALLOW_DEMO_MAIL=true`), mudando a regra de produção. Exige alteração de código e atualização do ADR-0014.
- **B.** Rodar `npm run dev` na VM, que usa `NODE_ENV=development`. Não recomendado para acesso contínuo, mas não exige mudança de código.

Aguardar a decisão antes do passo 5.

## 1. Acesso e inspeção (somente leitura)

Conectar por SSH com a chave do responsável (host registrado em `known_hosts`: `20.84.93.22`; usuário e chave não estão nesta máquina). Depois:

```bash
uname -a; lsb_release -a; nproc; free -h; df -h
node -v; npm -v; git --version; docker --version; psql --version
systemctl list-units --type=service --state=running
sudo ss -ltnp            # portas ocupadas e processos
```

Não parar, reiniciar ou alterar nenhum serviço do TCC. Antes de usar uma porta, confirmar que está livre.

## 2. PostgreSQL próprio para o gVIANAym

Criar um papel e um banco só para o gVIANAym, sem tocar nos bancos existentes:

```sql
CREATE ROLE gvianaym LOGIN PASSWORD '<senha forte gerada na VM>';
CREATE DATABASE gvianaym OWNER gvianaym;
```

Verificar antes com `\l` e `\du` que nenhum banco ou papel com esses nomes já existe. Não usar o superusuário do outro projeto.

## 3. Código

```bash
git clone https://github.com/gui-gvs/gVIANAym.git ~/gvianaym   # ou pasta já existente
cd ~/gvianaym && git checkout main && git pull --ff-only
npm ci
```

## 4. Configuração (`.env.local` na VM, permissão 600)

Variáveis necessárias (nomes e formatos em `.env.example`):

- `DATABASE_URL=postgres://gvianaym:<senha>@localhost:5432/gvianaym`
- `APP_SECRET=<segredo gerado na VM, 32+ caracteres>`
- `MAIL_TRANSPORT=demo` (conforme decisão do passo 0)
- `SESSION_TTL_DAYS=14`

Nunca copiar `.env.local` do computador de desenvolvimento para a VM. Gerar o segredo na própria VM.

## 5. Migrações (só depois de confirmar o PostgreSQL)

```bash
pg_isready -h localhost -p 5432        # precisa responder "accepting connections"
npm run db:migrate                     # carrega .env.local automaticamente
```

Migrações esperadas: `0000_init_auth`, `0001_login_throttle`, `0002_demo_mailbox`. Conferir com `\dt` que as tabelas `users`, `user_roles`, `sessions`, `verification_codes`, `profiles`, `login_throttles` e `demo_mailbox` existem.

## 6. Verificação e build

```bash
npm run lint && npm run typecheck && npm test
npm run test:integration   # ATENÇÃO: só com TEST_DATABASE_URL apontando para um banco *_test dedicado
npm run build
```

Os testes de integração truncam tabelas. Não rodar com `DATABASE_URL` de um banco com dados.

## 7. Execução e acesso pelo navegador

Conforme a decisão do passo 0. Porta sugerida: a livre mais próxima de 3000, por exemplo `3100`, passada com `-p`. Acesso inicial por `http://<IP-da-VM>:<porta>/cadastro` após liberar a porta no NSG da Azure, somente se o responsável autorizar.

Subdomínio e proxy reverso: não configurar sem confirmar o DNS e não alterar a configuração de nginx ou Apache dos serviços do TCC.

## 8. Checklist de teste real

1. Abrir `/cadastro`, preencher com dados de teste e CPF válido gerado para teste. Não usar dados reais de terceiros.
2. Confirmar que o código aparece na "Caixa de entrada simulada" da tela de confirmação.
3. Confirmar o e-mail com o código e entrar.
4. Sair e entrar com o usuário (username), depois com o e-mail.
5. Testar recuperação de senha pela mesma caixa.
6. Conferir no banco: `SELECT count(*) FROM users;` e `SELECT count(*) FROM demo_mailbox;`.

Contas de demonstração não devem ser deixadas com credenciais fracas nem publicadas (AGENTS-gVIANAym §9).
