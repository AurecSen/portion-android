const test=require('node:test'),assert=require('node:assert/strict'),{Readable}=require('node:stream');
const {localPreview,origin,host}=require('../desktop/preview.cjs');
const runner=async(req,send)=>{
 const server=localPreview(send);
 const request=Object.assign(Readable.from([Buffer.from('{}')]),{url:'/raia/users',method:'POST',headers:{host,origin,'agent-secret-key':'fictional-only','content-type':'application/json'}},req);
 return new Promise(resolve=>server.emit('request',request,{setHeader(){},writeHead(s){this.status=s},end(body){resolve({status:this.status,body})}}))
};
test('Desktop keeps credentials in transit and sends only to raia, with no cookies or redirects',async()=>{
 const out=await runner({},async(url,options)=>{
  assert.equal(url,'https://api.raia2.com/external/users');assert.equal(options.redirect,'error');
  assert.equal(options.headers['Agent-Secret-Key'],'fictional-only');
  return {ok:true,json:async()=>({id:'example',private:'omit this'})}
 });
 assert.equal(out.status,200);assert.deepEqual(JSON.parse(out.body),{id:'example'})
});
test('Desktop refuses unrelated sites and non-diary endpoints',async()=>{
 for(let params of [{headers:{host,origin:'https://other.example'}},{url:'/raia/conversations/start'},{url:'/raia/agents'},{url:'/raia/../users'},{url:'/raia/users?trace=1'},{method:'DELETE'}]){
  const res=await runner(params,()=>{throw Error()});assert.equal(res.status,403)
 }
});
test('Desktop passes only the assistant response and redacts transport failures',async()=>{
 const response=await runner({url:'/raia/conversations/my-id/messages'},async()=>({ok:true,json:async()=>({message:'Hello',internal:'omit'})}));
 assert.deepEqual(JSON.parse(response.body),{message:'Hello'});
 const out=await runner({},async()=>{throw Error('sensitive data')});assert.equal(out.status,502);assert.ok(!out.body.includes('sensitive'))
});

test('The Windows connector preserves signed image uploads and never returns unrelated metadata',async()=>{
 const out=await runner({url:'/raia/conversations/abc/message-files/upload-url'},async()=>({ok:true,json:async()=>({storagePath:'photo',signedUrl:'https://upload.test/put',unrelated:'hidden'})}));
 assert.deepEqual(JSON.parse(out.body),{signedUrl:'https://upload.test/put',storagePath:'photo'})
});
