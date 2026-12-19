# gVIANAym — Documento Mestre de Requisitos

**Tipo:** Especificação funcional e regras de negócio  
**Projeto:** gVIANAym  
**Versão:** 1.0 — levantamento inicial consolidado  
**Status:** Requisitos principais levantados; decisões técnicas de implementação ainda podem ser refinadas.

---

## 1. Objetivo do projeto

O **gVIANAym** é uma plataforma de gestão de acompanhamento físico que conecta personal trainers e alunos. O sistema deverá permitir que profissionais organizem alunos, exercícios, treinos, aulas, grupos, metas e avaliações, enquanto os alunos acompanham suas atividades, registram resultados e visualizam sua evolução.

O sistema deve priorizar:

- Facilidade de uso.
- Separação clara das permissões de alunos e personais.
- Preservação do histórico.
- Segurança e privacidade dos dados.
- Experiência adequada para computador e celular.
- Interface esportiva, premium, minimalista e sem excesso de elementos.

Este documento registra decisões tomadas no levantamento. **Não trate sugestões técnicas ou itens marcados como pendentes como requisitos já aprovados.**

## 2. Identidade visual e experiência

### 2.1 Marca

- Nome oficial: **gVIANAym**.
- Direção visual: **Red Core**.
- Paleta de referência:
  - Preto: `#151515` — aproximadamente 60%.
  - Vermelho: `#D71920` — aproximadamente 25%.
  - Branco: `#FFFFFF` — aproximadamente 15%.
- Estilo: premium, esportivo, minimalista e organizado.
- A navegação deve ser simples, com foco em UX.

### 2.2 Experiências por perfil

**Personal**
- Experiência prioritariamente desktop.
- Painel administrativo para gerenciar alunos, treinos, aulas, evolução e configurações.
- Navegação curta sugerida: Início, Alunos, Treinos, Aulas, Evolução e Configurações.
- Pesquisa e notificações no cabeçalho.

**Aluno**
- Experiência prioritariamente mobile.
- Interface simples e direta.
- Menu inferior sugerido: Início, Meu treino, Evolução e Perfil.

Os menus acima são referências de UX já discutidas, mas a composição final pode ser ajustada durante o design.

## 3. Tipos de conta, papéis e planos

1. Uma conta pode possuir simultaneamente as funções de **aluno** e **personal**.
2. O usuário não escolhe livremente ser personal durante o cadastro.
3. A função de personal é habilitada após a contratação do software e ativação pelo responsável/administrador do gVIANAym.
4. Um usuário que já seja aluno poderá tornar-se personal se o plano contratado permitir.
5. A área administrativa exclusiva do gVIANAym **não será implementada inicialmente**.
6. Apesar da ausência do painel administrativo na primeira versão, deverá existir um procedimento seguro e controlado para as operações internas indispensáveis, como ativar personais e administrar a biblioteca central. O procedimento concreto ainda precisa ser definido.

**Não inventar planos, preços, cobrança, limites por plano ou automação de contratação:** esses detalhes ainda não foram especificados.

## 4. Cadastro, autenticação e perfil

### 4.1 Cadastro

Campos definidos:

- CPF.
- Nome completo.
- Data de nascimento.
- E-mail.
- Nome de usuário.
- Senha.
- Confirmação de senha.

Regras:

- CPF válido e único.
- E-mail único.
- Nome de usuário único.
- Senha armazenada com hash seguro.
- Verificação do e-mail obrigatória antes de liberar o acesso.
- Tipo de conta/função não é escolhido livremente pelo usuário no cadastro.

### 4.2 Login e recuperação

- Login por e-mail **ou** nome de usuário, mais senha.
- Recuperação de senha por **código enviado por e-mail**.
- Autenticação em duas etapas (2FA) não será implementada inicialmente.

### 4.3 Perfil

O perfil deverá permitir:

- Alterar nome de usuário.
- Alterar e-mail, exigindo verificação do novo endereço.
- Alterar nome completo.
- Adicionar ou alterar foto/avatar (opcional).
- Visualizar data de nascimento.
- Alterar senha.
- Exigir senha atual para alterações importantes.
- Visualizar sessões ativas e encerrar outras sessões.
- Configurar preferências de notificações e acessibilidade.
- Visualizar data de criação da conta.
- Solicitar exclusão da conta.
- Encerrar sessão.

O CPF deverá ser protegido e não poderá ser editado diretamente pelo fluxo comum de perfil.

## 5. Exclusão de conta

