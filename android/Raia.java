package app.portion.diary;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** The WebView can send a diary request. It cannot retrieve the stored secret. */
final class Raia {
    private static final String ALIAS="portion.raia.key";
    private static final String HOST="https://api.raia2.com/external";
    private final SharedPreferences prefs;
    Raia(Context context){prefs=context.getSharedPreferences("raia",Context.MODE_PRIVATE);}
    boolean enabled(){return prefs.contains("encrypted");}

    private SecretKey key(boolean create) throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if(ks.containsAlias(ALIAS)) return (SecretKey)ks.getKey(ALIAS,null);
        if(!create) throw new IllegalStateException();
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return gen.generateKey();
    }
    boolean configure(String value) throws Exception {
        if(value.isEmpty())return prefs.edit().clear().commit();
        if(!value.matches("[!-~]{12,1500}"))return false;
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,key(true));
        byte[] encrypted=cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        return prefs.edit().putString("iv",Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP))
             .putString("encrypted",Base64.encodeToString(encrypted,Base64.NO_WRAP)).commit();
    }
    private String secret() throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        byte[] iv=Base64.decode(prefs.getString("iv",""),Base64.NO_WRAP);
        cipher.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,iv));
        return new String(cipher.doFinal(Base64.decode(prefs.getString("encrypted",""),Base64.NO_WRAP)),StandardCharsets.UTF_8);
    }
    void send(String value,WebView view,String page) throws Exception {
        JSONObject job=new JSONObject(value);
        int id=job.getInt("id");
        String path=job.getString("path");
        if(!enabled()||!path.matches("/(users|conversations(/[A-Za-z0-9-]{1,95}/(messages|message-files/upload-url))?)"))throw new IllegalArgumentException();
        byte[] body=job.getJSONObject("data").toString().getBytes(StandardCharsets.UTF_8);
        if(body.length>250000)throw new IllegalArgumentException();
        new Thread(()->{
            HttpsURLConnection conn=null;
            try{
                conn=(HttpsURLConnection)new URL(HOST+path).openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(12000);conn.setReadTimeout(60000);
                conn.setRequestMethod("POST");conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type","application/json");
                conn.setRequestProperty("Agent-Secret-Key",secret());
                try(OutputStream out=conn.getOutputStream()){out.write(body);}
                int code=conn.getResponseCode();
                if(code<200||code>=300){reply(view,page,id,code,"");return;}
                try(InputStream in=conn.getInputStream();ByteArrayOutputStream data=new ByteArrayOutputStream()){
                    byte[] buf=new byte[8192];int n;
                    while((n=in.read(buf))!=-1){
                        if(data.size()+n>2000000)throw new IllegalArgumentException();
                        data.write(buf,0,n);
                    }
                    reply(view,page,id,200,data.toString("UTF-8"));
                }
            }catch(Exception e){reply(view,page,id,0,"");}
            finally{if(conn!=null)conn.disconnect();}
        },"portion-api").start();
    }
    private void reply(WebView view,String page,int id,int status,String body){
        view.post(()->{if(page.equals(view.getUrl()))view.evaluateJavascript("nativeReply("+id+","+status+","+JSONObject.quote(body)+")",null);});
    }
}
