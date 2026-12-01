package br.com.institutointegro.painel;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.io.*;
import java.security.*;
import org.json.*;

final class Avisos {
    static final String PORTAL="https://www.institutointegro.com.br/portal/sala-reuniao.html";
    private static final String RPC="https://kvdfnmwuxmpalsyuytwt.supabase.co/rest/v1/rpc/painel_android_avisos";
    private static final String PUBLICA="sb_publishable_GP076p73HPtaU7Q6EyK3Mg_5fYc7pAu";
    static final String CANAL="painel_producao";
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("avisos",Context.MODE_PRIVATE);}
    private static String hex(byte[] bytes){
        StringBuilder out=new StringBuilder();
        for(byte b:bytes)out.append(String.format(java.util.Locale.ROOT,"%02x",b & 255));
        return out.toString();
    }
    static String novaChave(){byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);return hex(bytes);}
    static String identificador(String chave){
        try{return hex(MessageDigest.getInstance("SHA-256").digest(chave.getBytes(StandardCharsets.US_ASCII)));}
        catch(NoSuchAlgorithmException impossible){throw new IllegalStateException(impossible);}
    }
    static void canal(Context c){
        NotificationChannel ch=new NotificationChannel(CANAL,"Protocolos e coordenações",NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("Propostas, respostas e etapas de execução do Painel");
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }
    static boolean permitido(Context c){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=m.getNotificationChannel(CANAL);
        return m.areNotificationsEnabled()&&ch!=null&&ch.getImportance()!=NotificationManager.IMPORTANCE_NONE;
    }
    static void agendar(Context c){
        JobInfo job=new JobInfo.Builder(1062,new ComponentName(c,Consulta.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(15*60*1000L).setPersisted(true).build();
        c.getSystemService(JobScheduler.class).schedule(job);
    }
    static synchronized void desativar(Context c) throws Exception{
        String key=prefs(c).getString("chave",null);
        if(key!=null)consulta(key,0,true);
        prefs(c).edit().clear().commit();
        c.getSystemService(JobScheduler.class).cancel(1062);
        c.getSystemService(NotificationManager.class).cancelAll();
    }
    private static JSONObject consulta(String key,long pos,boolean remover) throws Exception{
        HttpURLConnection con=(HttpURLConnection)new URL(RPC).openConnection();
        try{
            con.setRequestMethod("POST");con.setConnectTimeout(10000);con.setReadTimeout(12000);
            con.setRequestProperty("Content-Type","application/json");con.setRequestProperty("apikey",PUBLICA);
            con.setDoOutput(true);
            JSONObject args=new JSONObject().put("p_chave",key).put("p_apos",pos).put("p_desvincular",remover);
            try(OutputStream out=con.getOutputStream()){out.write(args.toString().getBytes(StandardCharsets.UTF_8));}
            if(con.getResponseCode()!=200)throw new IOException("Consulta indisponível");
            try(BufferedReader r=new BufferedReader(new InputStreamReader(con.getInputStream(),StandardCharsets.UTF_8))){
                StringBuilder body=new StringBuilder();String line;
                while((line=r.readLine())!=null)body.append(line);
                return new JSONObject(body.toString());
            }
        }finally{con.disconnect();}
    }
    static synchronized void atualizar(Context c) throws Exception{
        SharedPreferences p=prefs(c);String key=p.getString("chave",null);
        if(key==null)return;
        long cursor=p.getLong("cursor",0);
        for(int pagina=0;pagina<4;pagina++){
            JSONObject res=consulta(key,cursor,false);
            if(!res.optBoolean("vinculado")){
                if(p.getBoolean("vinculado",false)){
                    p.edit().clear().commit();
                    c.getSystemService(JobScheduler.class).cancel(1062);
                    c.getSystemService(NotificationManager.class).cancelAll();
                }
                return;
            }
            p.edit().putBoolean("vinculado",true).apply();
            if(!permitido(c))return;
            JSONArray eventos=res.getJSONArray("eventos");
            for(int i=0;i<eventos.length();i++){
                JSONObject e=eventos.getJSONObject(i);cursor=e.getLong("id");
                publicar(c,e);p.edit().putLong("cursor",cursor).commit();
            }
            if(eventos.length()<30)return;
        }
    }
    private static String titulo(String tipo){
        switch(tipo){
            case "aberto":return "Novo protocolo";
            case "entregue":return "Nova versão do documento";
            case "resposta_comentario":return "A coordenação respondeu";
            case "aceito":return "Proposta aceita";
            case "recusado":return "Proposta recusada";
            case "conselho":return "Proposta enviada ao conselho";
            case "em_aplicacao":return "Trabalho em aplicação";
            case "finalizado":return "Release de execução disponível";
            case "revisao_encaminhada":
            case "revisao":return "Documento devolvido para correção";
            case "resposta_reuniao":return "Nova resposta na reunião";
            case "duvida":
            case "tramite_duvida":return "Esclarecimento solicitado";
            case "consulta_setor":return "Pergunta encaminhada à área técnica";
            case "consulta_respondida":return "Resposta da área técnica registrada";
            case "tramite_ajuste":return "Ajuste solicitado no documento";
            case "pronto_direcao":return "Documento pronto para a Direção";
            case "esclarecimento":return "Dúvida respondida";
            default:return "Atualização no protocolo";
        }
    }
    private static String nomeDaArea(String area){
        switch(area){
            case "financas":return "Finanças e Investimentos";
            case "tecnologia":return "Tecnologia e Desenvolvimento";
            case "qualidade":return "Qualidade e Melhoria Contínua";
            case "juridico":return "Apoio Jurídico e Governança";
            case "secretaria_geral":return "Secretaria-Geral";
            case "pedagogico":return "Pedagógico";
            default:return "Painel Integro";
        }
    }
    private static void publicar(Context c,JSONObject e) throws JSONException{
        String tipo=e.getString("tipo"),eid=Long.toString(e.getLong("id"));
        boolean sala=tipo.equals("resposta_reuniao");
        String id=e.getString(sala?"reuniao":"protocolo");
        String area=nomeDaArea(e.getString("area"));
        String texto=sala?area:"Protocolo nº "+e.getLong("numero")+" · Origem: "+area;
        Intent abrir=new Intent(c,Painel.class).setAction("abrir").setData(Uri.parse("integropainel://aviso/"+eid)).putExtra("destino",sala?"reuniao":"protocolo").putExtra("registro",id);
        PendingIntent toque=PendingIntent.getActivity(c,0,abrir,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification aviso=new Notification.Builder(c,CANAL).setSmallIcon(R.drawable.aviso).setColor(0xff174a3c)
            .setContentTitle(titulo(tipo)).setContentText(texto).setContentIntent(toque)
            .setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build();
        c.getSystemService(NotificationManager.class).notify(eid,1,aviso);
    }
}
