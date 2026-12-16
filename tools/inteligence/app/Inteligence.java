package br.com.institutointegro.inteligence;
import android.app.Activity;
import android.content.*;
import android.graphics.Color;
import android.os.*;
import android.net.Uri;
import android.provider.MediaStore;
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
    boolean model=false;
    for(String type:params.getAcceptTypes())if(type.contains("pdf")||type.contains("docx")||type.contains("odt")||type.contains("opendocument")||type.contains("wordprocessingml")||type.startsWith("text/"))model=true;
    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(model?"*/*":"image/*");
    i.putExtra(Intent.EXTRA_MIME_TYPES,model?new String[]{"application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.oasis.opendocument.text","text/plain","text/markdown","image/jpeg","image/png","image/webp"}:new String[]{"image/jpeg","image/png","image/webp"});
    try{startActivityForResult(i,7);}catch(Exception e){cb.onReceiveValue(null);picker=null;note(local("Não foi possível abrir os arquivos.","No se pudieron abrir los archivos.","Dateien konnten nicht geöffnet werden.","Could not open the files."));}
    return true;
   }
  });
  web.loadUrl(HOME);
 }
 private static final String AUTHORITY="br.com.institutointegro.inteligence.files";
 private static final long EXPIRY=24*60*60*1000L;
 private static File shares(Context ctx){return new File(ctx.getCacheDir(),"shared");}
 private static String media(String ext){
  switch(ext){
   case "jpg": return "image/jpeg";
   case "png": return "image/png";
   case "pdf": return "application/pdf";
   case "docx": return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
   case "xlsx": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
   default:return null;
  }
 }
 private static boolean validData(String data,String ext){
  if(data==null||ext==null||media(ext)==null||data.length()>15000000)return false;
  switch(ext){
   case "pdf":return data.startsWith("JVBER");
   case "png":return data.startsWith("iVBOR");
   case "jpg":return data.startsWith("/9j/");
   default:return data.startsWith("UEsDB");
  }
 }
 private static String suggested(String title,String ext){
  String s=title==null?"":title.replaceAll("[^\\p{L}\\p{N} _-]"," ").replaceAll("\\s+"," ").trim();
  return (s.isEmpty()||s.length()>96?"Intelligence-"+System.currentTimeMillis():s)+"."+ext;
 }
 public static final class Shared extends ContentProvider {
  @Override public boolean onCreate(){
   final File folder=shares(getContext());
   new Thread(()->{
    File[] files=folder.listFiles();
    if(files!=null)for(File file:files)if(file.isFile()&&System.currentTimeMillis()-file.lastModified()>EXPIRY)file.delete();
   }).start();
   return true;
  }
  private File file(Uri uri){
   if(!AUTHORITY.equals(uri.getAuthority())||uri.getPathSegments().size()!=1)return null;
   String name=uri.getLastPathSegment();
   if(name==null||!name.matches("[a-f0-9]{32}_[\\p{L}\\p{N} _-]{1,96}\\.(jpg|png|pdf|docx|xlsx)"))return null;
   File f=new File(shares(getContext()),name);
   return f.isFile()&&System.currentTimeMillis()-f.lastModified()<=EXPIRY?f:null;
  }
  @Override public String getType(Uri uri){
   File f=file(uri);if(f==null)return null;
   return media(f.getName().substring(f.getName().lastIndexOf('.')+1));
  }
  @Override public android.database.Cursor query(Uri uri,String[] cols,String sel,String[] args,String sort){
   File f=file(uri);if(f==null)return null;
   if(cols==null)cols=new String[]{"_display_name","_size"};
   android.database.MatrixCursor c=new android.database.MatrixCursor(cols,1);
   android.database.MatrixCursor.RowBuilder row=c.newRow();
   for(String k:cols){
    if("_display_name".equals(k))row.add(f.getName().substring(33));
    else if("_size".equals(k))row.add(f.length());
    else if("mime_type".equals(k))row.add(getType(uri));
    else row.add(null);
   }
   return c;
  }
  @Override public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
   File f=file(uri);if(f==null||!"r".equals(mode))throw new FileNotFoundException();
   return ParcelFileDescriptor.open(f,ParcelFileDescriptor.MODE_READ_ONLY);
  }
  @Override public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
  @Override public int update(Uri u,ContentValues v,String s,String[] args){throw new UnsupportedOperationException();}
  @Override public int delete(Uri u,String s,String[] args){throw new UnsupportedOperationException();}
 }
 private void shareError(){note(local("Não foi possível compartilhar. Use Salvar.","No se pudo compartir. Usa Guardar.","Teilen fehlgeschlagen. Bitte speichern.","Can’t share. Try saving the file."));}
 public final class SaveImage {
  @JavascriptInterface public void share(String data,String ext,String title){
   if(!validData(data,ext)){shareError();return;}
   runOnUiThread(()->{
    if(web==null||!HOME.equals(web.getUrl()))return;
    new Thread(()->{
     try{
      File folder=shares(Inteligence.this);
      if(!folder.isDirectory()&&!folder.mkdirs())throw new IOException();
      File f=new File(folder,UUID.randomUUID().toString().replace("-","")+"_"+suggested(title,ext));
      try(OutputStream out=new FileOutputStream(f)){out.write(Base64.decode(data,Base64.DEFAULT));}
      Uri uri=new Uri.Builder().scheme("content").authority(AUTHORITY).appendPath(f.getName()).build();
      runOnUiThread(()->{
       if(isFinishing()||isDestroyed())return;
       Intent i=new Intent(Intent.ACTION_SEND).setType(media(ext));
       i.putExtra(Intent.EXTRA_STREAM,uri);i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
       i.setClipData(ClipData.newRawUri(f.getName().substring(33),uri));
       try{startActivity(Intent.createChooser(i,local("Compartilhar","Compartir","Teilen","Share")));}
       catch(Exception e){shareError();}
      });
     }catch(Exception ex){shareError();}
    }).start();
   });
  }

  @JavascriptInterface public void language(String lang){if(lang!=null&&lang.matches("pt-BR|es|de|en"))language=lang;}
  @JavascriptInterface public void download(String data,String ext,String title,String key){
   if(key==null||!key.matches("[0-9a-z]{6,48}"))return;
   runOnUiThread(()->{
    if(!localPage())return;
    if(pending!=null||!validData(data,ext)){signal(key,"error",0,0,"");return;}
    Download job=new Download(key,ext,suggested(title,ext));
    pending=job;
    new Thread(()->{
     try{
      job.payload=Base64.decode(data,Base64.DEFAULT);
      if(job.payload.length==0)throw new IOException();
      if(Build.VERSION.SDK_INT>=29)write(job,null);
      else runOnUiThread(()->pickDestination(job));
     }catch(Exception e){finishDownload(job,null);}
    },"IntegroDownload").start();
   });
  }
  @JavascriptInterface public void openDownload(String key){
   runOnUiThread(()->{
    if(!localPage()||lastUri==null||key==null||!key.equals(lastKey))return;
    try{
     Intent i=new Intent(Intent.ACTION_VIEW).setDataAndType(lastUri,lastMime);
     i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
     i.setClipData(ClipData.newRawUri("Integro Intelligence",lastUri));
     startActivity(i);
    }catch(ActivityNotFoundException e){
     note(local("Instale um aplicativo compatível para abrir este arquivo.","Instala una aplicación compatible para abrir el archivo.","Installiere zum Öffnen eine passende App.","Install a compatible app to open this file."));
    }catch(Exception e){
     note(local("Não foi possível abrir o arquivo.","No se pudo abrir el archivo.","Datei konnte nicht geöffnet werden.","Could not open the file."));
    }
   });
  }
 }
 // Only the last completed receipt can open a file. No paths or URIs come from JavaScript.
 private static final class Download {
  final String key,ext;
  String name;
  byte[] payload;
  Download(String key,String ext,String name){this.key=key;this.ext=ext;this.name=name;}
 }
 private Download pending;
 private Uri lastUri;
 private String lastKey,lastMime;
 private boolean localPage(){
  return !isFinishing()&&!isDestroyed()&&web!=null&&HOME.equals(web.getUrl());
 }
 private void signal(String key,String status,int written,int total,String name){
  runOnUiThread(()->{
   if(!localPage())return;
   org.json.JSONArray args=new org.json.JSONArray();
   args.put(key).put(status).put(written).put(total).put(name);
   web.evaluateJavascript("window.integroTransfer&&window.integroTransfer.apply(null,"+args.toString()+")",null);
  });
 }
 private void pickDestination(Download job){
  if(!localPage()||pending!=job)return;
  signal(job.key,"select",0,job.payload.length,job.name);
  Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
   .setType(media(job.ext)).putExtra(Intent.EXTRA_TITLE,job.name);
  try{startActivityForResult(i,8);}catch(Exception e){finishDownload(job,null);}
 }
 private void finishDownload(Download job,Uri saved){
  runOnUiThread(()->{
   if(pending!=job)return;
   pending=null;
   if(saved==null){signal(job.key,"error",0,0,job.name);return;}
   lastUri=saved;lastKey=job.key;lastMime=media(job.ext);
   signal(job.key,Build.VERSION.SDK_INT>=29?"downloads":"saved",job.payload.length,job.payload.length,job.name);
  });
 }
 private void write(Download job,Uri selected){
  ContentResolver resolver=getContentResolver();
  Uri dest=selected;
  final boolean automatic=selected==null;
  try{
   if(automatic){
    if(Build.VERSION.SDK_INT<29)throw new IOException();
    ContentValues fields=new ContentValues();
    fields.put(MediaStore.MediaColumns.DISPLAY_NAME,job.name);
    fields.put(MediaStore.MediaColumns.MIME_TYPE,media(job.ext));
    fields.put(MediaStore.MediaColumns.RELATIVE_PATH,Environment.DIRECTORY_DOWNLOADS);
    fields.put(MediaStore.MediaColumns.IS_PENDING,1);
    dest=resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,fields);
    if(dest==null)throw new IOException();
   }
   final int size=job.payload.length;
   signal(job.key,"writing",0,size,job.name);
   try(OutputStream out=resolver.openOutputStream(dest,"w")){
    if(out==null)throw new IOException();
    long last=0;
    for(int offset=0;offset<size;){
     int n=Math.min(65536,size-offset);
     out.write(job.payload,offset,n);
     offset+=n;
     long now=SystemClock.elapsedRealtime();
     if(now-last>=65||offset==size){signal(job.key,"writing",offset,size,job.name);last=now;}
    }
    out.flush();
   }
   if(automatic&&Build.VERSION.SDK_INT>=29){
    ContentValues fields=new ContentValues();
    fields.put(MediaStore.MediaColumns.IS_PENDING,0);
    if(resolver.update(dest,fields,null,null)!=1)throw new IOException();
   }
  }catch(Exception e){
   if(automatic&&dest!=null)try{resolver.delete(dest,null,null);}catch(Exception ignored){}
   finishDownload(job,null);return;
  }
  // Providers may have added a suffix to disambiguate a duplicate name.
  try(android.database.Cursor cursor=resolver.query(dest,new String[]{android.provider.OpenableColumns.DISPLAY_NAME},null,null,null)){
   if(cursor!=null&&cursor.moveToFirst()&&!cursor.isNull(0))job.name=cursor.getString(0);
  }catch(Exception ignored){}
  finishDownload(job,dest);
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
  if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
  if(request==7&&picker!=null){picker.onReceiveValue(uri==null?null:new Uri[]{uri});picker=null;}
  if(request==8&&pending!=null&&Build.VERSION.SDK_INT<29){
   Download job=pending;final Uri dest=uri;
   if(result!=RESULT_OK){pending=null;signal(job.key,"cancel",0,0,"");return;}
   if(dest==null){finishDownload(job,null);return;}
   new Thread(()->write(job,dest),"IntegroSave").start();
  }
 }
 @Override public void onBackPressed(){web.evaluateJavascript("Boolean(window.integroBack && window.integroBack())",v->{if(!"true".equals(v))finish();});}
 @Override protected void onDestroy(){if(web!=null){web.removeJavascriptInterface("IntegroApp");web.destroy();}super.onDestroy();}
}
