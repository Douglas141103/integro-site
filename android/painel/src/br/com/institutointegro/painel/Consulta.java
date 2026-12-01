package br.com.institutointegro.painel;
import android.app.job.*;
public final class Consulta extends JobService {
    @Override public boolean onStartJob(JobParameters job){
        new Thread(()->{
            boolean retry=false;
            try{Avisos.atualizar(getApplicationContext());}catch(Exception transitoria){retry=true;}
            jobFinished(job,retry);
        }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters job){return true;}
}
