package app.portion.diary;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.util.Iterator;
import java.util.UUID;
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
        return prefs.edit().remove("user").remove("thread").remove("day").putString("iv",Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP))
             .putString("encrypted",Base64.encodeToString(encrypted,Base64.NO_WRAP)).commit();
    }
    private String secret() throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        byte[] iv=Base64.decode(prefs.getString("iv",""),Base64.NO_WRAP);
        cipher.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,iv));
        return new String(cipher.doFinal(Base64.decode(prefs.getString("encrypted",""),Base64.NO_WRAP)),StandardCharsets.UTF_8);
    }

    static class Failure extends Exception {
        final int status;
        Failure(int status){this.status=status;}
    }
    private static HttpsURLConnection open(String url,int timeout) throws Exception {
        URL target=new URL(url);
        if(!"https".equals(target.getProtocol())||target.getUserInfo()!=null||target.getHost().isEmpty())throw new IllegalArgumentException();
        HttpsURLConnection conn=(HttpsURLConnection)target.openConnection();
        conn.setUseCaches(false);
        conn.setInstanceFollowRedirects(false);
        conn.setConnectTimeout(Math.min(timeout,12000));
        conn.setReadTimeout(timeout);
        return conn;
    }
    private static void check(HttpsURLConnection conn) throws Exception {
        int code=conn.getResponseCode();
        if(code<200||code>=300)throw new Failure(code);
    }
    private static JSONObject receive(HttpsURLConnection conn) throws Exception {
        check(conn);
        try(InputStream in=conn.getInputStream();ByteArrayOutputStream data=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;
            while((n=in.read(buf))!=-1){
                if(data.size()+n>2000000)throw new IllegalArgumentException();
                data.write(buf,0,n);
            }
            return new JSONObject(data.toString("UTF-8"));
        }
    }
    private String agentKey;
    String user,thread;
    // Pin this job to the current credentials before letting it leave the queue.
    void begin(JSONObject job) throws Exception {
        agentKey=secret();
        user=prefs.getString("user",job.optString("user"));
        String d=job.getString("day");
        thread=d.equals(prefs.getString("day",""))?prefs.getString("thread",""):job.optString("thread");
    }
    void remember(String date){
        prefs.edit().putString("user",user).putString("thread",thread).putString("day",date).apply();
    }
    JSONObject post(String path,JSONObject data) throws Exception {
        if(!path.matches("/(users|conversations(/[A-Za-z0-9-]{1,95}/(messages|message-files/upload-url))?)"))throw new IllegalArgumentException();
        byte[] body=data.toString().getBytes(StandardCharsets.UTF_8);
        if(body.length>250000)throw new IllegalArgumentException();
        HttpsURLConnection conn=open(HOST+path,115000);
        try{
            conn.setRequestMethod("POST");conn.setDoOutput(true);
            conn.setFixedLengthStreamingMode(body.length);
            conn.setRequestProperty("Content-Type","application/json");
            conn.setRequestProperty("Agent-Secret-Key",agentKey);
            try(OutputStream out=conn.getOutputStream()){out.write(body);}
            return receive(conn);
        }finally{conn.disconnect();}
    }
    // A signed storage request never carries the agent key.
    void upload(JSONObject policy,String name,String src) throws Exception {
        if(!src.startsWith("data:image/jpeg;base64,")||src.length()>6000000)throw new IllegalArgumentException();
        byte[] jpeg=Base64.decode(src.substring(23),Base64.NO_WRAP);
        JSONObject spec=policy.optJSONObject("upload");
        String method=spec==null?"PUT":spec.getString("method");
        String url=spec==null?policy.getString("signedUrl"):spec.getString("url");
        HttpsURLConnection conn=open(url,55000);
        try{
            StringBuilder fields=new StringBuilder();
            String end="",type="image/jpeg";
            if("POST".equals(method)){
                JSONObject form=spec.getJSONObject("fields");
                String boundary="Portion"+UUID.randomUUID().toString();
                type="multipart/form-data; boundary="+boundary;
                for(Iterator<String> it=form.keys();it.hasNext();){
                    String key=it.next();
                    if(!key.matches("[a-zA-Z0-9_.-]+"))throw new IllegalArgumentException();
                    fields.append("--"+boundary+"\r\nContent-Disposition: form-data; name=\""+key+"\"\r\n\r\n"+form.getString(key)+"\r\n");
                }
                fields.append("--"+boundary+"\r\nContent-Disposition: form-data; name=\"file\"; filename=\""+name+"\"\r\nContent-Type: image/jpeg\r\n\r\n");
                end="\r\n--"+boundary+"--\r\n";
            }else if(!"PUT".equals(method))throw new IllegalArgumentException();
            byte[] start=fields.toString().getBytes(StandardCharsets.UTF_8),finish=end.getBytes(StandardCharsets.UTF_8);
            conn.setRequestMethod(method);conn.setDoOutput(true);
            conn.setFixedLengthStreamingMode(start.length+jpeg.length+finish.length);
            conn.setRequestProperty("Content-Type",type);
            try(OutputStream out=conn.getOutputStream()){out.write(start);out.write(jpeg);out.write(finish);}
            check(conn);
        }finally{conn.disconnect();}
    }
    static JSONObject facts(String code) throws Exception {
        if(!code.matches("[0-9]{8,14}"))return null;
        HttpsURLConnection conn=open("https://world.openfoodfacts.org/api/v2/product/"+code+".json?fields=brands,product_name,product_name_en,nutriments,serving_quantity,nutrition_data_per",3500);
        try{
            conn.setRequestProperty("User-Agent","Portion/1.4 (https://github.com/AurecSen/portion-android)");
            JSONObject p=receive(conn).getJSONObject("product"),n=p.getJSONObject("nutriments");
            if("serving".equals(p.optString("nutrition_data_per"))&&p.optDouble("serving_quantity",0)<=0)return null;
            String name=(p.optString("brands").split(",",-1)[0]+" "+p.optString("product_name_en",p.optString("product_name"))).trim();
            if(name.isEmpty())return null;
            JSONObject item=new JSONObject().put("name",name.substring(0,Math.min(90,name.length()))).put("g",100).put("source","Open Food Facts").put("code",code);
            String[] keys={"k","p","c","f"},values={"energy-kcal","proteins","carbohydrates","fat"};
            for(int i=0;i<4;i++){
                double v=n.optDouble(values[i]+"_100g",i==0?n.optDouble("energy-kj_100g")/4.184:Double.NaN);
                if(!Double.isFinite(v)||v<0||v>(i==0?1000:100))return null;
                item.put(keys[i],v);
            }
            return item;
        }finally{conn.disconnect();}
    }
}
