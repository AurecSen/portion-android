package app.portion.diary;

import android.app.*;
import android.content.Intent;
import android.os.IBinder;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Only started by a user send. No photos, message text or credentials in intents or notifications. */
public final class SendService extends Service {
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private static final String CHANNEL="portion.sends";

    @Override public int onStartCommand(Intent intent,int flags,int startId){
        NotificationManager nm=getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Sending diary messages",NotificationManager.IMPORTANCE_LOW));
        Intent open=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap=PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE);
        startForeground(101,new Notification.Builder(this,CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_upload)
            .setContentTitle("Portion").setContentText("Sending your message").setContentIntent(tap)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setOnlyAlertOnce(true).setOngoing(true).build());
        String id=intent.getStringExtra("id");
        worker.execute(()->{
            try{new Outbox(this).run(this,id);}
            finally{stopSelf(startId);}
        });
        return START_NOT_STICKY;
    }
    @Override public void onTimeout(int id,int type){stopSelf();}
    @Override public void onDestroy(){worker.shutdown();super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}