1. O usuário poderá solicitar a exclusão da conta.
2. Após a solicitação, haverá **7 dias de período de recuperação**.
3. Durante esse período, o usuário poderá recuperar a conta.
4. Depois dos 7 dias, a conta e os dados pessoais serão excluídos definitivamente, respeitando obrigações legais de retenção.
5. A implementação deverá considerar a LGPD, definir quais dados precisam ser eliminados ou retidos por obrigação legal e registrar o estado da solicitação.

O fluxo exato de confirmação, comunicação por e-mail e tratamento de dados relacionados a outros usuários deverá ser detalhado na implementação, sem contrariar a regra acima.

## 6. Conexão entre personal e aluno

### 6.1 Criação e confirmação do vínculo

1. O personal gera um código de conexão.
2. O aluno informa o código na própria conta.
3. Antes de confirmar, o aluno visualiza a identificação/nome do personal.
4. O aluno confirma a conexão.
5. Após a confirmação, o personal passa a visualizar o aluno em sua área.

Regras:

- O código expira em 24 horas.
- O código é de uso único.
- Um aluno pode ter no máximo **dois personais ativos**.
- Um aluno pode ter somente **um vínculo ativo com cada personal**.
- Tanto o aluno quanto o personal podem encerrar o vínculo.
- Não deve ser permitido criar vínculos duplicados.
- O acesso a dados depende de vínculo ativo e das permissões definidas.

### 6.2 Encerramento do vínculo

Quando um vínculo é encerrado:

- O aluno mantém seus registros de evolução.
- O aluno deixa de ter acesso aos treinos antigos daquele personal.
- O personal perde acesso aos dados do aluno.
- Uma conexão futura com o mesmo personal começa como um vínculo novo.
- O histórico do vínculo anterior não é recuperado automaticamente.

O sistema deverá distinguir conta, vínculo e histórico de cada vínculo, evitando misturar períodos diferentes de acompanhamento.

### 6.3 Dois personais

Quando um aluno possui dois personais ativos:

- Ambos podem visualizar todos os dados/treinos do aluno enquanto os vínculos estiverem ativos.
- Cada personal só pode editar os treinos que ele próprio criou.
- Cada treino deve identificar seu autor/responsável.
- Um personal não pode editar treinos criados pelo outro.
- O histórico deve preservar a autoria.
- Não existe, até o momento, uma regra de divisão obrigatória por modalidade (por exemplo, musculação e condicionamento).

## 7. Bloqueio

- O personal pode bloquear um aluno.
- O bloqueio impede novas conexões e o envio de mensagens.
- O personal pode desbloquear o aluno quando quiser.
- A implementação deve impedir que o bloqueio seja contornado por uma conversa já existente ou por uma nova tentativa de conexão.
- Ainda não foi definida uma política equivalente de bloqueio iniciado pelo aluno.

## 8. Biblioteca de exercícios

Existirão duas bibliotecas:

### 8.1 Biblioteca central

- Será administrada pela equipe responsável pelo gVIANAym.
- Os exercícios ficam disponíveis para alunos e personais.
- A biblioteca deverá conter informações e conteúdo demonstrativo.
- A área administrativa completa para gerenciá-la não será implementada inicialmente; será necessário definir um procedimento interno seguro para alimentar e manter o catálogo.

### 8.2 Biblioteca particular do personal

- Cada personal poderá manter seus próprios exercícios.
- Exercícios particulares são controlados pelo personal criador.
- Outro personal só poderá utilizar um exercício particular se o criador autorizar.
- A autorização deverá ser respeitada também na atribuição e reutilização dos exercícios.

### 8.3 Informações de um exercício

O cadastro completo de exercícios deverá suportar:

- Nome.
- Descrição.
- Séries.
- Repetições.
- Peso/carga recomendada.
- Descanso.
- Grupo muscular.
- Imagens.
- Vídeos.

A biblioteca deve permitir que o personal selecione exercícios ao montar treinos.

## 9. Criação e gerenciamento de treinos

O personal poderá:

- Criar treinos personalizados.
- Selecionar exercícios da biblioteca central ou de sua biblioteca particular, conforme permissões.
- Definir séries, repetições, carga recomendada e observações.
- Salvar e reutilizar treinos.
- Editar treinos.
- Duplicar treinos.
- Programar treinos em datas específicas.
- Atribuir treinos a alunos e grupos.

### 9.1 Duplicação

Ao duplicar um treino, o sistema deverá manter o nome original e acrescentar um sufixo sequencial:

