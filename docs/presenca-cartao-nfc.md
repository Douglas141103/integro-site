# Frequência por cartão USB

Abra o [terminal de presença](https://www.institutointegro.com.br/portal/presenca-facial.html#nfc) com o perfil da unidade. O cadastro facial é opcional para este método.

## Preparar a entrada

1. Conecte o leitor USB em modo teclado (HID). Use o mesmo formato de saída em todos os leitores e confira se o cartão tem identificador fixo. Um leitor exclusivamente PC/SC não digita no campo.
2. Em **Cartão NFC → Teste → Testar leitor**, aproxime um cartão. O teste confere o formato, sem cadastrar ou lançar frequência. Aceita de 6 a 32 caracteres hexadecimais, incluindo códigos decimais com zeros iniciais, com Enter, Tab ou pausa final.
3. Em **Cadastro**, selecione o aluno, clique em **Ler cartão**, aproxime o cartão, confira o nome e confirme. Somente direção, coordenação e administração da unidade gerenciam vínculos.
4. Use **Frequência → Iniciar leitura**. Deixe o campo de leitura selecionado na janela ativa. Aguarde a confirmação com o nome antes do próximo aluno. O professor também pode usar esse modo.
5. Ao sair, pare a leitura e encerre a sessão. A leitura por cartão precisa de internet. Se perder a conexão, confira a lista do dia e repita a leitura quando voltar.

A pessoa responsável deve supervisionar o terminal. O código de um leitor em modo teclado pode ser digitado ou copiado. O cartão não comprova por si só a identidade de quem o apresenta. Não use para autenticar uma conta ou autorizar saída.

## Trocas e ocorrências

- Em caso de perda, selecione o aluno em **Cadastro**, clique em **Desativar cartão** e confirme. Para substituir, use **Ler novo cartão** e confirme a troca. Se o vínculo estiver desatualizado, confira a lista novamente.
- Um cartão ativo não pode ser vinculado simultaneamente a outro aluno. O histórico de frequência é mantido.
- Uma presença já registrada no dia de Manaus por cartão, rosto ou lançamento manual não é duplicada. Em caso de falta ou justificativa, a leitura do cartão não altera o registro. Encaminhe à coordenação para revisão.
- Para alternar entre leitura por cartão e câmera, use as abas **Cartão NFC** e **Facial**.

## Implantação

A migração `20261213191606_presenca_nfc.sql` depende da estrutura facial de 21/07/2026 e é aplicada antes da interface. Os vínculos ficam no esquema privado. O terminal envia um resumo SHA-256 do código, sem armazenar o código no navegador ou na fila offline. Execute `node --test tests/presenca*.test.mjs` com as dependências do projeto para validar com dados fictícios.
