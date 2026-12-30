package app.setbook.preview;
import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;
public class Bell extends BroadcastReceiver {
    static long end(Context c){return c.getSharedPreferences("rest",0).getLong("end",0);}
    static void set(Context c,long end){
        AlarmManager mgr=c.getSystemService(AlarmManager.class);
        PendingIntent p=PendingIntent.getBroadcast(c,2,new Intent(c,Bell.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        c.getSharedPreferences("rest",0).edit().putLong("end",end).apply();
        mgr.cancel(p);
        if(end>0)mgr.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,end,p);
        c.getSystemService(NotificationManager.class).cancel(2);
    }
    @Override public void onReceive(Context c,Intent i){notifyIfDue(c);}
    static void notifyIfDue(Context c){
        long time=end(c);
        if(time<=0||System.currentTimeMillis()<time)return;
        set(c,0);
        if(System.currentTimeMillis()-time>120000)return;
        NotificationManager n=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=new NotificationChannel("setbook","Set timer",NotificationManager.IMPORTANCE_HIGH);
        ch.enableVibration(true);
        n.createNotificationChannel(ch);
        if(n.areNotificationsEnabled() && (Build.VERSION.SDK_INT<33||c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")==0)){
            Intent open=new Intent(c,Setbook.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
            n.notify(2,new Notification.Builder(c,"setbook").setSmallIcon(R.drawable.mark).setContentTitle("Setbook").setContentText("Timer finished").setContentIntent(PendingIntent.getActivity(c,0,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT)).setAutoCancel(true).build());
        }else{
            Ringtone sound=RingtoneManager.getRingtone(c,RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION));
            if(sound!=null)sound.play();
        }
    }
}
