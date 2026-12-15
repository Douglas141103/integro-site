package br.com.institutointegro.inteligence;
import android.app.Activity;
import android.content.*;
import android.graphics.Color;
import android.os.*;
import android.net.Uri;
import android.view.*;
import android.webkit.*;
import android.util.Base64;
import android.widget.*;
import java.io.*;
import java.util.*;

public final class Inteligence extends Activity {
 private static final String ORIGIN="https://appassets.androidplatform.net";
 private static final String HOME=ORIGIN+"/intelligence/index.html";
 private WebView web;
 private ValueCallback<Uri[]> picker;
 private byte[] bytes;
 private volatile String language="pt-BR";
 private String local(String pt,String es,String de,String en){
  return "es".equals(language)?es:"de".equals(language)?de:"en".equals(language)?en:pt;
 }
 private void note(String s){runOnUiThread(()->Toast.makeText(this,s,Toast.LENGTH_LONG).show());}
 private void openOutside(String u){
  if(u.equals(ORIGIN+"/"))u="https://www.institutointegro.com.br/";
  if(u.equals(ORIGIN+"/intelligence/licencas.txt"))u="https://www.institutointegro.com.br/intelligence/licencas.txt";
  if(!u.startsWith("https://")&&!u.startsWith("http://"))return;
  try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(u)).addCategory(Intent.CATEGORY_BROWSABLE));}
  catch(ActivityNotFoundException e){note(local("Nenhum navegador disponível.","No hay navegador.","Kein Browser verfügbar.","No browser available."));}
 }
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().setStatusBarColor(Color.WHITE);
  getWindow().setNavigationBarColor(Color.WHITE);
  getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
  FrameLayout frame=new FrameLayout(this);
  setContentView(frame);
  if(Build.VERSION.SDK_INT>=30){
   getWindow().setDecorFitsSystemWindows(false);
   frame.setOnApplyWindowInsetsListener((v,in)->{
    android.graphics.Insets s=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
    v.setPadding(s.left,s.top,s.right,s.bottom);return WindowInsets.CONSUMED;
   });
  }
  web=new WebView(this);frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
  WebSettings set=web.getSettings();
  set.setJavaScriptEnabled(true);set.setDomStorageEnabled(true);
  set.setAllowFileAccess(false);set.setAllowContentAccess(false);set.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  set.setJavaScriptCanOpenWindowsAutomatically(false);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  web.addJavascriptInterface(new SaveImage(),"IntegroApp");
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
    String u=r.getUrl().toString();
    if(u.equals(HOME))return false;
    if(r.isForMainFrame()&&(r.hasGesture()||u.startsWith("https://www.institutointegro.com.br/portal/intelligence.html#")))openOutside(u);
    return true;
   }
   @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    Uri uri=r.getUrl();
    if(!"appassets.androidplatform.net".equals(uri.getHost()))return null;
    String p=uri.getPath();
    if(p==null||!p.matches("/intelligence/[a-zA-Z0-9]+\\.(html|css|js|svg|woff2|txt)"))return denied();
    String f=p.substring(p.lastIndexOf('/')+1);
    String mime=f.endsWith(".js")?"application/javascript":f.endsWith(".woff2")?"font/woff2":f.endsWith(".css")?"text/css":f.endsWith(".svg")?"image/svg+xml":f.endsWith(".txt")?"text/plain":"text/html";
    try{return new WebResourceResponse(mime,f.endsWith(".woff2")?null:"UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),getAssets().open(f));}catch(IOException e){return denied();}
   }
   private WebResourceResponse denied(){return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,null);}
   @Override public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e){
    if(r.isForMainFrame())note(local("Atualize o Android System WebView e abra o aplicativo novamente.","Actualiza Android System WebView y vuelve a abrir la aplicación.","Aktualisiere Android System WebView und öffne die App erneut.","Update Android System WebView and reopen the app."));
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){
    if(!HOME.equals(w.getUrl()))return false;
    if(picker!=null)picker.onReceiveValue(null);
    picker=cb;
    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
    i.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","image/png","image/webp"});
    try{startActivityForResult(i,7);}catch(Exception e){cb.onReceiveValue(null);picker=null;note(local("Não foi possível abrir os arquivos.","No se pudieron abrir los archivos.","Dateien konnten nicht geöffnet werden.","Could not open the files."));}
    return true;
   }
  });
  web.loadUrl(HOME);
 }
 public final class SaveImage {
  @JavascriptInterface public void language(String lang){if(lang!=null&&lang.matches("pt-BR|es|de|en"))language=lang;}
  @JavascriptInterface public void document(String data,String ext,String title){
   if(!("docx".equals(ext)||"xlsx".equals(ext))||data==null||data.length()>15000000||!data.startsWith("UEsDB")){
    note(local("Arquivo inválido.","Archivo no válido.","Ungültige Datei.","Invalid file."));return;
   }
   String clean=title==null?"":title.replaceAll("[^\\p{L}\\p{N} _-]"," ").replaceAll("\\s+"," ").trim();
   final String filename=(clean.isEmpty()||clean.length()>100?"Integro-Intelligence-"+System.currentTimeMillis():clean)+"."+ext;
   try{
    final byte[] decoded=Base64.decode(data,Base64.DEFAULT);
    runOnUiThread(()->{
     if(!HOME.equals(web.getUrl())||bytes!=null)return;
     bytes=decoded;
     String mime="application/vnd.openxmlformats-officedocument."+("docx".equals(ext)?"wordprocessingml.document":"spreadsheetml.sheet");
     Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime);
     i.putExtra(Intent.EXTRA_TITLE,filename);
     try{startActivityForResult(i,8);}catch(Exception ex){bytes=null;note(local("Não foi possível salvar.","No se pudo guardar.","Speichern fehlgeschlagen.","Could not save."));}
    });
   }catch(IllegalArgumentException e){note(local("Arquivo inválido.","Archivo no válido.","Ungültige Datei.","Invalid file."));}
  }
  @JavascriptInterface public void save(String data){
   if(data==null||data.length()>13000000||!(data.startsWith("/9j/")||data.startsWith("iVBOR")))return;
   try{
    byte[] decoded=Base64.decode(data,Base64.DEFAULT);
    runOnUiThread(()->{
     if(!HOME.equals(web.getUrl())||bytes!=null)return;
     bytes=decoded;
     boolean png=data.startsWith("iVBOR");
     Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(png?"image/png":"image/jpeg");
     i.putExtra(Intent.EXTRA_TITLE,"Intelligence-"+System.currentTimeMillis()+(png?".png":".jpg"));
     try{startActivityForResult(i,8);}catch(Exception ex){bytes=null;note(local("Não foi possível salvar.","No se pudo guardar.","Speichern fehlgeschlagen.","Could not save."));}
    });
   }catch(IllegalArgumentException ignored){note(local("Imagem inválida.","Imagen no válida.","Ungültiges Bild.","Invalid image."));}
  }
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
  if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
  if(request==7&&picker!=null){picker.onReceiveValue(uri==null?null:new Uri[]{uri});picker=null;}
  if(request==8){
   final Uri dest=uri;final byte[] payload=bytes;bytes=null;
   if(result!=RESULT_OK)return;
   String problem=local("Não foi possível salvar. Tente baixar de novo.","No se pudo guardar. Inténtalo de nuevo.","Speichern fehlgeschlagen. Bitte erneut herunterladen.","Could not save. Try downloading again.");
   if(dest==null||payload==null){note(problem);return;}
   new Thread(()->{
    try(OutputStream out=getContentResolver().openOutputStream(dest)){
     if(out==null)throw new IOException();
     out.write(payload);
    }catch(Exception ex){note(problem);return;}
    note(local("Arquivo salvo.","Archivo guardado.","Datei gespeichert.","File saved."));
   }).start();
  }
 }
 @Override public void onBackPressed(){web.evaluateJavascript("Boolean(window.integroBack && window.integroBack())",v->{if(!"true".equals(v))finish();});}
 @Override protected void onDestroy(){if(web!=null){web.removeJavascriptInterface("IntegroApp");web.destroy();}super.onDestroy();}
}
