# Integro Intelligence

## Ensino superior na versão web

O atalho Ensino superior aparece na tela inicial e ao criar uma atividade ou um planejamento. O formulário cobre graduação, especialização, mestrado e doutorado. Ele usa o modo pedagógico com modelo acadêmico próprio, sem sobrescrever o modelo de educação básica. O docente escolhe plano de aula, unidade ou semestre, atividade, prova ou teste. O formulário aceita de 1 a 16 questões. Em listas longas sem figuras ou anexos, o servidor reúne os blocos sob um plano único e verifica a numeração, o formato e o total antes de salvar. O reenvio mantém as opções do formulário acadêmico. Em provas e testes a pontuação é distribuída em centésimos e o eventual resto é atribuído às primeiras questões. O gabarito é opcional e fica separado do texto do estudante.

O servidor aceita o campo opcional edu.academic. Os clientes anteriores podem indicar a etapa e a modalidade no pedido. O APK 1.6.2 contém os menus anteriores.

Testes com Node 24, sem serviços externos e sem gerar cobranças

    node --experimental-strip-types --test university.test.mjs


## Planejamento de figuras por atividade

O planejador informa em goal a ação esperada do estudante, os elementos indispensáveis e as áreas que devem permanecer livres. Cada recurso tem um índice de questão. O editor recebe as imagens prontas, os dados e a sequência de ensino. Se o plano de recursos falhar na validação, o servidor solicita uma revisão antes de criar as ilustrações. O pedido de uma revisão do texto reutiliza as imagens.

O tipo atlas usa geometrias da Natural Earth e admite dois níveis. admin1 seleciona as subdivisões disponíveis pelo código alfa-3 do país. countries recebe uma lista de códigos alfa-3. As divisões são projetadas em conjunto e os números são ancorados no interior de cada polígono. Algumas unidades pequenas podem ter ampliações. A legenda pode exibir nomes, grupos ou campos em branco. Os grupos devem formar uma partição completa, sem repetir unidades. A base não cobre todos os períodos históricos, biomas, municípios ou divisões administrativas atuais. Os limites são generalizados e podem divergir das convenções oficiais. Confira a prévia e a data do material didático.

O tipo parts admite círculos, barras e grades com partes iguais. Os desenhos livres usam a geração de imagens. A composição geométrica não reserva créditos de ilustração. O planejamento e a leitura das imagens pelo editor são medidos normalmente. Os JPEGs usam o campo de imagem compatível com a versão 1.6.2.

### Atualização da base

Use Python com pyshp, Shapely 2.2 e GEOS 3.14, a camada [Natural Earth Admin 1 de 10m](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/) e a [Admin 0 de 50m](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/). Esta compilação usa Admin 1 v5.1.1 e registra 212 recortes com mais de uma divisão. Camadas pequenas sem código ISO podem ser omitidas quando as unidades com código cobrem ao menos 99,9% da área original. Os arquivos compactados são abertos sob demanda.

No diretório da função, execute python ../../../tools/inteligence/buildAtlas.py caminho_admin1.shp caminho_admin0.shp. Para refazer o alfabeto com Pillow e DejaVu Sans, execute python ../../../tools/inteligence/buildLetters.py. Publique index.ts, euAsset.ts, atlas.ts, atlasPack.ts, letters.ts e encoder.js no mesmo pacote. As licenças estão em THIRD_PARTY.txt ao lado dos arquivos de origem. Verifique com deno check index.ts e, em tools/inteligence, node --test figures.test.mjs tokens.test.mjs.

## Atividades sobre a União Europeia

No site e no Android 1.6.2, a API projeta o mapa da UE junto com as questões. O campo cartography informa o título, os países de comparação, as siglas e o tipo de legenda. O servidor valida as escolhas e entrega ao editor o conteúdo que será desenhado. Uma falha de revisão permite outra tentativa de montagem com as mesmas imagens. Para a tarefa comum de colorir os membros e os países de comparação, o servidor já conhece a resposta e associa o enunciado à legenda.

