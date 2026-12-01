package br.com.institutointegro.painel;

import android.app.*;
import android.content.*;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.*;
import android.print.PrintManager;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.JSONObject;

final class PortalInterno {
    static final String ORIGEM="https://www.institutointegro.com.br";
    private static final String API="kvdfnmwuxmpalsyuytwt.supabase.co";
    private static final int ANEXAR=320, SALVAR=321;
    private final Painel app;
    final WebView web;
    private ValueCallback<Uri[]> selecionado;
    private WebMessagePort porta;
    private ByteArrayOutputStream recebendo;
    private String nome;
    private int tamanho;
    private File pronto;
    String ultimaPagina=Avisos.PORTAL;

    PortalInterno(Painel activity){
        app=activity;web=new WebView(app);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setBackgroundColor(0xfff1f6f2);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                if(local(u)&&"GET".equals(r.getMethod()))return recurso(u);
                if("https".equals(u.getScheme())&&API.equals(u.getHost())&&u.getPort()==-1)return null;
                if("blob".equals(u.getScheme()))return null;
                return ausente();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                if(local(u))return !pagina(u);
                if(r.isForMainFrame()&&"https".equals(u.getScheme()))fonte(u);
                return true;
            }
            @Override public void onPageStarted(WebView v,String url,Bitmap icon){
                Uri atual=Uri.parse(url);if(local(atual)&&pagina(atual))ultimaPagina=url;
                if(porta!=null){porta.close();porta=null;} recebendo=null;
            }
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail motivo){
                app.recuperar(PortalInterno.this);return true;
            }
            @Override public void onPageFinished(WebView v,String url){
                Uri u=Uri.parse(url);
                if(!local(u)||!"/portal/sala-reuniao.html".equals(u.getPath())||web.getUrl()==null)return;
                Uri atual=Uri.parse(web.getUrl());if(!local(atual)||!u.getPath().equals(atual.getPath()))return;
                if(porta!=null)porta.close();
                WebMessagePort[] par=web.createWebMessageChannel();
                final WebMessagePort canal=par[0];porta=canal;canal.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                    @Override public void onMessage(WebMessagePort origem,WebMessage msg){
                        if(canal==porta)comando(msg.getData());
                    }
                });
                web.postWebMessage(new WebMessage("integro-app",new WebMessagePort[]{par[1]}),Uri.parse(ORIGEM));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(selecionado!=null)selecionado.onReceiveValue(null);
                selecionado=cb;
                Intent abrir=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf");
                try{app.startActivityForResult(abrir,ANEXAR);}catch(ActivityNotFoundException e){selecionado=null;cb.onReceiveValue(null);aviso("Seletor de documentos indisponível.");}
                return true;
            }
        });
    }
    private boolean local(Uri u){return "https".equals(u.getScheme())&&"www.institutointegro.com.br".equals(u.getEncodedAuthority());}
    private boolean pagina(Uri u){return "/portal/sala-reuniao.html".equals(u.getPath())||"/portal/index.html".equals(u.getPath());}
    private WebResourceResponse ausente(){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    private WebResourceResponse recurso(Uri u){
        String path=u.getPath();
        if(path==null||!path.matches("/[a-zA-Z0-9_./-]+")||path.contains(".."))return ausente();
        try{
            String mime=path.endsWith(".mjs")||path.endsWith(".js")?"application/javascript":path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":path.endsWith(".woff2")?"font/woff2":path.endsWith(".png")?"image/png":"image/webp";
            Map<String,String> headers=new HashMap<>();
            headers.put("X-Content-Type-Options","nosniff");
            headers.put("Cache-Control","no-store");
            if(path.endsWith(".html"))headers.put("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob: https://"+API+" wss://"+API+"; worker-src 'self' blob:; frame-src 'none'; form-action 'none'; base-uri 'none'");
            return new WebResourceResponse(mime,mime.startsWith("text/")||mime.contains("javascript")?"UTF-8":null,200,"OK",headers,app.getAssets().open(path.substring(1)));
        }catch(IOException e){return ausente();}
    }
    private void fonte(Uri u){
        WebView leitor=new WebView(app);
        leitor.getSettings().setAllowFileAccess(false);leitor.getSettings().setAllowContentAccess(false);
        leitor.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !"https".equals(r.getUrl().getScheme())||local(r.getUrl());}
        });
        AlertDialog dlg=new AlertDialog.Builder(app).setTitle(u.getHost()).setView(leitor).setPositiveButton("Voltar ao Painel",null).create();
        dlg.setOnDismissListener(d->{leitor.stopLoading();leitor.destroy();});
        dlg.show();leitor.loadUrl(u.toString());
    }
    private void comando(String msg){
        if(msg==null)return;
        try{
            if(msg.equals("avisos")){app.opcoesAvisos();return;}
            if(msg.equals("vinculado")){app.consultar();return;}
            if(msg.equals("sair")){app.sairDosAvisos();web.loadUrl(ORIGEM+"/portal/index.html");return;}
            if(msg.equals("imprimir")){
                app.getSystemService(PrintManager.class).print("Ata da reunião",web.createPrintDocumentAdapter("Ata da reunião"),null);return;
            }
            if(msg.startsWith("pdf ")){
                if(pronto!=null){recebendo=null;aviso("Conclua o salvamento do PDF anterior.");return;}
                JSONObject info=new JSONObject(msg.substring(4));
                tamanho=info.getInt("tamanho");
                if(tamanho<5||tamanho>24*1024*1024)throw new IOException();
                nome=info.getString("nome").replaceAll("[^\\p{L}0-9 _.-]","_");
                if(nome.length()>150)nome=nome.substring(0,150);
                if(!nome.toLowerCase(Locale.ROOT).endsWith(".pdf"))nome+=".pdf";
                recebendo=new ByteArrayOutputStream();return;
            }
            if(recebendo==null)return;
            if(msg.startsWith("dados ")){
                if(msg.length()>32800)throw new IOException();
                byte[] parte=android.util.Base64.decode(msg.substring(6),android.util.Base64.NO_WRAP);
                if(parte.length+recebendo.size()>tamanho)throw new IOException();
                recebendo.write(parte);return;
            }
            if(msg.equals("salvar")){
                byte[] bytes=recebendo.toByteArray();recebendo=null;
                if(bytes.length!=tamanho||bytes[0]!='%'||bytes[1]!='P'||bytes[2]!='D'||bytes[3]!='F'||bytes[4]!='-')throw new IOException();
                pronto=File.createTempFile("protocolo-",".pdf",app.getCacheDir());
                try(FileOutputStream out=new FileOutputStream(pronto)){out.write(bytes);}
                app.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf").putExtra(Intent.EXTRA_TITLE,nome),SALVAR);
            }
        }catch(Exception falha){recebendo=null;descartar();aviso("Não foi possível preparar o PDF.");}
    }
    private void descartar(){if(pronto!=null){pronto.delete();pronto=null;}}
    void resultado(int req,int resultado,Intent dados){
        Uri u=resultado==Activity.RESULT_OK&&dados!=null?dados.getData():null;
        if(u!=null&&!"content".equals(u.getScheme()))u=null;
        if(req==ANEXAR&&selecionado!=null){selecionado.onReceiveValue(u==null?null:new Uri[]{u});selecionado=null;}
        if(req==SALVAR&&pronto!=null){
            final File arquivo=pronto;final Uri destino=u;pronto=null;
            if(destino==null){arquivo.delete();return;}
            new Thread(()->{
                try(InputStream in=new FileInputStream(arquivo);OutputStream out=app.getContentResolver().openOutputStream(destino,"wt")){
                    if(out==null)throw new IOException();byte[] b=new byte[32768];int n;
                    while((n=in.read(b))!=-1)out.write(b,0,n);
                    app.runOnUiThread(()->aviso("PDF salvo."));
                }catch(IOException|SecurityException falha){app.runOnUiThread(()->aviso("Falha ao gravar o PDF."));}
                finally{arquivo.delete();}
            }).start();
        }
    }
    void abrir(String sufixo){web.loadUrl(Avisos.PORTAL+sufixo);}
    void fechar(){if(porta!=null)porta.close();descartar();web.destroy();}
    private void aviso(String msg){Toast.makeText(app,msg,Toast.LENGTH_SHORT).show();}
}
