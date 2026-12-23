# Chamada direta no Portal Família

Modo ativo: `window.INTEGRO_ONLINE.mode = 'direct'`. O computador do professor é o anfitrião da chamada, não um servidor central de vídeo. O transporte LiveKit anterior fica disponível no código, mas não é usado nesse modo.

## Uso

1. O professor entra no portal, abre Aulas online, cria uma turma e matricula até quatro alunos.
2. Agenda um encontro e clica em Abrir sala, dentro do período permitido.
3. A família entra na própria conta, seleciona o aluno e clica em Entrar na aula.
4. Cada pessoa liga câmera/microfone quando desejar. Tela é compartilhada somente pelo professor, em navegadores compatíveis.
5. Encerrar aula para todos remove as presenças e impede reentrada. Sair da sala como professor interrompe a chamada, mas permite que ele volte ao mesmo encontro.

Use fones e mantenha a aba aberta e o computador acordado. Cada aluno pode entrar na mesma aula em até dois dispositivos pela mesma conta da família. O professor pode usar até três com sua conta. Para enviar fotos do celular basta abrir Caderno. Não é preciso entrar no vídeo para isso. O som começa desligado nos aparelhos adicionais.

O sistema distingue aparelhos pela sessão autenticada do navegador. Outra aba da mesma sessão para o mesmo aluno ou professor é recusada. Uma nova tentativa da mesma conexão mantém a vaga. Um navegador diferente com outro login conta como outro aparelho. Sair libera apenas a conexão atual. Após uma queda, a vaga expira em até 45 segundos.

## Câmera Quadro

1. Abra a sala no computador. Se a sala estiver em espera, desative a espera para liberar as câmeras.
2. No celular, entre na mesma aula com a conta do professor. Deixe o microfone e o som do celular desligados.
3. Aponte o telefone para o papel, abra **Câmera Quadro** e toque em **Ativar câmera traseira**. Autorize a câmera no navegador. A transmissão começa assim que o acesso é permitido. Use **Girar** para corrigir a orientação para toda a turma.
4. Cada aluno abre **Câmera Quadro** para ver a folha com as miniaturas da chamada à direita. A aba sinaliza quando a câmera está ao vivo. O aluno pode ampliar a área, usar o zoom e arrastar a imagem sem mudar a visão dos colegas.
5. O professor pode mudar de aba e continuar mostrando o papel. Para encerrar apenas essa imagem, toque em **Parar** no aparelho que filma a folha. A espera, a pausa e a saída desse aparelho também desligam a captura.

A câmera da chamada e a traseira do quadro são exclusivas entre si no mesmo aparelho. A câmera, o microfone e a tela do computador continuam independentes. Se o navegador não identificar uma câmera traseira, a transmissão não inicia. Mantenha a página do celular aberta e a tela desbloqueada.

O protocolo 7 acrescenta uma faixa de vídeo entre aparelhos do professor e entre professor e aluno. Mantém a ordem das faixas anteriores, inclusive a de interpretação. O canal de dados comunica disponibilidade, orientação e pedidos de visualização. A origem é validada pelo papel do participante na sala. O vídeo é enviado apenas a quem abre a aba, sem gravar ou enviar fotos ao caderno. Clientes anteriores mantêm a chamada normal e precisam atualizar a página para acessar o recurso.

## Arquitetura e limites

`aulas-online/direct-room.mjs` usa RTCPeerConnection, com conexões entre cada par de participantes. Máximo de quatro alunos e um professor, com até onze conexões simultâneas por sala. O uso de rede aumenta com cada aparelho adicional. O vídeo inicial é de 640×360, 15 quadros/s. STUN público Cloudflare e Google auxilia a descoberta de conexão; não há TURN, túnel, aplicativo adicional, alteração de roteador ou nova assinatura. No modo convencional, áudio e vídeo ficam entre os navegadores e não são gravados automaticamente.

Algumas combinações de NAT/CGNAT e redes restritas não permitem comunicação direta. É necessário testar professor + aluno em redes diferentes (por exemplo, aluno em dados móveis), depois quatro alunos, antes de uso regular. Teste local com cinco participantes não comprova conectividade externa nem capacidade de upload. O serviço Supabase existente continua sujeito às cotas de seu plano.

## Autorização

`supabase/online-direct.sql`, migração remota `online_direct_browser_calls`, adiciona duas tabelas privadas e RPC `online_call`. O banco revalida perfil ativo, papel do professor, matrícula e vínculo da família. Remetente e identidade são atribuídos no servidor; payloads do navegador não definem papéis. Serialização por aula evita vagas duplicadas. RLS e revogação de privilégios impedem acesso direto às tabelas. Somente o wrapper SECURITY INVOKER é exposto, com função privada autorizadora e search_path vazio.