O aplicativo desenha as áreas da Natural Earth na hora de compor o material. O recorte europeu exclui territórios ultramarinos. As ampliações de Luxemburgo, Malta e Chipre têm escalas independentes. A geometria da Ucrânia em ukraine.json reúne os polígonos Ukraine e Crimea das camadas admin_0_countries e admin_0_breakaway_disputed_areas em 1:50 milhões. O mapa reúne as duas geometrias da ilha de Chipre para localização de países.

A versão 1.6.1 recebe a imagem padrão em JPEG. Para atualizar esse recurso, execute python buildEurope.py com os pacotes do projeto, Python, Playwright e Chromium instalados. A variável CHROMIUM permite apontar para um executável local. Publique index.ts e euAsset.ts juntos. A renderização cartográfica usa dados locais e dispensa uma chamada de geração de imagens. O consumo da API de texto continua registrado.

## Produção de atividades ilustradas

A versão 1.6.1 envia workflow 2 nas solicitações pedagógicas. O primeiro modelo planeja as questões e atribui as figuras. O servidor prepara os recursos por posição, valida os dados estruturados e gera as cenas completas em paralelo. O editor recebe os dados e as imagens geradas, verifica se podem ser usadas e produz os enunciados, alternativas e gabarito. O cliente desenha os mapas e gráficos a partir dos dados aprovados. A conversa, a prévia, o PDF e o Word usam as mesmas figuras.

Desenhos para colorir pedem contornos pretos fechados e interior branco. As ilustrações priorizam o modelo Sunburst com complexidade alta. Os mapas e gráficos estruturados dispensam vinhetas geradas. O pedido falha se uma figura indispensável não estiver disponível ou o modelo indicar que é incompatível. As verificações automáticas têm limites. Revise a prévia antes de imprimir.

