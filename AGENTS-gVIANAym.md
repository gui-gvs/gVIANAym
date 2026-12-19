# AGENTS.md --- Diretrizes permanentes do projeto gVIANAym

Este arquivo contém as instruções permanentes para agentes de código que
trabalharem neste repositório. Leia-o antes de analisar, planejar ou
modificar qualquer parte do projeto e consulte-o novamente durante a
implementação.

## 1. Objetivo do projeto

Desenvolver o **gVIANAym**, uma plataforma real para personal trainers e
alunos. A aplicação deve reproduzir a experiência visual do protótipo
criado na Base44, mas com implementação própria, arquitetura
consistente, persistência real, autenticação, autorização e regras de
negócio aplicadas no backend.

O protótipo da Base44 é uma **referência visual e de experiência**, não
uma especificação técnica nem prova de que suas funcionalidades estejam
implementadas. A gravação e as telas fornecidas pelo usuário devem
orientar a reprodução visual. O documento mestre de requisitos do
gVIANAym é a referência para as regras de negócio.

## 2. Conduta obrigatória antes de alterar o projeto

Antes de escrever ou modificar código:

1.  Leia este `AGENTS.md` e os demais arquivos de orientação aplicáveis.
2.  Inspecione a estrutura completa do repositório.
3.  Identifique a stack, os comandos de execução, os testes, o backend,
    o frontend, o banco de dados e as integrações existentes.
4.  Leia README, documentação, configurações e arquivos relevantes.
5.  Identifique o que já funciona, o que está incompleto e o que falta.
6.  Compare o estado atual com os requisitos documentados.
7.  Apresente um diagnóstico e um plano de implementação priorizado.

**Não comece por uma reestruturação geral. Não substitua a stack sem
justificativa técnica e autorização do usuário.** Não faça alterações
destrutivas durante a etapa de diagnóstico.

Ao encontrar requisito ambíguo ou decisão ainda não aprovada, registre a
dúvida e pergunte antes de implementar a parte afetada. Não transforme
suposições em requisitos.

## 3. Identidade visual RED CORE

A aplicação deve manter a identidade visual observada no protótipo
Base44.

### Paleta

-   Preto: `#151515`
-   Vermelho: `#D71920`
-   Branco: `#FFFFFF`

Proporção visual de referência:

-   60% preto.
-   25% vermelho.
-   15% branco.

### Direção visual

-   Premium, esportiva, minimalista e moderna.
-   Fundo predominantemente preto.
-   Cartões em tons escuros.
-   Vermelho para ações principais, progresso, indicadores e destaques.
-   Texto branco e cinza com hierarquia clara.
-   Bordas discretas, cantos moderadamente arredondados e sombras sutis.
-   Tipografia moderna e legível.
-   Ícones simples e consistentes.
-   Gráficos integrados à identidade visual.

Evitar gradientes exagerados, cores aleatórias, excesso de cartões,
animações desnecessárias e aparência de dashboard genérico. Não
redesenhar livremente a interface quando houver referência visual
disponível. Comparar a implementação com a gravação e as capturas da
Base44.

## 4. Experiências e navegação

A aplicação possui duas experiências principais.

### Personal --- desktop e notebook

Menu lateral:

-   Início
-   Alunos
-   Treinos
-   Aulas
-   Evolução
-   Configurações

Cabeçalho com pesquisa, notificações, perfil e ações rápidas.

### Aluno --- celular

Menu inferior:

-   Início
-   Meu treino
-   Evolução
-   Perfil

A experiência do aluno também deve funcionar em telas maiores. A
responsividade deve reorganizar navegação, conteúdo e componentes; não
basta reduzir tudo proporcionalmente.

## 5. Telas e funcionalidades esperadas

Use as telas da Base44 como referência de organização visual. Preserve
os elementos que aparecem na referência quando forem aplicáveis.

### Dashboard do personal

-   Saudação.
-   Quantidade de alunos conectados.
-   Treinos programados.
-   Próximas aulas.
-   Frequência média.
-   Gráfico de frequência.
-   Resumo dos alunos.
-   Avisos e atividades recentes.
-   Próximos compromissos.
-   Acesso à biblioteca.
-   Ação para criar treino.

