# Inventário das referências visuais do Base44

Escrito para: a equipe de desenvolvimento do gVIANAym e o responsável pelo produto.

Status: referência de design e de conteúdo. As capturas não são código e não devem ser usadas como imagem de fundo. As telas serão reconstruídas com componentes reais, responsivos e funcionais (ver seção 5).

## 1. O que foi recebido

- **Total:** 10 capturas de tela, todas em PNG, 1920 × 1200 px.
- **Duplicatas:** nenhuma. Os 10 arquivos têm hashes SHA-256 distintos.
- **Origem:** canvas do protótipo no Base44 (`app.base44.com`, app "gVIANAym"). Cada captura mostra várias telas lado a lado, com zoom de 51% a 53%. Os nomes dos quadros (Home, Aluno, AlunosAlunoId, etc.) aparecem no próprio canvas.
- **Arquivos originais:** permanecem em `AppData\Local\Temp\claude\...\images\` (1.png a 10.png), intocados. As cópias do repositório foram conferidas por hash.

## 2. Onde estão no repositório

Pasta: [docs/referencias/base44/capturas/](capturas/)

| Arquivo                                                                                                                         | Telas que contém                                                                                                                                                                  | Tipo             | Área                           |
| ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------ |
| [01-canvas-personal-inicio-e-aluno-mobile.png](capturas/01-canvas-personal-inicio-e-aluno-mobile.png)                           | Home (painel do personal, desktop); Aluno (tela inicial mobile); início de AlunoEvolucao                                                                                          | desktop + mobile | Personal, Aluno                |
| [02-canvas-aluno-evolucao-e-execucao.png](capturas/02-canvas-aluno-evolucao-e-execucao.png)                                     | AlunoEvolucao (mobile); AlunoExecucao (execução de série, cronômetro e carga)                                                                                                     | mobile           | Aluno                          |
| [03-canvas-aluno-perfil-e-treino.png](capturas/03-canvas-aluno-perfil-e-treino.png)                                             | AlunoPerfil (conta, dados pessoais, preferências, segurança); AlunoTreino (treino do dia e lista de exercícios)                                                                   | mobile           | Aluno, Conta                   |
| [04-canvas-personal-alunos-e-perfil-do-aluno.png](capturas/04-canvas-personal-alunos-e-perfil-do-aluno.png)                     | Alunos (grade de alunos com status e filtros); AlunosAlunoId (página dinâmica `/alunos/:alunoId`, sem conteúdo no canvas)                                                         | desktop          | Personal, Alunos               |
| [05-canvas-personal-aulas-e-configuracoes.png](capturas/05-canvas-personal-aulas-e-configuracoes.png)                           | Aulas (turmas, participantes, programação e comunicados); Configuracoes (perfil, preferências, segurança, sessões)                                                                | desktop          | Personal, Aulas, Conta         |
| [06-canvas-personal-evolucao-e-exercicios.png](capturas/06-canvas-personal-evolucao-e-exercicios.png)                           | Evolucao (indicadores, gráfico, progresso por aluno, metas); Exercicios (biblioteca com filtros por grupo muscular)                                                               | desktop          | Personal, Evolução, Exercícios |
| [07-canvas-autenticacao-recuperar-senha-e-login.png](capturas/07-canvas-autenticacao-recuperar-senha-e-login.png)               | ForgotPassword (recuperar senha); Login (entrar, com botão Google)                                                                                                                | desktop          | Autenticação                   |
| [08-canvas-autenticacao-mfa-e-cadastro.png](capturas/08-canvas-autenticacao-mfa-e-cadastro.png)                                 | Mfa (entrada com redes sociais e senha); Register (cadastro, com botão Google)                                                                                                    | desktop          | Autenticação                   |
| [09-canvas-redefinir-senha-invalida-e-treinos-personal.png](capturas/09-canvas-redefinir-senha-invalida-e-treinos-personal.png) | ResetPassword (link inválido); Treinos (lista de treinos do personal, com filtros e abas)                                                                                         | desktop          | Autenticação, Treinos          |
| [10-canvas-personal-treino-novo-e-editar.png](capturas/10-canvas-personal-treino-novo-e-editar.png)                             | TreinosNovo (criar treino: informações, exercícios, observações, resumo, atribuição); TreinosTreinoIdEditar (página dinâmica `/treinos/:treinoId/editar`, sem conteúdo no canvas) | desktop          | Personal, Treinos              |

Observação sobre a correspondência: os arquivos 7 e 10 foram conferidos visualmente. Os demais foram associados na ordem em que as capturas foram recebidas e os quadros batem com o conteúdo descrito acima.

## 3. Mapa de telas por área

**Personal (desktop, prioridade do personal trainer):** Início (Home), Alunos, Perfil do aluno (`/alunos/:id`, sem captura de conteúdo), Treinos, Novo treino, Editar treino (`/treinos/:id/editar`, sem captura de conteúdo), Aulas, Evolução, Exercícios, Configurações.

**Aluno (mobile, prioridade do aluno):** Início, Meu treino, Execução do treino, Evolução, Perfil.

**Autenticação:** Entrar (login), Cadastro, Recuperar senha, Redefinir senha, link inválido, tela de entrada com redes sociais (MFA).

**Conta:** Perfil, preferências e notificações, alterar senha, sessões ativas.

Itens de navegação observados: Início, Alunos, Treinos, Aulas, Evolução, Configurações (menu lateral do personal); Início, Meu treino, Evolução, Perfil (barra inferior do aluno). Há também um controle "Modo aluno" no menu do personal, para visualizar a experiência do aluno.

## 4. Análise visual

**Identidade e cores.** Fundo quase preto com tons de cinza escuro (cartões levemente mais claros, com borda sutil). Vermelho de destaque em botões primários, estados ativos, marcas de progresso e ícones. Texto principal em branco; texto secundário em cinza. Mantém a paleta RED CORE já definida em `src/app/globals.css` e `src/ui/theme/tokens.ts`. A extração exata dos valores deve ser feita sobre a arte final, não sobre as capturas comprimidas.

**Logotipo.** Marca vermelha com um símbolo de "check" dentro de um quadrado arredondado, seguida do texto "gVIANAym" com "ym" em vermelho, e um subtítulo muito pequeno que não é legível nas capturas. Falta o arquivo vetorial oficial (ver seção 6).

**Tipografia.** Sans-serif geométrica, peso médio a bold em títulos, peso regular em rótulos. Títulos grandes (ex.: "Bom treino, Rafael."), rótulos pequenos em caixa-alta com letra espaçada (ex.: "PAINEL DO PERSONAL", "ALUNOS CONECTADOS"). Não é possível identificar a fonte exata pelas capturas; a escolha deve ser confirmada na implementação.

**Layout desktop (personal).** Barra lateral fixa à esquerda com itens de menu e ícones; cabeçalho com busca global ("Buscar aluno, treino ou exercício", atalho de teclado) e sino de notificações; área de conteúdo em grade de cartões. Cartões de indicadores no topo (quatro colunas), seguidos de gráficos e listas.

**Cartões, tabelas e gráficos.** Cartões de indicador com número grande, rótulo em caixa-alta, variação percentual e ícone. Gráfico de barras com duas séries (programadas em cinza, concluídas em vermelho) e gráfico de linha com área suave no progresso de peso. Listas com avatar (iniciais), nome, subtítulo, barra de progresso e status em forma de "pílula" (Ativo, Convite pendente, Pausado, Concluído, Não realizado).

**Layout mobile (aluno).** Coluna única centralizada, largura de telefone, cabeçalho com saudação ("Boa noite, Marina") e avatar. Cartão de destaque em vermelho com o treino do dia e botão "Iniciar treino" em largura total. Barra de navegação inferior com quatro ícones. A execução do treino mostra cronômetro grande, exercício atual, séries com campo de carga e botões "Anterior" e "Próximo".

**Espaçamentos.** Cartões com cantos arredondados médios, espaço interno generoso e espaçamento vertical regular entre blocos. Telas de autenticação usam um cartão central estreito sobre o fundo escuro.

**Ícones.** Traço fino, estilo outline, cor neutra; o vermelho aparece só em ações e estados.

**Estados vazios e de erro.** A tela de link inválido mostra ícone de alerta vermelho, título, mensagem curta e link "Solicitar um novo link". O editor de treino mostra "Nenhum exercício adicionado. Comece pela biblioteca."

## 5. Como as referências serão usadas

1. **Não** serão usadas como imagem de fundo nem como tela estática. Cada tela será reconstruída com componentes React reais, dados vindos da API e validações do projeto.
2. A **identidade visual** (cores, tipografia, logotipo, espaçamentos, cartões, navegação) será aplicada pelos tokens RED CORE e pelos componentes existentes em `src/ui/`.
3. O **layout desktop** orienta as telas do personal; o **layout mobile** orienta as telas do aluno. As duas versões são responsivas, não dois sites separados.
4. Os **exercícios** das capturas não têm fotos nem vídeos (os cartões mostram "Vídeo demonstrativo" com botão de play vazio). Eles servem como referência de **conteúdo** (nome, grupo muscular, séries, repetições e descanso), não de imagem. Veja a seção 6.
5. **Dados de exemplo:** as telas trazem nomes e métricas fictícios (Rafael Viana, Marina Alves, Bruno Sato, etc.), marcados como "DADOS DE EXEMPLO". Eles devem continuar identificados como dados de demonstração, em conformidade com a seção 9 do AGENTS-gVIANAym.md.

## 6. Pendências e pontos que exigem decisão

**Material que ainda precisamos (não existe nas capturas):**

- Fotos ou vídeos de execução dos exercícios da biblioteca (um por exercício), com indicação do movimento representado. Os nomes visíveis são: Supino reto com barra, Remada curvada, Agachamento livre, Levantamento terra, Desenvolvimento com halteres, Puxada frontal, Afundo caminhando, Prancha isométrica, Rosca direta, Tríceps na corda, entre outros.
- Logotipo oficial em SVG (versões de cor, monocromática e para fundo claro e escuro), e os ícones do aplicativo para a PWA (192 e 512 px, e versão maskable).
- Fotos de perfil reais de alunos e do personal, ou confirmação de que o projeto usará apenas iniciais.
- Arquivo de fontes (ou confirmação da fonte usada) e os valores exatos das cores da marca.
- Versões mobile das telas do personal e das telas de autenticação (as capturas mobile existem apenas para o aluno).
- Telas de estado vazio, carregamento e erro para as listas principais.

**Pontos que conflitam com os requisitos ou exigem sua decisão:**

1. **Login com redes sociais** (Google, Microsoft, Facebook, Apple) aparece em Login, Cadastro e na tela de entrada (MFA). Os requisitos atuais não mencionam login social. Precisa de decisão antes de implementar; o padrão atual é e-mail ou usuário com senha.
2. **Tela "MFA"** (entrada com redes sociais e senha, com o texto "Welcome to gVIANAym") não corresponde ao fluxo atual de confirmação por código. Precisa de decisão.
3. **Idioma:** as telas de autenticação do Base44 estão em inglês ("Welcome back", "Reset password", "Create your account"), enquanto o restante está em português. O projeto usa português; esta é a questão de idioma já aberta em PROGRESSO.md (seção 6).
4. **Inconsistência de nomes:** o cabeçalho mostra "Guilherme" (avatar GD), enquanto o painel e o cartão do profissional mostram "Rafael Viana" (CREF 048721-G/SP). Precisa de confirmação de qual nome é o do personal padrão de demonstração.
5. **Escopo:** as capturas incluem Aulas (turmas e programação), Evolução com metas, Exercícios e Treinos. Antes de reconstruí-las, é preciso confirmar em qual etapa do roteiro cada módulo entra, conforme os requisitos.
6. **Modo aluno** a partir do menu do personal é um recurso de visualização. Precisa de decisão sobre como será implementado (visualização real com o mesmo usuário ou permissão de visualização).

## 7. Cuidados de uso

- As capturas são material de referência do protótipo. Não são publicadas no site e ficam fora da pasta `public/`, para não serem servidas pelo Next.js.
- Não copie textos de dados de exemplo para o banco de dados real.
- Qualquer exercício com mídia de terceiros precisa de licença ou de mídia própria antes de publicação.
