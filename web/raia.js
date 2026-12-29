'use strict';
// Owner-supplied credentials never go into a diary, a URL or a distributed build.
let raiaSession='',pendingRaia=null,raiaSerial=0;
const nativeRaia=()=>!!(window.PortionDB?.keyStatus);
const desktopRaia=()=>location.origin==='http://127.0.0.1:49427'&&!!document.querySelector('meta[name="portion-pc"]');
const raiaEnabled=()=>nativeRaia()?PortionDB.keyStatus()==='yes':!!raiaSession;
function disconnectRaia(){
 if(nativeRaia())PortionDB.setKey('');
 raiaSession='';pendingRaia=null;apiKey=''
}
function raiaForm(){
 if(!nativeRaia()&&!desktopRaia()&&location.protocol==='file:')return '<p class="hint">For a live connection, open the Windows download and run Start-Portion.cmd. A standalone HTML page cannot reach raia directly.</p>';
 return `<p class="hint">Use a key from Portion Diary → Skills → API. ${nativeRaia()?'Encrypted on this device with Android Keystore.':'Held in memory until reload. Only use your own private preview.'}</p>
 <br>${field('Agent secret key','raKey','','password','autocomplete="off" spellcheck="false" placeholder="'+(raiaEnabled()?'Keep current key':'Paste key here')+'"')}
 <small>raia receives your requests, selected diary, target and weight context, recent chat and chosen images. Your workspace may store them and charge credits. Simple commands can run locally. Switch to Quick log to remove access.</small>`
}
function configureRaia(){
 if(!$('raKey'))return toast('Start the desktop connector to use live chat.');
 const key=val('raKey');
 if(!key&&!raiaEnabled())return toast('Enter the Portion agent key.');
 if(key&&(key.length<12||key.length>1500||!/^[\x21-\x7e]+$/.test(key)))return toast('Check the key.');
 if(key){
  if(nativeRaia()){if(PortionDB.setKey(key)!=='ok')return toast('Device key storage unavailable.')}
  else raiaSession=key;
  delete s.raiaUser;delete s.raiaThread;undo=null
 }
 apiKey='';s.localAI=false;persist();closeSheet();render();toast('raia selected. Send a message to test.')
}
function nativeReply(id,status,body){
 const task=pendingRaia;if(!task||id!==task.id)return;
 if(status!==200){task.reject(Error('Request '+status));return}
 try{task.resolve(JSON.parse(body))}catch{task.reject(Error('Invalid reply'))}
}
function raiaPost(path,data){
 if(!/^\/(users|conversations(\/[a-zA-Z0-9-]+\/(messages|message-files\/upload-url))?)$/.test(path))throw Error('Invalid API path');
 if(nativeRaia()){
  return new Promise((resolve,reject)=>{
   const id=++raiaSerial;
   const timer=setTimeout(()=>reject(Error('Timeout')),75000);
   pendingRaia={id,resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}};
   if(PortionDB.send(JSON.stringify({id,path,data}))!=='ok')pendingRaia.reject(Error('Connection failed'))
  })
 }
 return jsonFetch((desktopRaia()?'/raia':'https://api.raia2.com/external')+path,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','Agent-Secret-Key':raiaSession},body:JSON.stringify(data)},75000)
}
function raiaContext(){
 const target=currentPlan(day),p=T.profileAt(s,day),tr=T.trend(s,today());
 return {now:today()+'T'+T.clock(),zone:T.zone(),offsetMinutes:-new Date().getTimezoneOffset(),today:today(),selectedDate:day,
  plan:{mode:target.mode,calories:target.target,protein:target.protein,carbs:target.carbs,fat:target.fat,goalLb:p.goal,goalDate:p.end,targets:p.mode==='variable'?p.targets:undefined},
  dailyTotals:E.sum(foods()),foodLog:foods().slice(-30).map(({name,g,k,p,c,f,time,state})=>({name,g,k,p,c,f,time,state})),
  workouts:sessions(),plannedTomorrow:sessions(E.shift(today(),1)).filter(x=>x.status==='planned'),
  weightLb:target.weight,weeklyAverages:tr.weeks,averageLossLb:tr.loss,savedMeals:s.meals.slice(0,30).map(x=>({name:x.name,portionG:x.portion,...E.recipe(x.name,x.items,x.yieldG,x.portion)})).map(({name,portionG,k,p,c,f})=>({name,portionG,k,p,c,f})),
  recent:(s.chats[day]||[]).slice(-2).map(({user,reply})=>({user,reply}))}
}
const raiaId=x=>{if(typeof x!=='string'||!/^[a-zA-Z0-9-]{1,95}$/.test(x))throw Error('No valid ID');return x};
async function raiaPhoto(path,img){
 const name='portion.jpg',post=await raiaPost(path+'/message-files/upload-url',{fileName:name,contentType:'image/jpeg'});
 const {upload,storagePath}=post,form=new FormData(),url=new URL(upload.url);
 if(url.protocol!=='https:'||upload.method!=='POST'||!storagePath)throw Error('File policy');
 for(const [key,val] of Object.entries(upload.fields))form.append(key,val);
 const bytes=Uint8Array.from(atob(img.split(',')[1]),c=>c.charCodeAt(0));
 form.append('file',new Blob([bytes],{type:'image/jpeg'}),name);
 const out=await fetch(url.href,{method:'POST',body:form,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(50000)});
 if(!out.ok)throw Error('Image upload');
 return [{fileName:name,storagePath}]
}
function validateReply(body,d){
 if(!body||typeof body!=='object'||Array.isArray(body))throw Error('Invalid response');
 const r={reply:typeof body.reply==='string'?body.reply.slice(0,1100):'',date:body.date||d,time:body.time||'',foods:[],sessions:[]};
 if(!T.validDate(r.date)||r.time&&!T.validTime(r.time))throw Error('Event date');
 if(!Array.isArray(body.foods||[])||!Array.isArray(body.sessions||[]))throw Error('Invalid list');
 for(const x of body.foods||[]){
  const {name,g,k,p,c,f}=x,item={name,g,k,p,c,f,source:'raia estimate',state:['cooked','raw','dry'].includes(x.state)?x.state:''};
  if(!E.valid(item)||k>10*g||Math.max(p,c,f)>g*1.1)throw Error('Food amount');r.foods.push(item)
 }
 for(const x of body.sessions||[]){
  const value={kind:x.kind,date:x.date||r.date,status:x.status,time:x.time||'',minutes:x.minutes??undefined,intensity:x.intensity||''};
  if(!T.validSession(value))throw Error('Workout');r.sessions.push(value)
 }
 if(body.weightLb!=null){if(!Number.isFinite(body.weightLb)||body.weightLb<50||body.weightLb>1400)throw Error('Weight');r.weightLb=body.weightLb}
 if(r.sessions.length>6||r.foods.length>20)throw Error('Too many items');
 if(typeof body.saveMeal==='string'&&body.saveMeal.trim()&&r.foods.length)r.saveMeal=body.saveMeal.trim().slice(0,60);
 if(body.goal&&T.validDate(body.goal.date)&&Number.isFinite(body.goal.weightLb))r.goal=body.goal;
 if(r.date>today()&&!r.foods.length&&!r.weightLb){r.date=d;r.time=''}
 if(!r.foods.length&&!r.weightLb)r.time='';
 return r
}
function showProposal(r,text){
 const change=r.foods.length||r.sessions.length||r.weightLb||r.saveMeal;
 if(!change&&!r.goal){
  if(!r.reply)throw Error('Empty response');closeSheet();record(text,r.reply,'raia');persist();chat=true;render();return
 }
 const goal=r.goal?btn('reviewGoal','Review goal · '+dec(r.goal.weightLb)+' lb by '+short(r.goal.date),'soft'):'';
 actions.reviewGoal=()=>{setup();$('goal').closest('details').open=true;$('goal').value=r.goal.weightLb;$('end').value=r.goal.date;calc()};
 actions.confirmRaia=()=>applyLog(r,text,'raia');
 actions.correctRaia=i=>{editFood(r.foods[i],'review',+i);edit.proposal={r,text}};
 sheet('Review raia entry',`<small>${short(r.date,{year:'numeric',month:'short',day:'numeric'})} ${T.display(r.time)} · ${esc(T.zone())}</small>
 <p class="hint">Nothing saved yet. Check the dates, portions and training status.</p>
 ${r.sessions.map(x=>`<p><b>${x.kind} · ${x.status}</b><br><small>${short(x.date)} ${esc(detail(x))}</small></p>`).join('')}
 ${r.weightLb?`<b>Weight · ${dec(r.weightLb)} lb</b>`:''}
 ${r.foods.length?`<div>${r.foods.map((x,i)=>foodRow(x,i,'correctRaia')).join('')}</div><small>${num(E.sum(r.foods).k)} kcal · ${macros(E.sum(r.foods))}</small>`:''}
 ${r.saveMeal?'<b>Save meal · '+esc(r.saveMeal)+'</b>':''}${change?btn('confirmRaia','Save diary entries','primary'):''}${goal}${btn('close','Cancel')}`)
}
async function requestRaia(text,img){
 const ticket=++scanTicket,d=day,source=s,context=raiaContext();
 const current=()=>ticket===scanTicket&&s===source&&d===day;
 let stage='Device registration';
 const user=text||'Read the attached photo. Ask for any missing portion information.';
 sheet('Portion · raia','<p class="hint">Checking your entry with raia.</p>'+btn('close','Cancel','soft'));
 try{
  if(!s.raiaUser){
   const id=crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16))).join('');
   const u=await raiaPost('/users',{fkId:id,firstName:'Portion',lastName:'Diary'});
   if(!current())return;s.raiaUser=raiaId(u.id);persist()
  }
  stage='Daily conversation';
  if(s.raiaThread?.date!==d){
   const c=await raiaPost('/conversations',{conversationUserId:s.raiaUser,title:'Diary '+d});
   if(!current())return;s.raiaThread={date:d,id:raiaId(c.id)};persist()
  }
  const path='/conversations/'+raiaId(s.raiaThread.id);
  stage='Photo upload';
  const files=img?await raiaPhoto(path,img):undefined;
  if(!current())return;
  stage='Agent request';
  const out=await raiaPost(path+'/messages',{message:user,context:JSON.stringify(context),files});
  if(!current())return;
  stage='Diary reply';
  const raw=out.message||out.rawMessage;
  const r=validateReply(typeof raw==='string'?JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1)):raw,d);
  showProposal(r,user)
 }catch(e){
  if(!current())return;
  const status=String(e.message).match(/(?:Request |HTTP )(\d+)/)?.[1];
  const reason=status?'HTTP '+status:e.name==='AbortError'?'Timed out':e.name==='SyntaxError'?'Invalid JSON':/fetch|network/i.test(e.message)?'Network or browser restriction':/^(No valid ID|Food amount|Event date|Workout|Invalid API path|Weight|Invalid list|Empty response|Invalid response|File policy|Image upload)$/.test(e.message)?e.message:'Unexpected response';
  sheet('raia unavailable',`<p class="hint">${esc(stage+' · '+reason)}. No diary changes. ${desktopRaia()&&status==='502'?'The PC service could not reach raia. Run Start-Portion.cmd with internet access.':'Check the connection, agent key and response format.'}</p>${btn('importRaia','Review a copied raia reply','soft')}${btn('ai','Assistant settings','soft')}${btn('preset','Edit message','flat',user)}`)
 }
}
function importReply(){
 sheet('Review a raia reply','<label>Agent response<textarea id="raReply" autocomplete="off" rows="5" maxlength="16000" placeholder="Paste the JSON response only"></textarea></label><small>Use the reply from your own Portion agent. Never paste your API key here.</small>'+btn('readReply','Review entries','primary'));
 actions.readReply=()=>{
  try{
   const r=validateReply(JSON.parse(val('raReply')),day);
   if(!r.foods.length&&!r.sessions.length&&!r.weightLb&&!r.goal)return toast('No diary entries found.');
   showProposal(r,'Imported raia reply')
  }catch{return toast('Check the response format, dates and amounts.')}
 }
}