- `Hipertrofia A clone 1`
- `Hipertrofia A clone 2`
- `Hipertrofia A clone 3`

A numeração deve ser incrementada automaticamente, sem reutilizar um número já ocupado para aquele treino.

### 9.2 Edição e preservação do histórico

- Alterações em um treino já atribuído atualizam a versão atual do treino do aluno.
- Registros antigos e treinos concluídos devem ser preservados.
- A atualização não pode reescrever retroativamente a execução passada do aluno.
- Um personal não pode alterar um treino enquanto o aluno estiver realizando-o.
- A edição deverá aguardar o término da execução.
- O personal só pode editar treinos de sua própria autoria.

**Orientação de implementação:** considerar versionamento de treinos ou snapshots de execução para preservar exatamente o conteúdo que o aluno recebeu e realizou. Essa é uma recomendação técnica para cumprir as regras, não uma tecnologia obrigatória já escolhida.

## 10. Programação e datas dos treinos

Existem dois tipos de programação:

1. **Treino com período específico:** o personal define as datas. O aluno não pode alterar o período.
2. **Treino com início flexível:** o aluno pode escolher a data de início dentro dos próximos 7 dias.

O sistema deverá deixar claro ao aluno qual tipo de programação foi definido pelo personal.

### 10.1 Status de execução

- Ao chegar a data programada, o treino fica pendente.
- Permanece pendente durante um dia.
- Se não for realizado dentro desse período, passa automaticamente para **não realizado**.
- O horário exato da transição deve ser definido na implementação, usando uma regra consistente de fuso horário e calendário.
- Um treino marcado como não realizado só pode ser reaberto pelo personal.

Não presumir que o aluno pode reabrir ou remarcar um treino sem autorização.

## 11. Execução de treinos pelo aluno

O aluno poderá:

- Visualizar o treino do dia.
- Iniciar a execução.
- Marcar o treino como realizado.
- Registrar o tempo gasto.
- Registrar cargas utilizadas.
- Registrar uma carga geral por exercício ou uma carga diferente para cada série.
- Pausar o treino.
- Ao pausar o treino, o cronômetro também deve pausar.
- Consultar observações do personal.

Regras:

- O personal não acompanha a execução em tempo real.
- O personal visualiza os dados da execução depois que o aluno finalizar.
- O personal não pode editar o treino enquanto ele estiver em execução.
- O histórico da execução deve ser preservado.

## 12. Grupos e aulas compartilhadas

### 12.1 Grupos

- Personal e administrador podem criar grupos. Como o painel administrativo não será implementado inicialmente, a criação por administrador fica dependente do mecanismo administrativo futuro.
- Um aluno pode participar de vários grupos.
- O personal pode adicionar e remover alunos.
- O aluno pode sair de um grupo.
- O personal pode atribuir treinos a grupos.
- Cada aluno mantém seus registros e resultados individuais, mesmo quando recebe um treino compartilhado.

### 12.2 Aulas compartilhadas

- O personal pode selecionar vários alunos e atribuir uma mesma aula/treino.
- A aula compartilhada pode conter exercícios diferentes para cada aluno.
- Os registros de execução permanecem individuais.
- Compartilhar uma aula não deve misturar resultados ou dados privados dos participantes.

### 12.3 Comunicados de grupo

- O personal pode publicar avisos para todos os alunos de um grupo.
- Os avisos aparecem em uma área de comunicados do grupo.
- Cada aluno pode configurar se deseja receber notificações desses comunicados.
- A preferência de notificação não deve impedir o aluno de consultar o comunicado dentro da área do grupo.

## 13. Metas

Existem dois tipos de metas:

### 13.1 Metas pessoais

- Criadas pelo próprio aluno.
- O aluno escolhe quais metas pessoais deseja compartilhar com seus personais.
- Metas não compartilhadas não devem ser exibidas aos personais.

### 13.2 Metas do personal

- Criadas pelo personal para o aluno.
- Devem ser acompanháveis pelo aluno e pelo personal responsável, respeitando permissões.

### 13.3 Campos de meta

Estrutura prevista:

- Nome.
- Descrição.
- Data de início.
- Prazo.
- Responsável.
- Progresso.
- Status.

Exemplos de finalidade: frequência, desempenho e condicionamento físico.

## 14. Evolução e medidas corporais

O aluno poderá:

- Registrar peso.
- Registrar altura.
- Registrar medidas corporais.
- Consultar histórico de evolução.
- Visualizar gráficos de todos os próprios dados.

Regras:

