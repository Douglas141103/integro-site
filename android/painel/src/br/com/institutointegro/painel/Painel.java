package br.com.institutointegro.painel;

import android.Manifest;
import android.app.*;
import android.app.job.JobScheduler;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.*;
import android.provider.Settings;
import android.view.WindowInsets;
import android.webkit.WebView;
import android.widget.*;
import java.util.UUID;

public final class Painel extends Activity {
    private PortalInterno portal;
    private boolean consultando;
    private FrameLayout tela;
    private int reinicios;
    @Override public void onCreate(Bundle estado){
        super.onCreate(estado);Avisos.canal(this);
        getWindow().setStatusBarColor(0xff103f33);getWindow().setNavigationBarColor(0xff103f33);
        portal=new PortalInterno(this);
        tela=new FrameLayout(this);
        if(Build.VERSION.SDK_INT>=35)tela.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(i.left,i.top,i.right,i.bottom);return insets;
        });
        tela.setBackgroundColor(0xff103f33);tela.addView(portal.web);setContentView(tela);
        String destino=destino(getIntent());
        if(destino!=null)portal.abrir(destino);
        else if(estado==null||portal.web.restoreState(estado)==null)portal.abrir("#inicio");
    }
    void recuperar(PortalInterno anterior){
        if(anterior!=portal)return;
        final String url=anterior.ultimaPagina;
        tela.removeView(anterior.web);anterior.fechar();
        portal=new PortalInterno(this);
        portal.web.setLayerType(android.view.View.LAYER_TYPE_SOFTWARE,null);
        tela.addView(portal.web);
        if(reinicios++==0){portal.web.post(()->portal.web.loadUrl(url));return;}
        new AlertDialog.Builder(this).setTitle("O Android interrompeu a tela do Painel")
            .setMessage("Tente reabrir a tela. Se o problema persistir, atualize o Android System WebView no aparelho.")
            .setCancelable(false).setPositiveButton("Reabrir",(d,w)->portal.web.loadUrl(url))
            .setNegativeButton("Fechar",(d,w)->finish()).show();
    }
    @Override public void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);portal.web.saveState(b);}
    @Override public void onNewIntent(Intent i){super.onNewIntent(i);setIntent(i);String d=destino(i);if(d!=null)portal.abrir(d);}
    private String destino(Intent i){
        if(!"abrir".equals(i.getAction()))return null;
        i.setAction(null);String tipo=i.getStringExtra("destino"),id=i.getStringExtra("registro");
        if((!"protocolo".equals(tipo)&&!"reuniao".equals(tipo))||id==null)return null;
        try{return "?"+tipo+"="+UUID.fromString(id)+("protocolo".equals(tipo)?"#documentos":"#reunioes");}
        catch(IllegalArgumentException erro){return null;}
    }
    @Override public void onBackPressed(){
        portal.web.evaluateJavascript("(function(){var d=document.querySelector('dialog[open]');if(d){d.close();return true;}return false;})()",r->{
            if("true".equals(r))return;
            if(portal.web.canGoBack())portal.web.goBack();else finish();
        });
    }
    @Override public void onActivityResult(int req,int resultado,Intent dados){super.onActivityResult(req,resultado,dados);portal.resultado(req,resultado,dados);}
    @Override protected void onDestroy(){portal.fechar();super.onDestroy();}
    void opcoesAvisos(){
        boolean chave=Avisos.prefs(this).contains("chave"), ativo=Avisos.prefs(this).getBoolean("vinculado",false);
        String acao=!Avisos.permitido(this)?"Permitir notificações":ativo?"Conferir novos avisos":chave?"Confirmar vínculo":"Ativar notificações";
        String[] itens=chave?new String[]{acao,"Testar aviso","Desvincular este aparelho"}:new String[]{acao,"Testar aviso"};
        new AlertDialog.Builder(this).setTitle("Notificações do Painel").setItems(itens,(d,n)->{
            if(n==0){if(ativo&&Avisos.permitido(this)){consultar();mensagem("Consultando novos avisos.");}else autorizar();}
            else if(n==1)testar();
            else new AlertDialog.Builder(this).setMessage("Desvincular os avisos deste aparelho?").setNegativeButton("Voltar",null)
                .setPositiveButton("Desvincular",(dialog,which)->new Thread(()->{
                    try{Avisos.desativar(this);runOnUiThread(()->mensagem("Aparelho desvinculado."));}
                    catch(Exception erro){runOnUiThread(()->mensagem("Conecte-se à internet para desvincular."));}
                }).start()).show();
        }).setNegativeButton("Fechar",null).show();
    }
    void sairDosAvisos(){
        getSystemService(JobScheduler.class).cancel(1062);
        new Thread(()->{
            try{Avisos.desativar(this);}catch(Exception offline){Avisos.prefs(this).edit().clear().commit();}
            getSystemService(NotificationManager.class).cancelAll();
        }).start();
    }
    private void autorizar(){
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},11);return;
        }
        if(!Avisos.permitido(this)){ajustes();return;}vincular();
    }
    private void ajustes(){startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));}
    @Override public void onRequestPermissionsResult(int req,String[] p,int[] resultado){
        super.onRequestPermissionsResult(req,p,resultado);
        if(req!=11)return;
        if(resultado.length>0&&resultado[0]==PackageManager.PERMISSION_GRANTED)vincular();
        else new AlertDialog.Builder(this).setMessage("Permita as notificações para receber os avisos do Painel.")
            .setNegativeButton("Agora não",null).setPositiveButton("Configurações",(d,w)->ajustes()).show();
    }
    private void vincular(){
        SharedPreferences p=Avisos.prefs(this);
        if(p.getBoolean("vinculado",false)){consultar();return;}
        String key=p.getString("chave",null);
        if(key==null){key=Avisos.novaChave();p.edit().putString("chave",key).commit();}
        String hash=Avisos.identificador(key);Avisos.agendar(this);
        portal.abrir("?vincular="+System.currentTimeMillis()+"#android-avisos-"+hash);
    }
    private void testar(){
        if(!Avisos.permitido(this)){autorizar();return;}
        PendingIntent abrir=PendingIntent.getActivity(this,78,new Intent(this,Painel.class),PendingIntent.FLAG_IMMUTABLE);
        getSystemService(NotificationManager.class).notify("teste",0,new Notification.Builder(this,Avisos.CANAL)
            .setSmallIcon(R.drawable.aviso).setContentTitle("Teste do Painel Integro").setContentText("Os avisos estão permitidos neste aparelho.")
            .setAutoCancel(true).setContentIntent(abrir).build());mensagem("Aviso de teste enviado.");
    }
    private void mensagem(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    void consultar(){
        if(consultando||!Avisos.prefs(this).contains("chave"))return;
        consultando=true;new Thread(()->{
            try{Avisos.atualizar(this);}catch(Exception transitoria){/* O agendamento repete a consulta. */}
            finally{runOnUiThread(()->consultando=false);}
        }).start();
    }
    @Override protected void onResume(){super.onResume();consultar();}
}