O mapa das Treze Colônias reúne as áreas registradas em 19 de abril de 1775 pela Newberry Library no [Atlas of Historical County Boundaries](https://digital.newberry.org/ahcb/downloads/united_states.html). O arquivo buildColonies.py transforma a malha de condados Gen01 em colonies.json. A simplificação omite pequenas ilhas e representa áreas disputadas apenas uma vez. O atual Maine pertence a Massachusetts nesse mapa. Os dois trechos de uma questão antiga são agrupados na exibição sem modificar a conversa original.

## Mapas para colorir e gráficos

A prévia e a exportação de mapas políticos do Brasil usam os limites das 27 unidades da Federação do IBGE. Os mapas para pintar as cinco regiões trazem contornos regionais reforçados e uma legenda em branco. O pedido pode incluir “mapa mudo”, “apenas as regiões” ou “com siglas”. Para atualizar uma folha com mapa estruturado de uma conversa anterior, abra a prévia novamente e baixe uma nova cópia.

A malha local em brMesh.json vem da [API de Malhas do IBGE](https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/vnd.geo+json&qualidade=intermediaria&intrarregiao=UF), consultada em 16/12/2026. O arquivo agrupa anéis por código de UF e armazena os vértices em milésimos de grau. Segmentos coincidentes entre UFs de regiões distintas formam as divisas regionais. A classificação usa o primeiro dígito do código do IBGE.

Barras, colunas e setores para pintar têm o interior branco. Mapas mudos da América do Sul, da África e do mundo usam a Natural Earth via world-atlas. Mapas de localização usam coordenadas e litoral. Para outros limites históricos ou administrativos sem base disponível, o aplicativo informa a limitação.

## Modelos e figuras

A importação registra a família, o tamanho em pontos, o peso, a inclinação, a caixa e o alinhamento dos textos reconhecidos. O PDF incorpora Inter e usa famílias equivalentes para fontes indisponíveis. Na importação de uma atividade em PDF ou foto, o perfil v4 guarda atributos visuais e medidas da página. O texto e as imagens de referência ficam fora desse perfil. Em digitalizações sem camada de texto, a fonte é aproximada. As artes antigas, incluindo marcas incorporadas ao fundo, ficam de fora. O cabeçalho é redesenhado com os dados da nova folha.

O seletor Usar o estilo do modelo conserva o padrão gráfico para uma quantidade variável de questões. O professor pode mudar a quantidade de colunas conforme a etapa. O modo pedagógico envia os novos textos de leitura e a primeira questão que usa cada figura. A montagem mede os blocos e redistribui o material a cada exportação. Perguntas e imagens sem utilidade para o novo tema não reservam espaço. Modelos de outras versões adotam a composição flexível nas novas atividades sem exigir reenvio. Nos modelos anteriores que não registravam fontes, reimporte o arquivo para medir a tipografia.

O DOCX da escola continua privado e serve de base para a exportação em Word. A nova atividade substitui o corpo e preserva as definições de estilo e as partes de cabeçalho e rodapé. Os planejamentos continuam usando seus campos e tabelas. Conversas anteriores conservam o modo de impressão em que foram criadas.

## Figuras nas questões

No modo pedagógico, abra Criar atividade. Na quarta etapa, em Criar Imagem, escolha Imagens se necessárias, Mapas, gráficos e esquemas, Incluir imagens ou Sem imagem. No tema, indique quais figuras deseja e em quais questões. Em um guia, a figura acompanha a seção correspondente. A conversa permite baixar ou compartilhar cada figura. O PDF e o Word incorporam os arquivos. O professor pode conferir os dados e a posição das figuras na prévia antes de imprimir.

Versões 1.5.9 e 1.6.0 usam figures igual a 1 sem workflow. O servidor mantém o fluxo anterior para esses clientes. Gráficos aceitam uma série de duas a oito categorias. A versão 1.6.1 preserva os índices originais das figuras ao ler conversas antigas.

O servidor reserva o orçamento de arte uma única vez e mede as gerações bem-sucedidas. As imagens ficam na conversa da conta, separadas dos metadados do modelo. Um índice fixo mantém a associação com a questão mesmo que outra imagem falhe. Nesse caso, o aplicativo sinaliza a falha e conserva os dados técnicos ou a descrição da cena. Prévia, download e compartilhamento reutilizam as imagens. Uma versão anterior do aplicativo deve ser atualizada para visualizar conjuntos de figuras.

Os testes em figures.test.mjs usam chamadas simuladas para verificar posicionamento, consumo, retorno fora de ordem, falha parcial, controles de imagem e valores dos gráficos.

A aplicação publicada em /intelligence/ e o APK compartilham a interface e a conta. A URL /inteligence/ redireciona para o endereço atualizado. O esquema PostgreSQL, a função e o pacote do Android mantêm os nomes internos anteriores para preservar as contas, o histórico e as atualizações.

## Servidor e acesso

Aplique as migrações de supabase/migrations em ordem no projeto do Instituto e publique supabase/functions/integro-inteligence. A função recebe visitantes com verify_jwt desligado, valida a própria sessão e restringe cada operação ao dono dos dados. O banco privado usa permissões separadas dos portais escolares. Mantenha OPENAI_API_KEY, SUPABASE_SERVICE_ROLE_KEY e as credenciais do Asaas fora da interface, do APK e do repositório.

A recuperação padrão exige usuário, e-mail, data de nascimento e código de uso único. Para ativar também a entrega por e-mail ao público, configure SMTP próprio, teste a entrega e defina INTELLIGENCE_EMAIL_ENABLED como true na função. O remetente padrão do Supabase é limitado à equipe. Para a confirmação de e-mail e a redefinição de senha, o Supabase Auth utiliza links de acesso de uso único. A configuração de redirecionamento deve permitir https://www.institutointegro.com.br/intelligence/**. Confira a entrega no SMTP do Instituto. A verificação expira em 30 minutos. O usuário também pode redefinir a senha com seu código de recuperação, que é substituído após o uso. A conta do responsável pode confirmar a matrícula ativa em /portal/intelligence.html com uma autorização de 10 minutos. O portal confere a sessão do responsável, a matrícula, o e-mail e a data de nascimento. Não é preciso configurar o envio de e-mail para usar essa opção.

## Uso e pagamentos na versão 1.5.1

Todas as contas recebem mensalmente 1.800.000 tokens Integro, equivalentes a US$ 1,80 de uso de IA. O dia 1º segue o horário de Manaus. A parte gratuita é renovada e a recarga em reais permanece na conta até o uso. O visitante tem uma demonstração de 22.500 tokens para texto. A identificação do aluno permanece disponível.

O ponteiro indica o saldo disponível em relação à franquia. A reserva é a parte do saldo acima de 100%. Ela também pode ser usada. Não some a reserva ao saldo total. O medidor fica vermelho até 15%, amarelo até 40% e verde acima de 40%. A loja simula o saldo ao escolher uma fração, uma quantidade de tokens ou um valor em reais.

Cada token Integro vale um milionésimo de dólar de custo estimado da API. A contagem real de entrada e saída fica em raw_in e raw_out. A tabela inteligence.requests registra o consumo por etapa em metering, com units em bilionésimos de dólar. Os preços padrão vêm da tabela da OpenAI e devem ser revisados quando o modelo ou a tarifa mudar. A cobrança soma roteamento, planejamento, geração de texto e imagens, aplica descontos de cache informados e arredonda uma vez para cima por pedido. Se a API omitir os dados de uma etapa, a conta não é debitada por ela. O histórico anterior entra no ciclo atual pelo custo registrado, sem inventar contagens de tokens de entrada ou saída.

O banco reserva orçamento interno, serializa os pedidos da mesma conta e só desconta o pedido concluído. O total de free_debit e paid_debit nunca excede o saldo do início do pedido. O serviço absorve eventual diferença na última geração. Os campos cost e art_cost indicam o custo interno. plan_cost já faz parte de cost. Os limites operacionais compartilhados cap e monthly_total continuam configuráveis em inteligence.settings. O limite separado para imagens deixou de ser usado.

As recargas Pix usam cinco faixas. A função intelligence_pay publica os preços de inteligence.settings em tokenPricing e recalcula cada compra antes de emitir a ordem. Os preços são armazenados em centavos. pix_base_cents controla a recarga de 100% e o valor zero pausa todas as vendas.

| Medidor | Tokens Integro | Pix | Campo |
| --- | ---: | ---: | --- |
| 10% | 180.000 | R$ 4,90 | pix_10_cents |
| 25% | 450.000 | R$ 9,90 | pix_25_cents |
| 50% | 900.000 | R$ 16,90 | pix_50_cents |
| 100% | 1.800.000 | R$ 29,90 | pix_base_cents |
| 200% | 3.600.000 | R$ 54,90 | pix_200_cents |

Para quantidades intermediárias, a diferença de preço acompanha a fração entre os dois pontos vizinhos, com arredondamento para cima ao centavo. Por exemplo, 75% custa R$ 23,40. Acima de 200%, aplica-se o valor proporcional do pacote de 200% até o teto de 18.000.000 de tokens por compra. O valor digitado em reais retorna a maior quantidade inteira de tokens que cabe naquele preço. Os preços exibidos incluem o Pix. O servidor rejeita preços divergentes. O aplicativo 1.5.0 só entende uma tarifa proporcional e recebe apenas a opção de 100% pelo preço aprovado.

A criação do Pix exige revisão prévia. A conciliação usa o Asaas, confere identificador, valor e status recebido, credita uma única vez e cria um lançamento financeiro. Consulte orders.finance_error e o agendamento intelligence-pix-reconcile.

Aplique a migração de preços depois da migração da carteira. Publique a interface e o APK após confirmar as cinco faixas em shop. Execute node --test *.test.mjs em tools/inteligence com Node 22 ou superior. Os testes da função simulam a API e os pagamentos.

## Arquivos

No chat, o ícone de arquivo permite pedir Word, Excel ou PDF. O roteador também reconhece pedidos por escrito. A resposta armazenada contém o conteúdo e o formato. A conversão em DOCX, XLSX ou PDF é local, com as bibliotecas do aplicativo carregadas sob demanda. O histórico permite gerar o download outra vez sem chamada de IA. Cada tabela Markdown vira uma aba de Excel, com cabeçalho na linha 1. Somente fórmulas aritméticas locais e funções simples são convertidas em fórmulas executáveis. No Android 10 ou superior o arquivo vai direto para Downloads. O Android 8 e o 9 usam o seletor do sistema.

## Compilação

Na pasta tools/inteligence, instale as dependências com npm ci. Copie index.html, estilo.css e marca.svg da pasta publicada para uma subpasta web. Execute npm run build. Copie o conteúdo de web para a pasta intelligence na raiz do site. Mantenha o APK fora de web.

O Android usa os recursos de web localmente e se comunica por HTTPS com a função. Instale a plataforma Android 35 em sdk/android-35 e Build Tools 35 em sdk/android-15. O script usa Java 21 e o compilador Eclipse ECJ em sdk/ecj.jar. A chave de lançamento PKCS12 e sua senha ficam em private/integro.p12 e private/pass, fora do Git. Execute bash build.sh e confira a assinatura antes da distribuição. Em novas versões, aumente versionCode e ajuste versionName, o nome do arquivo e os links no site.

## Verificação

Confira o modo visitante, os quatro idiomas, o cadastro, a recuperação, o isolamento do histórico e a exibição do saldo. Abra os documentos em um editor e confira os cálculos. Para testar o pagamento, use o ambiente de homologação ou uma transação autorizada. Nunca marque um pedido real como pago manualmente para testar a liberação.

## Testes de arquivos na versão 1.1.2

Em Ajuda e privacidade, abra Testar arquivos. Os exemplos são processados localmente, sem login ou consumo de tokens. Abra a pauta no Word e confira o título, o destaque em negrito e os dois itens. A planilha de materiais deve abrir com total de R$ 78,00. Altere B2 de 4 para 5 no Excel. A célula D4 deve passar a R$ 90,00. Verifique também o cancelamento e uma nova tentativa no seletor de arquivos do Android.

Use node --test spreadsheet.test.mjs para validar o conversor. As planilhas mantêm as fórmulas e gravam os resultados calculáveis para leitores sem recálculo automático. Os valores com ponto ou vírgula são interpretados conforme a moeda, o idioma e o agrupamento dos dígitos. Use números sem separador de milhar para evitar ambiguidades. Funções desconhecidas e links externos em fórmulas são mantidos como texto. O documento do Word preserva links HTTP e HTTPS, negrito, itálico e listas. No navegador e no Android o título sugere o nome do arquivo.

## Novidades da versão 1.2.0

O login aceita o usuário ou o e-mail cadastrado com a senha atual. Se mais de um aluno usar o e-mail do responsável, cada aluno deve usar seu nome de usuário. A recuperação continua exigindo os dados do titular e o código.

Ao escolher Criar atividade, informe tema, série, dificuldade, formato e número de questões, de 1 a 15. A função valida esses dados antes de reservar a cota da atividade. Uma primeira chamada à IA prepara a síntese pedagógica. A segunda cria o material estruturado. O custo das duas etapas entra no registro do pedido. A análise aparece separadamente no chat. A ficha do aluno pode ser salva em PDF e exportada para Word. O histórico guarda a estrutura no campo worksheet, inclusive as opções de formato usadas ao refazer uma atividade.

A criação do PDF ocorre localmente. Os arquivos tipográficos em fonts são subconjuntos de Inter, com licença em OFL.txt. O menu de ajuda permite testar o PDF, o Word e o Excel sem usar a cota. No navegador, o compartilhamento usa a API disponível no dispositivo ou baixa o arquivo. No Android, o aplicativo entrega uma URI de leitura temporária ao app escolhido. O provedor não é exportado. A cópia em cache expira após 24 horas e é removida na próxima inicialização.

Para validar esta versão, confirme o login pelas duas opções, a recusa de uma senha inválida e os limites mensais. Use uma atividade mista de frações para o 6º ano. Confira a análise, a quantidade de itens e as áreas de resposta. Reabra o histórico e salve o PDF novamente. O contador deve permanecer igual. Verifique o compartilhamento com um aplicativo escolhido pelo usuário e o cancelamento do seletor de arquivos.

## Versão 1.3.0

O seletor de modo fica junto ao campo de mensagem. O professor pode incluir um gabarito separado no mesmo pedido. Uma falha na ilustração mantém o material de texto.

Em Meus modelos, salve a estrutura de um documento e defina cabeçalho, rodapé, série, tipo e cor. A importação aceita TXT, MD, DOCX ou PDF com texto selecionável, até 10 MB. A leitura é local, limitada a 16 páginas de PDF e 9.500 caracteres. O modelo salvo contém o texto revisado, as configurações e, em atividades com layout reconhecido, a geometria e o recorte do cabeçalho. O modelo fixo acompanha a conta. A seleção automática considera a série e o tipo. Revise eventuais dados pessoais antes de salvar.

Em cada pedido pedagógico, uma etapa de análise define objetivo, conhecimentos prévios, dificuldade, intervenções, evidência de aprendizagem e estrutura. A etapa seguinte gera o documento. O roteiro de atividade coleta tema, série, dificuldade, formato e quantidade. A análise e o gabarito complementar ficam fora do arquivo do aluno.

O botão ƒx oferece exemplos e prévia local de LaTeX. A conversa usa SVG gerado por MathJax, com suporte a mhchem. O Word e o PDF usam imagens de alta resolução para as fórmulas. Para editar uma expressão, toque nela na resposta e copie o LaTeX. Teste frações, raízes, expoentes e reações, inclusive no histórico. Confira os arquivos exportados e a separação dos gabaritos antes de distribuir o material.

## Versão 1.3.1

Em Criar atividade, confirme o número da atividade e escolha se quer cabeçalho. Com cabeçalho, informe o nome da escola ou instituição de ensino. A escola aparece no alto das páginas. Os campos de nome, turma e data ficam na primeira página. Sem cabeçalho, o título conserva a numeração e a folha omite a identificação escolar. O padrão é uma coluna. A segunda fica disponível para o 4º ano do Ensino Fundamental em diante, inclusive Ensino Médio. Se a etapa for ambígua, informe o ano por extenso ou em algarismos.

As configurações originais ficam na conversa junto com a atividade. O botão Editar folha permite mudar a identificação e a distribuição das questões sem gerar o conteúdo de novo. O ajuste fica guardado por conta nesse dispositivo. Uma atividade antiga sem configuração abre essa escolha antes de salvar ou compartilhar. PDF e DOCX respeitam a distribuição. O PDF de respostas do professor permanece em uma coluna.

## Versão 1.4.0

No modo Pedagógico, abra Modelos ou entre por Criar atividade e Criar planejamento. As duas galerias têm 12 opções cada. Uma prévia usa dados de exemplo e o motor de PDF local. Toque na página para ampliar. Usar modelo vale para o pedido atual. Definir como padrão grava o modelo na conta por finalidade, sem alterar o outro padrão. Retirar padrão volta à escolha automática. Salvos abre a lista pessoal.

Carregar modelo padrão permite escolher DOCX, PDF com texto, ODT, TXT e MD. Confira as seções, o nome da escola e o rodapé antes de salvar. O analisador de DOCX lê parágrafos, cabeçalho, rodapé e células de tabelas. O PDF tem prévia local da primeira página. O texto salvo orienta a geração, com limite de 9.500 caracteres e leitura de até 16 páginas de PDF. Arquivos digitalizados sem texto exigem conversão prévia. O arquivo original permanece no dispositivo. A estrutura revisada e os campos configurados são gravados na conta e usados na geração.

### Layout de atividades em PDF na versão 1.5.2

Aplique a migração intelligence_layout_assets antes de publicar o servidor. Ao importar um modelo de até 10 MB, use Analisar layout com IA para revisar áreas de uma atividade ou planejamento. A análise envia imagens JPEG das páginas, texto e medidas à API, contabiliza uma análise bem-sucedida no medidor e não cria uma conversa. O editor também permite marcar as áreas manualmente sem uma chamada à IA. O conteúdo dentro dos retângulos é substituído. Tudo fora deles continua no fundo, inclusive textos preexistentes. Confira os campos e use arquivos sem dados pessoais.

O modo visual admite PDF com ou sem texto, JPG, PNG e WebP. Para DOCX, ODT, TXT e MD, o app reconstrói uma aproximação da estrutura a partir do texto, tabelas e primeira imagem. Para preservar a diagramação, prefira exportar o original em PDF. Limites de análise de até 16 páginas, 120 áreas e 1,83 MB de páginas comprimidas. Arquivos muito complexos podem precisar de divisão ou ajuste manual. A opção de texto simples permanece disponível. O fundo rasterizado com os campos apagados é salvo separadamente na conta, acessível apenas com a sessão do titular. O mesmo fundo permanece disponível para documentos do histórico. A exportação PDF aplica a diagramação visual. Em Word a apresentação editável pode variar.

A leitura local complementar reconhece folhas A4 em retrato com texto, até dez páginas, questões numeradas e áreas de resposta identificáveis ou grade inicial com duas colunas de itens por letra. Registra as posições do título, questões e espaços, a moldura, o rodapé de texto e o recorte do cabeçalho. Confira o cabeçalho antes de salvar, inclusive os campos já preenchidos. O recorte fica no modelo privado e nas atividades que o utilizam. Na leitura local o cabeçalho não é enviado ao modelo de linguagem como imagem.

Use a prévia para conferir a distribuição. O assistente sugere a quantidade de espaços reconhecidos, limitada a 16 itens por geração. A opção Manter layout do PDF fica disponível na identificação e em Editar folha. Duas colunas exigem turma a partir do 4º ano. Enunciados muito extensos continuam em folha extra. O PDF preserva a geometria reconhecida e o Word usa uma tabela editável com alturas aproximadas. O app avisa quando somente o texto foi importado. Fontes, elementos gráficos fora do cabeçalho e formatos diferentes podem variar.

A migração de padrões por finalidade deve preceder a atualização da função e dos clientes. Teste com node --test catalog.test.mjs sheetLayout.test.mjs spreadsheet.test.mjs e confirme o comportamento em uma conta de teste.

### Uso do documento original na versão 1.5.3

Em Atividade ou Plano de aula, use Carregar modelo padrão e selecione o DOCX da escola. Revise os campos sugeridos. Se desejar, use a análise de IA antes de ajustar a lista. A opção Preservar deixa o texto intacto. A exportação em Word parte de uma cópia do arquivo e substitui os campos escolhidos. O PDF alternativo usa a diagramação do app. Para gerar um PDF com a mesma formatação do Word, exporte o DOCX pelo editor. Documentos antigos importados como texto precisam ser enviados uma vez no formato original.

O arquivo completo de até 10 MB é salvo na área privada da conta. Remova dados pessoais, comentários e revisões antes de importá-lo. O documento pode usar parágrafos numerados, tabelas ou marcadores como {{escola}}, {{título}}, {{série}}, {{questão 1}}, {{objetivos}}, {{metodologia}} e {{avaliação}}. São aceitos até 120 campos variáveis, com 1 a 16 questões nas atividades. O número de questões no Word segue os campos marcados. Confira a paginação de textos longos no editor. Modelos com macros, objetos incorporados ou controles ActiveX não são suportados.

Nos PDFs de duas colunas com divisória e numeração contínua, o aplicativo usa as posições dos números e das linhas para definir os espaços. A confirmação informa quantas questões foram encontradas. Em modelos sem essas referências, confira o mapeamento visual antes de salvar. Para implantar, aplique a migração intelligence_native_word antes de atualizar a função integro-inteligence e os clientes.

### Downloads na versão 1.5.4

Tocar em Baixar inicia a animação do globo e dos neurônios. A preparação tem duração indeterminada. Na gravação, o Android informa o número de bytes escritos. O indicador chega a 100% depois que o fluxo é fechado e o arquivo é publicado. O botão Abrir entrega ao aplicativo escolhido pelo sistema uma permissão temporária de leitura apenas para o último arquivo salvo. O botão Compartilhar continua usando a cópia temporária.

No site, o navegador gerencia a gravação e a escolha da pasta. O comando Abrir usa os mesmos bytes enviados ao navegador. PDF e imagens são exibidos localmente. DOCX e XLSX têm uma prévia simplificada. Use Ajuda e privacidade e Testar arquivos para testar os três formatos sem gastar tokens.

### Prévias e divisão na versão 1.5.5

O leitor reutiliza o documento durante a navegação e guarda até três páginas renderizadas em memória. Uma tarefa em segundo plano prepara o PDF do material mais recente durante o tempo ocioso. O botão de download usa o mesmo PDF quando os dados continuam iguais. Editar as opções da folha muda a chave da prévia. Os dados reutilizados ficam na memória da conta ativa e são descartados ao trocar de conta. As prévias e os downloads não geram chamadas à IA.

Mantenha PrintWorker.js na mesma pasta que PrintLib.js, PDFLib.js e fontkit.js ao montar os recursos do Android. Se a execução em segundo plano estiver indisponível, o aplicativo usa o mesmo gerador na página.

Em operações aritméticas, o comando LaTeX \div exibe ÷. Para a divergência de um campo use \divergence. As frações com \frac e as fórmulas de planilha mantêm a sintaxe original.

### Reconhecimento de modelos de atividade na versão 1.5.6

Em Carregar modelo padrão, a leitura local usa a sequência numérica, as linhas do PDF e a posição das figuras. Acompanhe as questões pela coluna e pela página. O traçado pontilhado indica a continuação de uma questão. Use Ver original e Ampliar para conferir a marcação e Incluir esta página para ajustar a seleção. Páginas de apoio identificadas ficam fora da atividade por padrão. O arquivo original permanece intacto.

Nos PDFs com estrutura reconhecida, o preenchimento separa os caracteres das imagens e dos traços do papel. A partir de 1.5.7, as figuras do corpo são substituídas conforme o pedido. Na configuração do modo pedagógico, em Ilustração, escolha Mapas e esquemas para pedir um desenho didático sem gerar uma foto. A prévia e o reconhecimento local não usam tokens. Para digitalizações ou numerações ambíguas, a análise opcional identifica grupos a partir de linhas medidas no aparelho. Essa opção usa tokens e envia cópias das páginas com índices temporários. Revise antes de salvar, principalmente em fotos inclinadas e folhas com marcações manuscritas.

Modelos antigos conservam as posições salvas. Para atualizá-los, abra Editar modelo e carregue novamente o arquivo original no aplicativo. As áreas apagadas no fundo de uma versão anterior não permitem recuperar o texto de origem.