Indicadores devem ser calculados com dados reais. Não apresentar números
fictícios como se fossem dados reais.

### Alunos e perfil

-   Listagem, pesquisa e filtros.
-   Cards de alunos.
-   Identificação, objetivo, frequência, vínculo e progresso.
-   Acesso ao perfil.
-   Fluxo de conexão por código.
-   Arquivamento, quando aplicável.

O perfil pode exibir dados básicos, objetivos, treinos, histórico,
evolução, medidas, metas compartilhadas, frequência, observações e
comunicação, sempre respeitando permissões.

### Treinos

-   Listar, pesquisar, filtrar, criar, editar, duplicar, excluir,
    atribuir e programar.
-   Registrar autoria.
-   Preservar versões e histórico.
-   Permitir selecionar exercícios de bibliotecas autorizadas.
-   Duplicação com nomes incrementais, como `Hipertrofia A clone 1`,
    `clone 2` e assim por diante. Não reutilizar números ocupados.

### Criação de treino

Campos e informações:

-   Nome e objetivo.
-   Exercícios.
-   Séries e repetições.
-   Carga recomendada.
-   Descanso.
-   Observações.

Permitir adicionar, remover, reordenar e configurar exercícios, salvar e
atribuir a alunos ou grupos. Validar os dados e persistir no backend.

### Bibliotecas

-   Biblioteca central.
-   Biblioteca particular por personal.
-   Pesquisa e filtros por grupo muscular.
-   Detalhes, descrição, imagens e vídeos.
-   Séries, repetições, carga recomendada e descanso.

Exercícios particulares só podem ser utilizados por outros personais
quando o criador autorizar.

### Evolução

-   Peso, altura e medidas.
-   Gráficos e histórico.
-   Frequência.
-   Progresso de metas.

O aluno visualiza os próprios dados. O personal só acessa os dados de
alunos com vínculo ativo e permissão correspondente.

### Configurações e perfil

-   Nome completo, username e e-mail.
-   CPF protegido e não editável diretamente.
-   Alteração de senha.
-   Preferências, notificações e acessibilidade.
-   Sessões ativas e encerramento de outras sessões.
-   Solicitação de exclusão.

Mudanças importantes exigem confirmação da senha atual. Alteração de
e-mail deve verificar o novo endereço.

### Experiência do aluno

**Início:** saudação, treino do dia, estado do treino, metas, próximas
atividades e comunicados.

**Meu treino:** exercícios, séries, repetições, carga recomendada,
descanso e observações.

**Execução:** cronômetro, progresso, exercício atual, séries, registro
de cargas, conclusão de séries, navegação, pausa, retomada e
finalização.

**Evolução:** gráficos, medidas, histórico e metas.

**Perfil:** informações pessoais, configurações, segurança e
preferências.

## 6. Regras de negócio obrigatórias

As regras abaixo devem ser aplicadas no backend, não apenas escondidas
ou bloqueadas na interface.

### Contas e papéis

-   Uma conta pode ter papel de personal e cliente.
-   O usuário não escolhe a função de personal no cadastro.
-   A função de personal é habilitada após contratação e ativação pelo
    responsável do gVIANAym.
-   Um cliente existente pode tornar-se personal se o plano contratado
    permitir.
-   Não inventar preços, planos, limites comerciais ou regras de
    cobrança.

### Conexão personal-aluno

-   Personal gera código de conexão.
-   Código expira em 24 horas e só pode ser usado uma vez.
-   Aluno digita o código e visualiza a identificação do personal antes
    de confirmar.
-   Aluno pode ter no máximo dois personais ativos.
-   Personal e aluno podem encerrar o vínculo.
-   Impedir vínculos duplicados.

Após encerrar vínculo:

-   Aluno mantém seus registros de evolução.
-   Aluno perde acesso aos treinos antigos daquele personal.
-   Personal perde acesso aos dados do aluno.
-   Nova conexão não recupera automaticamente o vínculo anterior.

### Dois personais