Descrições de conexão têm limite de 64 KiB e 24 envios por participante a cada 30 segundos. Descrições anteriores a dois minutos são removidas na próxima solicitação; saída/encerramento elimina os registros vinculados. A presença expira após 45 segundos; o navegador encerra mídia após 30 segundos sem confirmação do portal. Remoções de autorização são refletidas nas consultas seguintes. A agenda, entregas privadas e devolutivas usam as regras existentes.

O auditor relata RLS sem políticas nas tabelas privadas, intencional para negar acesso direto: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy . Não foram introduzidos avisos de funções públicas SECURITY DEFINER para esta modalidade; os avisos dos demais módulos não foram alterados.

## Verificações

`node --test tests/online-direct.test.mjs tests/online-classrooms.test.mjs` cobre vínculo familiar, papéis, limite, duplicidade, remetentes, isolamento de mensagens, tamanho/frequência, revogação, expiração, encerramento e ausência de acesso direto. Também cobre permissão de câmera que chega após a saída e associação correta dos canais de mídia de quem recebe a chamada.

Teste local no navegador: cinco participantes sintéticos, áudio e câmera bidirecionais em todos os pares e tela do professor recebida pelos quatro alunos. Nenhuma câmera/microfone real usado. Validação externa com professor e aluno continua pendente.

## Chat, quadro e tela (21/10/2026)

Durante a chamada, `collaboration.mjs` oferece chat da turma e quadro com caneta, borracha, texto, cores, espessura, desfazer e exportação PNG. O professor libera ou bloqueia a escrita dos alunos e é o único que pode limpar o quadro inteiro. Alunos podem desfazer apenas os próprios traços; o professor pode desfazer o último traço de qualquer participante. A tela compartilhada aparece em destaque, com opção Ampliar tela. Em navegadores sem captura de tela, o botão do professor fica desabilitado com explicação.

Os recursos usam RTCDataChannel ordenado, negociado no mesmo par WebRTC autenticado. O professor organiza os eventos e distribui atualizações, sempre usando a identidade do par validada pelo portal, sem confiar em nomes/papéis enviados na mensagem. Só mensagens vindas do par do professor podem alterar o estado compartilhado dos alunos. Entrada tardia recebe uma cópia do quadro e das últimas 100 mensagens; há limites de tamanho, frequência e fila, e os pontos são normalizados. Nenhuma tabela ou política Supabase foi alterada para essas ferramentas.

Chat e quadro existem apenas na memória da chamada; saída/reentrada do professor começa um quadro e chat novos. Não há persistência automática, nem histórico para acesso posterior. A interface informa esse limite e oferece Salvar imagem. O limite do quadro é de 800 segmentos/itens; quando cheio, o professor pode salvar e limpar.

Verificação: testes de papéis, identidade, sincronização, desfazer, limites e normalização; teste em navegador com cinco participantes recebendo áudio/vídeo/tela e trocando chat/desenhos, incluindo entrada tardia e limpeza. Atualizar a página de todos após sair da chamada para carregar a versão nova; não recarregar uma aula em curso automaticamente.

### Fontes

- https://webrtc.org/getting-started/peer-connections
- https://webrtc.org/getting-started/turn-server
- https://developers.cloudflare.com/realtime/turn/faq/
- https://supabase.com/docs/guides/database/functions

## Tradução simultânea

A aula começa em modo convencional. O professor abre **Tradução**, escolhe o idioma que vai falar, seleciona **Internacional** ou **Completa** e clica em **Liberar para a turma**. Use o microfone do aparelho que fez a liberação. Por padrão o aluno abre **Idioma / Language**, escolhe o idioma que quer ouvir e toca em **Aplicar / Apply**. A opção Original mantém a chamada convencional para esse aluno. O professor pode desligar a tradução para todos. Alterar a modalidade ou o idioma do professor exige uma nova escolha de cada aluno.

- **Internacional** traduz a fala do professor para os idiomas selecionados e as perguntas dos alunos que aderiram para o idioma do professor. A conversa de aluno para aluno permanece no original. Cada pessoa controla legendas e volumes. Alguns navegadores móveis limitam o controle de volume.
- **Completa** também traduz mensagens recebidas, enunciados, opções, respostas e textos abertos do Caderno. Em **Quadro**, abra **Traduzir quadro** e solicite a leitura da folha atual. Repita após alterar a folha. Confira fórmulas e valores no original. Anexos inteiros e arquivos para download permanecem inalterados.
- Avise a turma sobre o processamento pela OpenAI antes de liberar. A chamada original segue diretamente entre os navegadores. O áudio do microfone de quem participa da tradução também vai à OpenAI quando há um destino ativo. No modo completo, a OpenAI processa ainda os textos em uso e a imagem da folha solicitada. O medidor não grava áudio, transcrições, imagens ou textos.
- Em **Gestão Escolar → Uso da API → Tradução das aulas**, escolha hoje, 7 ou 30 dias e pesquise a aula ou turma. O cálculo usa tempo conectado por canal, inclusive pausas, e tokens informados de texto e imagem. Os registros são agrupados pela data de abertura do canal em Manaus. A estimativa não altera o saldo confirmado. Uma desconexão abrupta pode interromper a contagem no último sinal recebido. A atualização automática da tela ocorre a cada minuto, e o botão Atualizar permite nova consulta.
- Desligue o microfone ao terminar de falar para encerrar o canal de saída. Se não houver tradução, confira o volume original, o bloqueio de reprodução do navegador, as permissões e a conexão. **Tentar novamente** abre outra sessão após falha. Use fones para evitar eco.

