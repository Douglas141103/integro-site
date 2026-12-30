package br.com.institutointegro.apps;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.util.Base64;
import java.io.*;
import java.util.Collections;

// Local viewer for a single self-contained document. No network permission.
public final class LocalApp extends Activity {
 private static final String HOME="https://appassets.androidplatform.net/index.html";
 private byte[] pending;
 private WebView web;
 private void note(String msg){runOnUiThread(()->Toast.makeText(this,msg,Toast.LENGTH_LONG).show());}
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  FrameLayout frame=new FrameLayout(this);frame.setBackgroundColor(Color.WHITE);setContentView(frame);
  getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
  getWindow().setStatusBarColor(Color.WHITE);getWindow().setNavigationBarColor(Color.WHITE);
  if(Build.VERSION.SDK_INT>=30){
   getWindow().setDecorFitsSystemWindows(false);
   frame.setOnApplyWindowInsetsListener((v,in)->{
    android.graphics.Insets s=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
    v.setPadding(s.left,s.top,s.right,s.bottom);return WindowInsets.CONSUMED;
   });
  }
  web=new WebView(this);frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
   @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    if(HOME.equals(r.getUrl().toString())&&r.isForMainFrame())try{
     return new WebResourceResponse("text/html","UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),getAssets().open("index.html"));
    }catch(IOException e){note("Não foi possível abrir o app.");}
    return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,null);
   }
  });
  web.setWebChromeClient(new WebChromeClient());
  web.addJavascriptInterface(new Output(),"LocalFile");
  web.loadUrl(HOME);
 }
 public final class Output {
  @JavascriptInterface public void save(String encoded,String type,String name){
   if(encoded==null||encoded.length()>6000000||name==null||type==null)return;
   String mime;
   switch(type){
    case "pdf":mime="application/pdf";break;
    case "csv":mime="text/csv";break;
    case "json":mime="application/json";break;
    default:return;
   }
   runOnUiThread(()->{
    if(pending!=null||!HOME.equals(web.getUrl()))return;
    try{
     pending=Base64.decode(encoded,Base64.DEFAULT);
     String safe=name.replaceAll("[^\\p{L}\\p{N} -]"," ").trim();
     startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
       .setType(mime).putExtra(Intent.EXTRA_TITLE,(safe.isEmpty()?"Dados":safe)+"."+type),23);
    }catch(Exception e){pending=null;note("Não foi possível iniciar o download.");}
   });
  }
 }
 @Override protected void onActivityResult(int code,int status,Intent result){
  super.onActivityResult(code,status,result);
  if(code!=23)return;
  final byte[] data=pending;pending=null;
  if(data==null||status!=RESULT_OK||result==null||result.getData()==null)return;
  new Thread(()->{
   try(OutputStream out=getContentResolver().openOutputStream(result.getData())){out.write(data);}
   catch(Exception e){note("Não foi possível salvar o arquivo.");return;}
   note("Arquivo salvo.");
  }).start();
 }
 @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}
