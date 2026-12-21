# ADR-0008: Decisões provisórias de autenticação

- **Estado:** Aceita para a Etapa 1 (implementada: cadastro, verificação, entrada, recuperação, conta)
- **Data:** 2026-12-19
- **Origem:** autorização expressa do responsável

## Decisão

- Identificadores e código em inglês; interface e mensagens em português brasileiro.
- Planejar suporte PWA para aluno sem bloquear os fluxos web atuais.
- Códigos de verificação com seis dígitos, validade de dez minutos, reenvio após sessenta segundos e até cinco tentativas por código.
- Integrar envio de e-mail por adaptador configurável via ambiente, sem vinculação a fornecedor ou contratação de serviço.

## Consequências

Entrega real de e-mail depende de configuração operacional válida. Sem ela, os fluxos de verificação e recuperação devem falhar com segurança; não revelar códigos em interface ou logs.
