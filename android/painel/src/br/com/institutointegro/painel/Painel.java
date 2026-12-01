package br.com.institutointegro.painel;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.*;
import java.util.UUID;

public final class Painel extends Activity {
    private static final int VERDE=0xff103f33, TEXTO=0xff18372e;
    private LinearLayout main;
    private TextView situacao,codigo;
    private Button ativar,remover,teste;
    private boolean consultando;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        Avisos.canal(this);
        getWindow().setStatusBarColor(VERDE);getWindow().setNavigationBarColor(VERDE);
        construir();
        abrirAviso(getIntent());
    }
    @Override public void onNewIntent(Intent i){super.onNewIntent(i);setIntent(i);abrirAviso(i);}
    private void abrirAviso(Intent i){
        if(!"abrir".equals(i.getAction()))return;
        String destino=i.getStringExtra("destino"),valor=i.getStringExtra("registro");
        i.setAction(null);
        if(!"protocolo".equals(destino)&&!"reuniao".equals(destino))return;
        try{
            String id=UUID.fromString(valor).toString();
            portal("?"+destino+"="+id+("protocolo".equals(destino)?"#documentos":"#reunioes"));
        }catch(RuntimeException invalido){mensagem("Este aviso não tem um registro válido.");}
    }
    private void portal(String fim){
        Intent abrir=new Intent(Intent.ACTION_VIEW,Uri.parse(Avisos.PORTAL+fim));
        Bundle extras=new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION",null);abrir.putExtras(extras);
        abrir.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR",VERDE);
        try{startActivity(abrir);}catch(ActivityNotFoundException e){mensagem("Instale ou habilite um navegador para acessar o Portal.");}
    }
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private GradientDrawable fundo(int cor,int raio){
        GradientDrawable d=new GradientDrawable();d.setColor(cor);d.setCornerRadius(dp(raio));return d;
    }
    private TextView texto(LinearLayout pai,String s,int tam,int cor,boolean bold){
        TextView t=new TextView(this);t.setText(s);t.setTextSize(tam);t.setTextColor(cor);
        if(bold)t.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));pai.addView(t);return t;
    }
    private Button botao(LinearLayout pai,String rotulo,Runnable acao,boolean forte){
        Button b=new Button(this);b.setText(rotulo);b.setAllCaps(false);b.setTextSize(16);b.setMinHeight(dp(48));
        b.setTextColor(forte?0xffffffff:VERDE);b.setBackground(fundo(forte?VERDE:0xffe8f1ec,10));
        LinearLayout.LayoutParams l=new LinearLayout.LayoutParams(-1,-2);l.topMargin=dp(9);pai.addView(b,l);
        b.setOnClickListener(v->acao.run());return b;
    }
    private LinearLayout bloco(){
        LinearLayout v=new LinearLayout(this);v.setOrientation(LinearLayout.VERTICAL);
        v.setPadding(dp(18),dp(15),dp(18),dp(18));v.setBackground(fundo(0xffffffff,14));
        LinearLayout.LayoutParams l=new LinearLayout.LayoutParams(-1,-2);l.topMargin=dp(16);main.addView(v,l);return v;
    }
    private void construir(){
        ScrollView tela=new ScrollView(this);tela.setFillViewport(true);tela.setBackgroundColor(0xfff0f5f1);
        if(Build.VERSION.SDK_INT>=35)tela.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(i.left,i.top,i.right,i.bottom);return insets;
        });
        main=new LinearLayout(this);main.setOrientation(LinearLayout.VERTICAL);main.setPadding(dp(18),dp(25),dp(18),dp(24));
        tela.addView(main);setContentView(tela);
        texto(main,"INSTITUTO INTEGRO",13,VERDE,true);
        texto(main,"Painel de Gestão",32,TEXTO,true);
        LinearLayout a=bloco();texto(a,"Área de gestão",20,TEXTO,true);
        botao(a,"Abrir Painel",()->portal("#inicio"),true);
        botao(a,"Protocolos",()->portal("#protocolos"),false);
        botao(a,"Sala de reunião",()->portal("#reunioes"),false);
        LinearLayout n=bloco();texto(n,"Notificações",20,TEXTO,true);
        situacao=texto(n,"",15,TEXTO,false);situacao.setPadding(0,dp(5),0,0);
        codigo=texto(n,"",16,VERDE,true);
        ativar=botao(n,"Ativar notificações",this::autorizar,true);
        teste=botao(n,"Testar aviso neste aparelho",this::testar,false);
        remover=botao(n,"Desvincular aparelho",()->new AlertDialog.Builder(this).setTitle("Desvincular aparelho?")
            .setMessage("Os avisos deste Painel deixarão de chegar aqui.").setNegativeButton("Voltar",null)
            .setPositiveButton("Desvincular",(d,w)->desvincular()).show(),false);
        render();
    }
    private void render(){
        SharedPreferences p=Avisos.prefs(this);String key=p.getString("chave",null);
        boolean vinculado=p.getBoolean("vinculado",false),liberado=Avisos.permitido(this);
        situacao.setText(vinculado?(liberado?"Ativas para propostas, respostas e execução. O Android verifica novidades periodicamente.":"Aparelho vinculado. Libere os avisos nas configurações do Android."):
            key!=null?"Confirme o vínculo no Painel com sua conta de gestão.":"Receba avisos dos protocolos e das duas coordenações.");
        codigo.setVisibility(key!=null&&!vinculado?View.VISIBLE:View.GONE);
        if(key!=null&&!vinculado)codigo.setText("Código do aparelho · "+Avisos.identificador(key).substring(0,6).toUpperCase(java.util.Locale.ROOT));
        ativar.setVisibility(vinculado&&liberado?View.GONE:View.VISIBLE);
        ativar.setText(vinculado?"Permitir avisos no Android":key==null?"Ativar notificações":"Confirmar vínculo no Portal");
        teste.setVisibility(liberado?View.VISIBLE:View.GONE);remover.setVisibility(key==null?View.GONE:View.VISIBLE);
    }
    private void autorizar(){
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},11);return;
        }
        if(!Avisos.permitido(this)){ajustes();return;}
        vincular();
    }
    private void ajustes(){startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));}
    @Override public void onRequestPermissionsResult(int req,String[] permissoes,int[] resultado){
        super.onRequestPermissionsResult(req,permissoes,resultado);
        if(req!=11)return;
        if(resultado.length>0&&resultado[0]==PackageManager.PERMISSION_GRANTED)vincular();
        else new AlertDialog.Builder(this).setMessage("Para receber os avisos, permita as notificações do Painel Integro.")
            .setNegativeButton("Agora não",null).setPositiveButton("Configurações",(d,w)->ajustes()).show();
    }
    private void vincular(){
        SharedPreferences p=Avisos.prefs(this);
        if(p.getBoolean("vinculado",false)){render();return;}
        String key=p.getString("chave",null);
        if(key==null){key=Avisos.novaChave();p.edit().putString("chave",key).commit();}
        String hash=Avisos.identificador(key);Avisos.agendar(this);render();
        new AlertDialog.Builder(this).setTitle("Vincular este aparelho")
            .setMessage("No Portal, confirme o código "+hash.substring(0,6).toUpperCase(java.util.Locale.ROOT)+". Use sua conta de gestão e depois volte ao aplicativo.")
            .setNegativeButton("Voltar",null).setPositiveButton("Abrir Portal",(d,w)->portal("#android-avisos-"+hash)).show();
    }
    private void desvincular(){
        remover.setEnabled(false);new Thread(()->{
            try{Avisos.desativar(this);runOnUiThread(()->{render();mensagem("Aparelho desvinculado.");});}
            catch(Exception e){runOnUiThread(()->mensagem("Conecte-se à internet para desvincular o aparelho."));}
            finally{runOnUiThread(()->remover.setEnabled(true));}
        }).start();
    }
    private void testar(){
        PendingIntent abrir=PendingIntent.getActivity(this,78,new Intent(this,Painel.class),PendingIntent.FLAG_IMMUTABLE);
        getSystemService(NotificationManager.class).notify("teste",0,new Notification.Builder(this,Avisos.CANAL)
            .setSmallIcon(R.drawable.aviso).setContentTitle("Teste do Painel Integro")
            .setContentText("Os avisos estão permitidos neste aparelho.").setAutoCancel(true).setContentIntent(abrir).build());
        mensagem("Aviso de teste enviado.");
    }
    private void mensagem(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    @Override protected void onResume(){
        super.onResume();render();
        if(consultando||!Avisos.prefs(this).contains("chave"))return;
        consultando=true;new Thread(()->{
            try{Avisos.atualizar(this);}catch(Exception e){runOnUiThread(()->mensagem("Consulta de avisos indisponível. O aplicativo tentará novamente."));}
            finally{runOnUiThread(()->{consultando=false;render();});}
        }).start();
    }
}
