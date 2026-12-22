# ADR-0023: Relatórios e exportação (PDF e CSV)

- **Status:** aceita, com modelos provisórios (REQUISITOS §17 deixa o conteúdo exato em aberto)
- **Data:** 2026-12-22
- **Etapa:** 10 (relatórios PDF e CSV)

## 1. Contexto

REQUISITOS §17 pede exportação em PDF (leitura e impressão) e CSV (análise em Excel ou Google Planilhas). §18, regra 10, exige que as exportações respeitem as mesmas permissões de leitura. O conteúdo exato de cada modelo não foi especificado (ARQUITETURA §10, "modelos de relatório PDF e CSV").

## 2. Decisões

### 2.1 Permissões
- O personal exporta dados de aluno **somente com vínculo ativo**. Sem vínculo: `NOT_FOUND`.
- Treinos exportados são os atribuídos **pelo próprio personal**, como na lista de treinos (ADR-0017). Não se mistura o histórico de dois personais no mesmo relatório.
- Metas pessoais aparecem somente se o aluno as compartilhou (ADR-0020). Observações aparecem somente as do próprio personal (ADR-0021).
- O aluno exporta somente os próprios dados. Tentar exportar outro aluno retorna `FORBIDDEN`.
- A lista de alunos e as avaliações exportadas são só as do personal (ativas e recebidas, respectivamente).
- Avaliações **não entram** no relatório do aluno. Relatório do personal também não as inclui: elas são públicas e já aparecem no perfil. Registrado como pendência de modelo.

### 2.2 CSV
- Separador `;` e decimal `,` (padrão do Excel em português). BOM UTF-8 para acentos. Fim de linha CRLF.
- Células iniciadas por `=`, `+`, `-`, `@`, tab ou CR recebem apóstrofo, para evitar execução de fórmula (injeção em planilha).
- Exportações: `workouts` (histórico de treinos), `measurements` (medidas), `goals` (metas), `frequency` (contagem e percentual de realização), além de lista de alunos e avaliações recebidas.

### 2.3 Frequência
- Calculada a partir dos status de treino: realizados, não realizados e pendentes. Percentual = realizados ÷ (realizados + não realizados). Não há regra de presença por dia (REQUISITOS §21 deixa "regras detalhadas de presença" em aberto).

### 2.4 PDF
- Gerado no servidor com `pdf-lib` 1.17.1 (licença MIT, sem serviço pago). Dependência nova, fixada em versão exata. A versão é de 2021; a manutenção do projeto é reduzida, então a troca por outra biblioteca fica registrada como risco.
- Usa a fonte padrão Helvetica (WinAnsi), que cobre o português. Caracteres fora dessa codificação viram `?`.
- Seções: identificação, frequência, histórico de treinos, evolução e medidas, metas, observações e avisos. Paginação automática em A4.
- Modelo **provisório**: o responsável deve confirmar o conteúdo e o layout.

### 2.5 Entrega
- Downloads diretos (`GET`) com `Content-Disposition: attachment`, `Cache-Control: no-store`.
- O conteúdo é gerado no momento da requisição; não há armazenamento de arquivos.

## 3. Pendências
- Confirmar modelos de PDF e CSV (conteúdo, ordem e colunas), inclusive se avaliações e observações privadas entram.
- Auditoria de exportações (registro de quem exportou e quando) entra na Etapa 11.
- Relatório por período (data inicial e final). Hoje o relatório cobre todo o histórico.
- Substituir `pdf-lib` se a manutenção ficar inviável.

## 4. Verificação
- `tests/unit/reports-csv.test.ts`: 4 testes de formato CSV (BOM, separador, escape, injeção de fórmula, nulos).
- `tests/integration/reports.test.ts`: 7 testes de permissão e conteúdo (lista de alunos com vínculo ativo, treinos com vínculo, encerramento, aluno exportando outro aluno, metas não compartilhadas, PDF válido, avaliações só do personal).
