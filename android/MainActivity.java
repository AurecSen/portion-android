package app.portion.diary;
import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String PAGE="https://appassets.androidplatform.net/index.html";
    private final String token=UUID.randomUUID().toString();
    private WebView web;
    private SQLiteDatabase db;
    private ValueCallback<Uri[]> callback;
    private static final int CAPTURE=411, PICK=412;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        Raia raia=new Raia(this);
        Outbox queue=new Outbox(this);
        db=openOrCreateDatabase("portion.db",MODE_PRIVATE,null);
        db.execSQL("CREATE TABLE IF NOT EXISTS diary (id INTEGER PRIMARY KEY, body TEXT NOT NULL)");
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        FrameLayout root=new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(255,253,247));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,wi)->{
                android.graphics.Insets i=wi.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(255,253,247));
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        WebSettings st=web.getSettings();
        st.setJavaScriptEnabled(true);
        st.setDomStorageEnabled(true);
        st.setAllowFileAccess(false);
        st.setAllowContentAccess(false);
        st.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        st.setUserAgentString(st.getUserAgentString()+" Portion/1.4 (https://github.com/AurecSen/portion-android)");
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                if(!r.isForMainFrame()||PAGE.equals(r.getUrl().toString()))return false;
                Uri target=r.getUrl();
                if(r.hasGesture()&&"https".equals(target.getScheme())&&target.getHost()!=null&&target.getUserInfo()==null){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,target).addCategory(Intent.CATEGORY_BROWSABLE));}
                    catch(ActivityNotFoundException ex){Toast.makeText(MainActivity.this,"No browser available.",Toast.LENGTH_SHORT).show();}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                if(!req.isForMainFrame()||!PAGE.equals(req.getUrl().toString()))return null;
                try(InputStream in=getAssets().open("index.html");ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                    byte[] b=new byte[8192];int n;
                    while((n=in.read(b))!=-1)buf.write(b,0,n);
                    // A per-launch capability keeps the opaque OCR frame out of the native bridge.
                    String bridge="<script>(()=>{const call=(a,x='')=>prompt('"+token+"'+a,x);"+
                        "window.PortionDB={keyStatus:()=>call('raHas'),setKey:x=>call('raSet',x),submit:x=>call('raSubmit',x),status:x=>call('raStatus',x),pending:()=>call('raList'),readTurn:x=>call('raRead',x),result:x=>call('raResult',x),forget:x=>call('raForget',x),load:()=>call('read'),save:x=>call('write',x)==='ok',theme:d=>call('theme',d?'dark':'light'),cleanup:()=>call('cleanup')};})();</script>";
                    String html=buf.toString("UTF-8").replace("<body>","<body>"+bridge);
                    WebResourceResponse res=new WebResourceResponse("text/html","UTF-8",new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
                    res.setResponseHeaders(java.util.Collections.singletonMap("Cache-Control","no-store"));
                    return res;
                }catch(IOException e){return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream("Could not load diary".getBytes(StandardCharsets.UTF_8)));}
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onJsPrompt(WebView view,String url,String message,String value,JsPromptResult result){
                if(!PAGE.equals(url)||!message.startsWith(token)){result.cancel();return true;}
                try{
                    String op=message.substring(token.length());
                    if(op.equals("raHas")){result.confirm(raia.enabled()?"yes":"no");return true;}
                    if(op.equals("raSet")){result.confirm(queue.configure(raia,value)?"ok":"no");return true;}
                    if(op.startsWith("ra")){result.confirm(queue.bridge(MainActivity.this,op,value));return true;}
                    if(op.equals("theme")){
                        boolean dark="dark".equals(value);
                        int bg=dark?Color.rgb(29,30,26):Color.rgb(255,253,247);
                        root.setBackgroundColor(bg);
                        web.setBackgroundColor(bg);
                        Window window=getWindow();
                        if(Build.VERSION.SDK_INT>=30){
                            WindowInsetsController controller=window.getInsetsController();
                            int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                            if(controller!=null)controller.setSystemBarsAppearance(dark?0:mask,mask);
                        }else{
                            window.setStatusBarColor(bg);
                            window.setNavigationBarColor(bg);
                            window.getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
                        }
                        result.confirm("ok");return true;
                    }
                    if(op.equals("read")){
                        try(Cursor c=db.rawQuery("SELECT body FROM diary WHERE id=1",null)){
                            result.confirm(c.moveToFirst()?c.getString(0):"");
                        }
                    }else if(op.equals("write")&&value!=null&&value.getBytes(StandardCharsets.UTF_8).length<1800000&&new JSONObject(value).optInt("version")==2){
                        db.execSQL("INSERT OR REPLACE INTO diary(id,body) VALUES(1,?)",new Object[]{value});result.confirm("ok");
                    }else if(op.equals("cleanup")){PhotoProvider.file(MainActivity.this).delete();result.confirm("ok");}
                    else result.cancel();
                }catch(Exception e){result.cancel();}
                return true;
            }
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(callback!=null)callback.onReceiveValue(null);
                callback=cb;
                boolean take=params.isCaptureEnabled();
                Intent intent;
                if(take){
                    PhotoProvider.file(MainActivity.this).delete();
                    intent=new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                    intent.putExtra(MediaStore.EXTRA_OUTPUT,PhotoProvider.URI);
                    intent.setClipData(ClipData.newRawUri("Photo",PhotoProvider.URI));
                    intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
                }else intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(intent,take?CAPTURE:PICK);}
                catch(Exception e){callback=null;cb.onReceiveValue(null);Toast.makeText(MainActivity.this,"Camera unavailable. Choose a saved photo instead.",Toast.LENGTH_LONG).show();}
                return true;
            }
        });
        PhotoProvider.file(this).delete();
        web.loadUrl(PAGE);
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::handleBack);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(callback==null)return;
        Uri uri=null;
        if(request==CAPTURE){
            revokeUriPermission(PhotoProvider.URI,Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            if(result==RESULT_OK&&PhotoProvider.file(this).length()>0)uri=PhotoProvider.URI;
        }else if(request==PICK&&result==RESULT_OK&&data!=null){
            ClipData files=data.getClipData();
            if(files!=null){
                java.util.ArrayList<Uri> picked=new java.util.ArrayList<>();
                for(int i=0;i<files.getItemCount()&&picked.size()<7;i++){
                    Uri next=files.getItemAt(i).getUri();
                    if(next!=null&&"content".equals(next.getScheme())&&!picked.contains(next))picked.add(next);
                }
                if(!picked.isEmpty()){
                    ValueCallback<Uri[]> current=callback;callback=null;
                    current.onReceiveValue(picked.toArray(new Uri[0]));return;
                }
            }
            if(data.getData()!=null&&"content".equals(data.getData().getScheme()))uri=data.getData();
        }
        ValueCallback<Uri[]> current=callback;callback=null;
        current.onReceiveValue(uri==null?null:new Uri[]{uri});
    }
    private void handleBack(){web.evaluateJavascript("typeof back==='function'&&back()",r->{if(!"true".equals(r))finish();});}
    @Override public void onBackPressed(){handleBack();}
    @Override protected void onDestroy(){
        if(callback!=null)callback.onReceiveValue(null);
        web.destroy();db.close();PhotoProvider.file(this).delete();super.onDestroy();
    }
}