- O aluno pode registrar medidas quando quiser.
- É recomendado seguir a frequência solicitada pelo personal.
- O personal não visualiza último acesso nem status online do aluno.
- Ao encerrar um vínculo, o aluno mantém os registros de evolução.
- O acesso do personal aos dados depende do vínculo ativo.

## 15. Comunicação

### 15.1 Chat

- Chat entre personal e aluno.
- O chat permite somente texto.
- Deve existir histórico de mensagens.
- O bloqueio impede o envio de novas mensagens.
- O encerramento do vínculo e as regras de acesso ao histórico do chat ainda precisam ser detalhados na implementação, sem reabrir o acesso do personal aos dados do aluno após o encerramento.

### 15.2 Observações e avisos

- O personal pode registrar observações e orientações para o aluno.
- Pode enviar avisos sobre alterações de treino e recomendações individuais.
- O personal escolhe a visibilidade de cada anotação.
- Comunicados de grupo ficam na área própria do grupo.

## 16. Avaliações de personais

- O aluno pode avaliar o personal com nota e comentário.
- As avaliações ficam públicas no perfil do personal.
- O personal pode responder publicamente.
- Recomenda-se permitir avaliações somente de alunos que tiveram vínculo com o personal, para reduzir avaliações falsas. Essa recomendação precisa ser confirmada como regra antes de ser implementada.
- Critérios de edição, remoção, denúncia e moderação de avaliações ainda não foram definidos.

## 17. Relatórios e exportação

O sistema deverá permitir exportar:

### PDF
Relatórios organizados e adequados para leitura ou impressão. Podem incluir, conforme permissões:

- Identificação do aluno e do personal.
- Histórico de treinos.
- Frequência.
- Evolução e medidas.
- Metas e progresso.
- Avaliações e observações pertinentes.

### CSV
Dados tabulares para análise em Excel ou Google Planilhas, por exemplo:

- Lista de alunos.
- Histórico de treinos.
- Registros de medidas.
- Frequência.
- Resultados de avaliações.

A exportação deverá respeitar as permissões de acesso. Cada personal só poderá exportar dados aos quais tem acesso. O aluno só poderá exportar seus próprios dados, se a funcionalidade for disponibilizada em sua interface.

O conteúdo exato de cada modelo de relatório ainda deverá ser especificado.

## 18. Permissões e privacidade — regras essenciais

Implementar autorização no backend, não apenas ocultando botões na interface.

Regras mínimas:

1. Aluno só pode consultar e alterar seus próprios registros, exceto informações explicitamente compartilhadas.
2. Personal só acessa dados de alunos com vínculo ativo.
3. Personal só edita treinos criados por ele.
4. Os dois personais podem visualizar os dados do aluno enquanto ambos tiverem vínculo ativo, mas não podem editar os treinos um do outro.
5. Metas pessoais só ficam visíveis ao personal quando o aluno as compartilhar.
6. Anotações respeitam a visibilidade escolhida pelo autor.
7. O encerramento do vínculo revoga o acesso do personal.
8. Exercícios particulares só podem ser usados por outros personais mediante autorização.
9. Bloqueio impede novas conexões e mensagens.
10. Exportações respeitam as mesmas permissões de leitura.
11. Histórico concluído não pode ser alterado retroativamente por edição de treino.
12. Dados de alunos diferentes nunca devem ser misturados em grupos, aulas ou relatórios.

## 19. Funcionalidades previstas para o personal

Resumo:

- Painel inicial.
- Gerenciamento de alunos.
- Perfil e histórico do aluno.
- Biblioteca central e biblioteca particular.
- Criação e edição de treinos.
- Duplicação de treinos.
- Programação.
- Aulas compartilhadas.
- Grupos.
- Metas.
- Acompanhamento de evolução.
- Controle de presença/frequência.
- Anotações privadas com visibilidade configurável.
- Chat e comunicados.
- Avaliações públicas e respostas.
- Relatórios PDF e CSV.
- Arquivamento de alunos.
- Backup.

**Nota:** backup foi mencionado como funcionalidade desejada, mas política, frequência, retenção e processo de restauração ainda não foram definidos.

## 20. Funcionalidades previstas para o aluno

Resumo:

- Início e treino do dia.
- Execução e pausa de treino.
- Registro de tempo e cargas.
- Histórico de treinos.
- Calendário e próximos treinos.
- Evolução e gráficos.
- Registro de medidas.
- Metas pessoais e metas do personal.
- Compartilhamento seletivo de metas pessoais.
- Comunicados de grupos.
- Preferências de notificação.
- Chat com personal.
- Perfil, segurança e exclusão de conta.
- Avaliação pública do personal.

