# ADR-0024: Segurança, auditoria, navegação e início

- **Status:** aceita
- **Data:** 2026-12-22
- **Etapa:** 11 (segurança, auditoria, fechamento do produto)

## 1. Contexto

A Etapa 11 fecha o produto: trilha de auditoria (ARQUITETURA §5), cabeçalhos de segurança (AGENTS §7), verificação de isolamento entre usuários (REQUISITOS §18), navegação entre áreas e painel inicial com dados reais (REQUISITOS §19 e §20). Antes desta etapa não havia navegação entre áreas nem tela inicial de personal ou de aluno.

## 2. Decisões

### 2.1 Trilha de auditoria
- Tabela `audit_events`: quem (`actor_id`), o quê (`action`), sobre o quê (`target_type`, `target_id`), quando e um `metadata` com códigos.
- **Sem dados pessoais.** `metadata` guarda só códigos, como o tipo de exportação. Teste garante que e-mails não aparecem na trilha.
- Ações registradas: criação de código de conexão, confirmação de vínculo, encerramento de vínculo, bloqueio e desbloqueio, exportações (CSV e PDF), remoção de avaliação, arquivamento de anotação, pedido e cancelamento de exclusão de conta.
- Exportações são registradas **depois** da checagem de permissão. Tentativa recusada não gera registro de exportação.
- A aplicação não apaga a trilha. Não há tela de consulta para a equipe ainda (pendência).

### 2.2 Cabeçalhos HTTP
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` sem câmera, microfone, localização e pagamento, `Cross-Origin-Opener-Policy: same-origin`.
- **Content-Security-Policy estrita não aplicada.** O Next injeta scripts de hidratação inline. Uma política sem nonce quebraria a interface. A política com nonce exige ajuste no layout e fica como pendência.
- `Strict-Transport-Security` não é definido aqui: depende do domínio e da hospedagem (pendente, ARQUITETURA §10).

### 2.3 Isolamento e permissões
- `tests/integration/security.test.ts` verifica: visitante sem sessão recebe `UNAUTHENTICATED` em todas as áreas com dados pessoais; personal sem vínculo não lê metas, medidas, observações, conversas nem exportações de aluno; aluno não acessa áreas do personal nem dados de outro aluno; conversa é do par.
- Regras por módulo estão nos ADRs 0017 a 0023.

### 2.4 Navegação e início
- Layouts `src/app/personal/layout.tsx` e `src/app/aluno/layout.tsx` com barra de navegação. O item ativo recebe `aria-current`, não só cor.
- Início do personal (`/personal`): alunos ativos e bloqueados, treinos em aberto, conversas recentes, nota média.
- Início do aluno (`/aluno`): treinos em aberto, personais, avisos e metas em andamento.
- Os dados vêm dos mesmos serviços das telas correspondentes, então as permissões valem também no início.

### 2.5 Exclusão de conta
- O fluxo existente permanece: pedido com senha leva a conta a `pending_deletion`; cancelar restaura a conta. Nenhum dado é apagado fisicamente, por causa da retenção (PROGRESSO 6.2, item 11).
- Pedido e cancelamento ficam na trilha de auditoria.

### 2.6 Dependências
- `npm audit --omit=dev`: 0 vulnerabilidades em dependências de produção nesta data.

## 3. Pendências
- Content-Security-Policy com nonce.
- Política de retenção por categoria de dado (LGPD, REQUISITOS §21) e processo real de exclusão física.
- Política de backup e restauração (REQUISITOS §21, §19).
- Tela de consulta da trilha de auditoria para a equipe.
- Limpeza automática de pedidos de exclusão vencidos (hoje: depende de ação manual).
- Acessibilidade específica e preferências (REQUISITOS §21).
- Modelos de relatório confirmados pelo responsável (ADR-0023).

## 4. Verificação
- `tests/integration/security.test.ts`: 6 testes.
- `tests/e2e/produto.spec.ts`: redirecionamento de visitante, cabeçalhos, início e registro de medida, exportação CSV.
