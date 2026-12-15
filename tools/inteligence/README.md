# Integro Inteligence

O site em /inteligence/ e o APK compartilham a interface. As contas são específicas do Inteligence. O banco privado no projeto Supabase do Instituto usa a mesma base PostgreSQL, com permissões separadas dos portais escolares. Os visitantes têm conversas temporárias no dispositivo.

## Servidor

A migração em supabase/migrations cria o esquema inteligence e a função restrita ao papel service_role. A função Supabase integro-inteligence aceita visitantes com verify_jwt desligado. Ela valida a própria sessão e o proprietário das operações no banco. Configure OPENAI_API_KEY somente no ambiente da função. SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY vêm do ambiente do projeto. Nunca inclua segredos na interface, no APK ou no repositório.

Os campos guest, messages e images da linha 1 de inteligence.settings controlam as cotas mensais no horário de Manaus. cap e image_cap são limites internos em milionésimos de dólar. O primeiro cobre tudo, o segundo é a parcela máxima de imagens. O gasto é estimado com uso de tokens e as tarifas configuradas no servidor. Compare com a fatura e atualize as tarifas quando necessário. Há reserva de saldo antes da chamada, com acerto ao final. Se a conexão com o provedor falhar de forma inconclusiva, o custo permanece reservado como precaução. A cota do usuário é devolvida na falha tratada. Monitore solicitações pendentes em inteligence.requests. Não há recarga automática nem pagamento no aplicativo.

## Compilação

Em tools/inteligence, instale os pacotes com npm ci. Copie index.html, estilo.css e marca.svg da pasta publicada para a subpasta web. Execute npm run build para gerar os demais arquivos. Copie o conteúdo de web para a pasta inteligence na raiz do site. Mantenha o APK fora de web. Ao atualizar arquivos no site, verifique também os links da página inicial.

O Android usa os recursos de web localmente e se comunica por HTTPS com a função. Instale a plataforma Android 35 em sdk/android-35 e Build Tools 35 em sdk/android-15. O script usa Java 21 e o compilador Eclipse ECJ em sdk/ecj.jar. A chave de lançamento PKCS12 e sua senha ficam em private/integro.p12 e private/pass, fora do Git. Crie dist e execute bash build.sh. Em nova versão, aumente versionCode e ajuste versionName, os links e o nome do arquivo. Confira a assinatura antes da distribuição.

## Verificação

Teste o acesso de visitante e o limite de imagens. Em uma conta temporária valide cadastro, redefinição da senha com código e abertura do histórico depois de recarregar. Verifique a recusa de acesso a uma conversa com outra conta. Para validar imagens, confirme a criação, o download e a recusa de nova geração ao esgotar a cota. Os testes de geração consomem saldo. Remova apenas os dados de teste criados para essas verificações.