## 21. Itens não definidos ou a confirmar

Não inventar decisões para os itens abaixo. Marcar como pendentes e propor uma implementação conservadora quando necessário:

- Stack tecnológica, arquitetura de deploy e infraestrutura.
- Planos, preços, cobrança, pagamentos e limites de contratação.
- Procedimento interno para ativar personais antes de existir painel administrativo.
- Como a equipe do gVIANAym administrará a biblioteca central na primeira versão.
- Se o aluno pode iniciar bloqueio contra personal.
- Regras de moderação, denúncia, edição e remoção de avaliações.
- Se a avaliação exige vínculo anterior (recomendação ainda não aprovada).
- Regras de acesso e retenção do histórico de chat após encerramento de vínculo.
- Conteúdo exato e modelos dos relatórios PDF/CSV.
- Política de backup e restauração.
- Fuso horário e horário exato para a mudança de pendente para não realizado.
- Tratamento de treinos que atravessam meia-noite ou dias sem atividade.
- Limites de tamanho, formato e armazenamento de imagens/vídeos.
- Política de armazenamento e entrega de mídia.
- Regras detalhadas de presença e frequência.
- Acessibilidade e preferências específicas.
- Fluxo de verificação de e-mail, expiração e reenvio de códigos.
- Processo de confirmação e recuperação da exclusão de conta.
- Requisitos legais e prazos de retenção aplicáveis a cada categoria de dado.

## 22. Orientações para Claude Code

Use este documento como fonte principal dos requisitos do produto.

### Antes de implementar

1. Inspecione o repositório e identifique a stack, estrutura, padrões existentes e funcionalidades já implementadas.
2. Leia `README.md`, instruções de agentes (`AGENTS.md`, se existir), configurações e documentação existente.
3. Não substitua tecnologias ou reestruture o projeto sem justificar e pedir confirmação quando a mudança for significativa.
4. Compare o estado atual do código com os requisitos deste documento.
5. Produza um diagnóstico com:
   - O que já existe.
   - O que está incompleto.
   - O que está ausente.
   - Riscos de segurança e integridade.
   - Ordem recomendada de implementação.
6. Identifique conflitos entre o código atual e este documento antes de alterar dados ou comportamento.

### Durante a implementação

- Trabalhe em etapas pequenas e verificáveis.
- Preserve funcionalidades existentes que não conflitem com os requisitos.
- Não apague dados, tabelas ou registros sem autorização explícita.
- Faça backup antes de migrações destrutivas ou alterações de dados.
- Não exponha segredos, tokens, senhas ou dados pessoais em logs, commits ou respostas.
- Valide permissões no backend.
- Use migrações versionadas para mudanças no banco.
- Preserve autoria e histórico de treinos.
- Não implemente funcionalidades pendentes como se já estivessem aprovadas.
- Ao encontrar ambiguidade que afete dados, segurança, cobrança ou permissões, pare e apresente a dúvida antes de decidir.
- Adicione testes para regras de negócio e controle de acesso.
- Atualize a documentação quando implementar ou alterar uma funcionalidade.

### Ordem sugerida de trabalho

A ordem final depende do diagnóstico do repositório, mas uma sequência possível é:

1. Estrutura base, autenticação e perfis.
2. Papéis, permissões e vínculos personal-aluno.
3. Biblioteca central e biblioteca particular.
4. Criação, versionamento e atribuição de treinos.
5. Execução de treinos e histórico.
6. Grupos, aulas e comunicados.
7. Metas, evolução e medidas.
8. Chat, bloqueio e avaliações.
9. Relatórios PDF/CSV.
10. Exclusão de conta, auditoria, segurança e testes finais.

Não iniciar uma reescrita completa automaticamente. Primeiro diagnosticar e propor um plano compatível com o repositório existente.

---

## 23. Critérios gerais de aceite

Uma funcionalidade só deve ser considerada concluída quando:

- O fluxo principal funciona na interface.
- As permissões são verificadas no backend.
- Os estados de erro e sucesso são tratados.
- Os dados permanecem consistentes.
- O histórico relevante é preservado.
- Existem testes adequados para as regras críticas.
- A documentação correspondente foi atualizada.

**Regra central do projeto:** a experiência pode ser simples, mas as permissões, a autoria dos dados e a preservação do histórico precisam ser rigorosas.