-   Ambos podem visualizar dados e treinos permitidos do aluno.
-   Cada personal só pode editar treinos criados por ele.
-   Preservar autoria e histórico.
-   Não impor divisão obrigatória por modalidade.

### Bloqueio

-   Personal pode bloquear aluno.
-   Bloqueio impede novas conexões e envio de mensagens para aquele
    personal.
-   Personal pode desbloquear quando quiser.

### Treinos e histórico

-   Alterações não podem apagar histórico.
-   Treinos concluídos preservam os dados existentes no momento da
    execução.
-   Personal não pode editar um treino enquanto o aluno estiver
    executando-o; deve aguardar o término.
-   Treino marcado como não realizado só pode ser reaberto pelo
    personal.
-   Registrar autoria de cada treino.

### Programação

Existem dois modos:

1.  Período definido pelo personal, cujas datas o aluno não pode
    alterar.
2.  Início flexível, escolhido pelo aluno dentro dos próximos sete dias.

O treino permanece pendente durante um dia após a data programada e
depois passa automaticamente para não realizado. **O horário exato da
transição e o fuso horário ainda precisam ser definidos.** Não inventar
esses detalhes.

### Execução

-   Aluno pode iniciar e pausar o treino.
-   O cronômetro pausa junto com o treino.
-   Aluno pode registrar uma carga por exercício ou cargas diferentes
    por série.
-   Registrar tempo e resultados.
-   Personal não acompanha execução em tempo real.
-   Personal só visualiza resultados após a finalização.

### Grupos e aulas

-   Aluno pode participar de vários grupos e sair por conta própria.
-   Personal pode adicionar e remover alunos.
-   Aulas compartilhadas podem conter exercícios diferentes para cada
    aluno.
-   Resultados e registros são individuais.
-   Comunicados ficam em área própria.
-   Preferência de notificação não deve ocultar o comunicado da área do
    grupo.

### Metas

-   Aluno cria metas pessoais.
-   Personal cria metas para alunos.
-   Aluno escolhe quais metas pessoais compartilha.
-   Metas não compartilhadas ficam invisíveis ao personal.

### Comunicação

-   Chat personal-aluno somente por texto.
-   Manter histórico.
-   Bloqueio impede novas mensagens.
-   Personal pode criar observações com diferentes níveis de
    visibilidade.

### Avaliações

-   Aluno pode avaliar personal com nota e comentário.
-   Avaliações são públicas no perfil do personal.
-   Personal pode responder publicamente.

### Exclusão

-   Solicitação inicia período de recuperação de sete dias.
-   Usuário pode recuperar a conta nesse período.
-   Após o prazo, aplicar exclusão conforme obrigações legais de
    retenção e LGPD.
-   Não apagar dados antes de esclarecer requisitos legais e
    dependências.

## 7. Arquitetura e implementação

Preserve a stack existente quando estiver funcional. Não escolha
tecnologias aleatoriamente.

Mantenha separação clara entre:

-   Interface e componentes.
-   Páginas e navegação.
-   Serviços.
-   Regras de negócio.
-   API.
-   Persistência.
-   Autenticação.
-   Autorização.
-   Validação.
-   Tratamento de erros.

### Backend

Implementar endpoints organizados, validação de entradas, autenticação,
autorização, regras centralizadas, tratamento de erros, registro de
autoria e controle de acesso por usuário.

Nunca confiar somente em verificações do frontend.

### Banco de dados

A modelagem deve contemplar, conforme a arquitetura existente:

-   Usuários e papéis.
-   Perfis.
-   Personais e alunos.
-   Vínculos e bloqueios.
-   Bibliotecas e exercícios.
-   Treinos, versões e exercícios de treino.
-   Programações, execuções e séries executadas.
-   Grupos, participantes e aulas.
-   Metas.
-   Evolução e medidas.
-   Mensagens e comunicados.
-   Avaliações.
-   Sessões.

Usar relacionamentos e integridade referencial. Versionar migrações. Não
apagar dados existentes para facilitar o desenvolvimento.

### Segurança

