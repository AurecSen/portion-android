'use strict';
// Local, single-user preview. Only the signed-in owner's chosen raia key is used.
// No forwarding to arbitrary hosts, no disk logging, and no credential persistence.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const port=49427,host='127.0.0.1:'+port,origin='http://'+host;
const target=process.env.PORTION_PREVIEW_FILE||path.join(__dirname,'..','build','Portion-PC.html');
const root='https://api.raia2.com/external';
const allowed=/^\/(users|conversations(\/[a-zA-Z0-9-]{1,95}\/(messages|message-files\/upload-url))?)$/;
function localPreview(send=fetch){
 return http.createServer(async (req,res)=>{
  const reply=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))};
  res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.headers.host!==host)return reply(403,{});
  try{
   if(req.method==='GET'&&['/','/Portion-PC.html'].includes(req.url)){
    const html=fs.readFileSync(target,'utf8').replace('<head>','<head><meta name="portion-pc" content="local">');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);return
   }
   if(req.method!=='POST'||req.headers.origin!==origin||!req.url.startsWith('/raia/')||!allowed.test(req.url.slice(5))||req.headers['content-type']!=='application/json')return reply(403,{});
   const credential=req.headers['agent-secret-key'];
   if(!credential||!/^[\x21-\x7e]{12,1500}$/.test(credential))return reply(401,{});
   const parts=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>250000)return reply(413,{});parts.push(chunk)}
   const body=Buffer.concat(parts).toString('utf8');JSON.parse(body);
   const upstream=await send(root+req.url.slice(5),{method:'POST',redirect:'error',signal:AbortSignal.timeout(70000),headers:{'Content-Type':'application/json','Agent-Secret-Key':credential},body});
   if(!upstream.ok)return reply(upstream.status,{});
   const data=await upstream.json();
   reply(200,req.url.endsWith('/messages')?{message:data.message,rawMessage:data.rawMessage}:req.url.endsWith('upload-url')?{storagePath:data.storagePath,upload:data.upload,signedUrl:data.signedUrl}:{id:data.id})
  }catch(e){reply(502,{error:'raia connection unavailable'})}
 })
}
if(require.main===module){
 const app=localPreview();
 app.on('error',()=>{console.error('Portion could not open port '+port+'. Check whether the preview is already running.');process.exitCode=1});
 app.listen(port,'127.0.0.1',()=>{
  console.log('Open '+origin+'/ in your browser. Keep this window open during the session.');
  if(process.platform==='win32'&&process.argv.includes('--open'))require('node:child_process').execFile('explorer.exe',[origin+'/'],()=>{})
 })
}
module.exports={localPreview,origin,host}
