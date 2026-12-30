package app.setbook.preview;
import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.os.*;
import android.view.*;
import android.webkit.*;

public class Setbook extends Activity {
    WebView view;
    final Handler main = new Handler(Looper.getMainLooper());
    final Runnable finishTimer = () -> Bell.notifyIfDue(this);
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setStatusBarColor(Color.rgb(255,254,250));
        getWindow().setNavigationBarColor(Color.rgb(255,254,250));
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        view = new WebView(this);
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
        });
        view.addJavascriptInterface(new TimerBridge(),"Native");
        setContentView(view);
        view.loadUrl("file:///android_asset/Setbook-preview.html");
    }
    public class TimerBridge {
        @JavascriptInterface public void schedule(long end){
            main.post(()->{
                if(end<=System.currentTimeMillis() || end>System.currentTimeMillis()+7200000L)return;
                if(Build.VERSION.SDK_INT>=33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0 && !getPreferences(0).getBoolean("asked",false)){
                    getPreferences(0).edit().putBoolean("asked",true).apply();
                    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},1);
                }
                Bell.set(Setbook.this,end);
                update();
            });
        }
        @JavascriptInterface public void cancel(){main.post(()->{main.removeCallbacks(finishTimer);Bell.set(Setbook.this,0);});}
    }
    void update(){
        main.removeCallbacks(finishTimer);
        long end=Bell.end(this);
        if(end>0)main.postDelayed(finishTimer,Math.max(0,end-System.currentTimeMillis()));
    }
    @Override public void onBackPressed(){view.evaluateJavascript("window.goBack && window.goBack()",v->{if(!"true".equals(v))finish();});}
    @Override protected void onResume(){super.onResume();update();}
    @Override protected void onDestroy(){main.removeCallbacks(finishTimer);view.removeJavascriptInterface("Native");view.destroy();super.onDestroy();}
}