-   Hash seguro de senhas.
-   Proteção de sessões.
-   Autorização no servidor.
-   Proteção de dados pessoais e CPF.
-   Prevenção de acesso indevido entre usuários.
-   Validação de dados recebidos.
-   Proteção contra injeções.
-   Segredos em variáveis de ambiente.
-   Nunca expor credenciais no frontend ou repositório.

## 8. Componentes e estados de interface

Criar componentes reutilizáveis para cards, botões, campos, modais,
menus, gráficos, indicadores, tabelas, listas, notificações, estados
vazios, carregamento e erros.

Toda tela deve apresentar estados adequados de carregamento, vazio,
sucesso e erro. Botões e ações visíveis devem funcionar de verdade ou
estar claramente identificados como ainda não implementados. Não simular
persistência com estado local quando a funcionalidade exige backend.

## 9. Dados de demonstração

Dados fictícios da Base44 podem ser utilizados apenas para
desenvolvimento e testes. Identificá-los claramente e não misturá-los
com dados reais. Não publicar contas de demonstração com credenciais
inseguras.

## 10. Testes

Criar testes para:

-   Cadastro, login e recuperação de senha.
-   Permissões e isolamento entre usuários.
-   Conexão e expiração de códigos.
-   Limite de dois personais.
-   Bloqueio e desbloqueio.
-   Criação, edição e duplicação de treinos.
-   Autoria e versionamento.
-   Programação.
-   Execução e pausa do cronômetro.
-   Registro de cargas e finalização.
-   Histórico.
-   Grupos e aulas.
-   Metas e evolução.
-   Comunicação.
-   Exclusão de conta.

Testar especialmente tentativas de visualizar ou alterar informações de
outros usuários sem autorização.

## 11. Ordem de implementação

Trabalhar por etapas, sem tentar construir tudo em uma única alteração:

1.  Diagnóstico do projeto.
2.  Arquitetura e estrutura.
3.  Autenticação e perfis.
4.  Papéis e vínculos.
5.  Bibliotecas e exercícios.
6.  Criação e gerenciamento de treinos.
7.  Programação e execução.
8.  Grupos e aulas.
9.  Metas e evolução.
10. Chat e comunicados.
11. Avaliações.
12. Relatórios.
13. Segurança e auditoria.
14. Testes finais.
15. Revisão visual e responsividade.

Ao concluir cada etapa, informar o que foi implementado, quais arquivos
foram alterados, quais testes foram executados, quais problemas
permanecem e qual é a próxima etapa. Atualizar a documentação.

## 12. Regras de trabalho permanentes

1.  Não fazer alterações destrutivas sem autorização explícita.
2.  Fazer backup antes de migrações que possam afetar dados.
3.  Não inventar requisitos.
4.  Não confundir interface visual com funcionalidade real.
5.  Não usar dados estáticos para simular persistência.
6.  Não deixar botões sem ação.
7.  Não implementar permissões somente na interface.
8.  Não alterar a identidade visual sem necessidade.
9.  Não expor informações sensíveis.
10. Não esconder erros nem testes que falharam.
11. Perguntar quando uma decisão importante estiver indefinida.
12. Priorizar segurança, consistência e manutenção.
13. Manter este arquivo atualizado quando o usuário aprovar novas
    decisões permanentes.
14. Antes de iniciar uma tarefa, verificar se as instruções deste
    arquivo e os requisitos específicos da tarefa são compatíveis.

## 13. Critério de conclusão

O gVIANAym só deve ser considerado funcional quando possuir:

-   Aparência coerente com o protótipo Base44.
-   Experiência de personal para desktop.
-   Experiência de aluno para celular.
-   Navegação funcional.
-   Cadastro e autenticação reais.
-   Banco de dados persistente.
-   Backend funcional.
-   Permissões rigorosas.
-   Treinos utilizáveis de ponta a ponta.
-   Cronômetro funcional.
-   Histórico preservado.
-   Gráficos alimentados por dados reais.
-   Comunicação funcional.
-   Responsividade.
-   Testes e documentação.

**Prioridade central: construir um software real, seguro e consistente,
mantendo a experiência visual do protótipo.**

Na primeira execução, faça somente o diagnóstico e apresente o plano.
Não inicie mudanças estruturais antes de concluir essa análise.
