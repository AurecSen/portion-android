package app.portion.diary;

import android.content.Context;
import android.content.Intent;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

/** One private, atomic request and result per send. Never replay an uncertain POST. */
final class Outbox {
    private static final Map<String,String> live=new HashMap<>();
    private final File dir;
    Outbox(Context context){dir=new File(context.getNoBackupFilesDir(),"outbox");}
    private AtomicFile file(String id,String ext){
        if(!id.matches("[0-9a-f-]{36}"))throw new IllegalArgumentException();
        return new AtomicFile(new File(dir,id+ext));
    }
    private void write(String id,String ext,String value) throws Exception {
        AtomicFile f=file(id,ext);
        FileOutputStream stream=f.startWrite();
        try{
            stream.write(value.getBytes(StandardCharsets.UTF_8));f.finishWrite(stream);
        }catch(Exception e){f.failWrite(stream);throw e;}
    }
    String read(String id,String ext) throws Exception {
        return new String(file(id,ext).readFully(),StandardCharsets.UTF_8);
    }
    private void forget(String id){
        live.remove(id);file(id,".job").delete();file(id,".reply").delete();
    }
    private JSONArray list(boolean clear){
        JSONArray ids=new JSONArray();
        File[] files=dir.listFiles();
        if(files==null)return ids;
        Arrays.sort(files,Comparator.comparingLong(File::lastModified));
        for(File f:files){
            String s=f.getName();
            if(s.length()<36)continue;
            String id=s.substring(0,36);
            if(!id.matches("[0-9a-f-]{36}"))continue;
            if(clear||(!live.containsKey(id)&&System.currentTimeMillis()-f.lastModified()>86400000L)){
                forget(id);f.delete();
            }else if(s.endsWith(".job")&&f.exists())ids.put(id);
        }
        return ids;
    }
    boolean configure(Raia api,String value) throws Exception {
        synchronized(live){
            if(!api.configure(value))return false;
            list(true);return true;
        }
    }
    String bridge(Context context,String op,String value) throws Exception {
        synchronized(live){
            switch(op){
                case "raList":return list(false).toString();
                case "raRead":return read(value,".job");
                case "raResult":return read(value,".reply");
                case "raForget":forget(value);return "ok";
                case "raStatus":
                    if(live.containsKey(value))return live.get(value);
                    return file(value,".reply").getBaseFile().exists()?"ready":"interrupted";
                case "raSubmit":
                    if(value.isEmpty()||value.length()>24000000||list(false).length()>=24)return "";
                    String id=UUID.randomUUID().toString();
                    try{
                        write(id,".job",value);
                        live.put(id,"Queued");
                        try{context.startForegroundService(new Intent(context,SendService.class).putExtra("id",id));}
                        catch(IllegalStateException | SecurityException ex){
                            // User left before Android allowed startup. Keep the draft for manual retry.
                            live.remove(id);
                        }
                        return id;
                    }catch(Exception e){forget(id);throw e;}
                default:throw new IllegalArgumentException();
            }
        }
    }
    private void stage(String id,String label) throws IOException {
        synchronized(live){
            if(!live.containsKey(id))throw new IOException();
            live.put(id,label);
        }
    }
    void run(Context context,String id){
        JSONObject result=new JSONObject();
        String step="setup";
        try{
            stage(id,"Sending…");
            JSONObject j=new JSONObject(read(id,".job"));
            Raia api=new Raia(context);
            synchronized(live){stage(id,"Sending…");api.begin(j);}
            String day=j.getString("day");
            if(api.user.isEmpty()){
                api.user=api.post("/users",new JSONObject().put("fkId",j.getString("deviceId")).put("firstName","Portion").put("lastName","Diary")).getString("id");
            }
            stage(id,"Sending…");
            if(api.thread.isEmpty()){
                api.thread=api.post("/conversations",new JSONObject().put("conversationUserId",api.user).put("title","Diary "+day)).getString("id");
            }
            if(!api.user.matches("[A-Za-z0-9-]{1,95}")||!api.thread.matches("[A-Za-z0-9-]{1,95}"))throw new IllegalArgumentException();
            synchronized(live){stage(id,"Sending…");api.remember(day);}
            result.put("user",api.user).put("thread",api.thread);
            String path="/conversations/"+api.thread;
            JSONArray pics=j.getJSONArray("images"),files=new JSONArray();
            JSONObject ctx=j.getJSONObject("context");
            if(pics.length()>6)throw new IllegalArgumentException();
            step="photos";
            for(int i=0;i<pics.length();i++){
                stage(id,"Uploading photo "+(i+1)+" of "+pics.length()+"…");
                String name="portion-"+(i+1)+".jpg";
                JSONObject policy=api.post(path+"/message-files/upload-url",new JSONObject().put("fileName",name).put("contentType","image/jpeg"));
                String storage=policy.getString("storagePath");
                if(storage.isEmpty())throw new IllegalArgumentException();
                stage(id,"Uploading photo "+(i+1)+" of "+pics.length()+"…");
                api.upload(policy,name,pics.getJSONObject(i).getString("src"));
                files.put(new JSONObject().put("fileName",name).put("storagePath",storage));
            }
            if(pics.length()>0){
                JSONArray codes=ctx.getJSONObject("photoEvidence").getJSONArray("barcodes");
                for(int i=0;i<codes.length();i++){
                    stage(id,"Checking barcode…");
                    JSONObject hint=codes.getJSONObject(i);
                    try{hint.put("per100g",Raia.facts(hint.getString("barcode")));}catch(Exception ignored){}
                }
            }
            step="message";
            stage(id,pics.length()>0?"Reading photos…":"Waiting for a reply…");
            JSONObject data=new JSONObject().put("message",j.getString("message")).put("context",ctx.toString());
            if(files.length()>0)data.put("files",files);
            result.put("out",api.post(path+"/messages",data));
        }catch(Exception e){
            try{result.put("step",step).put("error",e instanceof Raia.Failure?((Raia.Failure)e).status:0);}catch(Exception ignored){}
        }finally{
            synchronized(live){
                if(live.remove(id)!=null){
                    try{write(id,".reply",result.toString());}catch(Exception ignored){}
                }
            }
        }
    }
}