### Idioma por aluno

Com a tradução liberada, o professor abre **Pessoas** e usa **Idioma do aluno** junto ao nome. Escolher uma língua fixa o idioma de escuta daquele aluno. **Original** fixa o áudio da aula sem tradução. **Aluno escolhe** desfaz a definição e retorna ao áudio original até o aluno escolher. A regra vale para a participação atual. Se o aluno sair e entrar de novo, poderá escolher novamente.

A definição do idioma não liga o microfone. Quem ainda não escolheu traduzir a própria fala pode ativar **Traduzir minha voz** na tela de idioma. Se já escolheu a tradução, a preferência de retorno é mantida quando o professor troca o idioma. O aluno pode controlar o volume e as legendas.

Durante a fala traduzida, um globo com a sigla do idioma aparece na faixa da aula e no vídeo do participante correspondente. A seta para baixo indica tradução recebida e a seta para cima indica tradução enviada. Por exemplo, EN ↓ significa que a pessoa recebe inglês e PT ↑ indica envio em português. O sinal acompanha a saída da tradução mesmo com as legendas ocultas e some nas pausas. Não comprova que o fone do outro participante esteja reproduzindo áudio.

### Conversa ao vivo e atraso

Ao ativar a tradução ou mudar o idioma, verifique o aviso **Canal pronto** antes de falar. Ele indica que o canal de saída conectou. A voz traduzida pode levar alguns segundos para começar, conforme a frase, os idiomas e a rede.

- O volume original começa em 0% durante a tradução. Na chamada convencional ou em caso de falha, o áudio original permanece disponível.
- **Modo diálogo** vem ligado nos dois aparelhos. Se você falar, a tradução continua ao vivo em 35% do volume escolhido nos navegadores compatíveis. Em **Enquanto falo**, escolha manter o volume ou silenciar. O trecho silenciado não é repetido. As legendas de falas simultâneas podem ficar visíveis por até 8,5 segundos depois do último trecho. Use fones para evitar eco.
- Os avisos identificam quem está falando, a espera pelo áudio traduzido, falas simultâneas e uma pausa. A pausa é uma estimativa após silêncio nas duas faixas. O aviso nunca bloqueia o microfone. **Recebendo sua tradução** indica atividade detectada na faixa de voz que chegou ao outro aparelho. Não confirma que a pessoa ouviu ou entendeu a fala. O aviso expira se a conexão parar de enviar atualizações.
- **Início** estima o intervalo entre o começo da fala original e o da tradução. **Após a fala** estima quanto a voz traduzida continuou depois do fim da original. As duas medições comparam sinais recebidos no mesmo aparelho e descartam picos isolados. Dependem dos recursos do navegador. Pausas, ruído, frases muito curtas e falas seguidas podem afetar a estimativa. Os valores não incluem a conexão inicial nem o percurso até um fone Bluetooth.
- O navegador recebe pedidos de menor espera em redes estáveis e de maior proteção contra cortes quando há perda ou variação na chegada dos pacotes. **Conexão instável** sinaliza esse ajuste. A tradução continua com o mesmo modelo e com um fluxo por idioma de destino e falante. A sala não grava áudio nem cria fila de trechos para repetir.
- O protocolo 6 separa as legendas do envio de arquivos do quadro. Avisos de alteração de idioma provocam uma consulta autenticada. O canal de áudio permanece contínuo, sem reenviar trechos.

### Implantação

O protocolo 5 acrescenta o controle individual. Aparelhos com protocolo 4 podem continuar a escolher o idioma até atualizar a página. A migração 20261213231701 estende a consulta de presença do protocolo 4 e a consulta de consumo da gestão. A função online-translate exige JWT do portal e OPENAI_API_KEY no servidor. O servidor negocia SDP com a API de tradução. As chaves permanecem no servidor. Uma quarta faixa WebRTC leva o áudio traduzido entre professor e aluno em aparelhos atualizados. Legendas usam o canal de dados da sala. O servidor autoriza a abertura de cada canal e recebe sinais de atividade a cada dez segundos. No modo completo a tradução textual utiliza gpt-4.1-mini-2025-04-14. Revise os preços da medição ao mudar o modelo.

Para validar em dois aparelhos, escolha português no professor e alemão no aluno. Teste áudio nos dois sentidos, legendas, silenciamento, uma pergunta no chat e a leitura do quadro. Adicione um segundo aluno em alemão e confira que o professor mantém apenas um canal de saída para os dois. Ao desativar, confira o áudio original e os minutos na Gestão Escolar.
