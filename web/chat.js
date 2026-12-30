'use strict';
// Photos stay out of the diary. Android keeps pending sends in its private outbox.
const MAX_SHOTS=6;
let sendAfterRead=false,shots=[],reading=0,pickGeneration=0,jobID=0,activeJob=null;
const turns=[];
const byID=id=>turns.find(j=>j.id===Number(id));
const isChatPhoto=()=>raiaEnabled()&&scanMode!=='ingredient';
function startTyping(){
 if(!chat&&$('scrim').hidden){chat=true;render()}
}
function resizeDraft(){
 suggestHistory();
 const a=$('ask');
 a.style.height='auto';a.style.height=Math.min(104,Math.max(48,a.scrollHeight))+'px';
 $('send').classList.toggle('ready',!!a.value.trim()||!!shots.length);
 $('send').setAttribute('aria-busy',String(!!reading));
 $('ask').placeholder=shots.length?'Add a note (optional)':day===today()?(chat?'Message Portion':'What did you eat?'):'Log for '+short(day)
}
function showDraft(){
 $('attachments').hidden=!shots.length&&!reading;
 $('film').innerHTML=shots.map((p,i)=>`<div class="thumb"><img src="${p.src}" alt="Photo ${i+1}">${ib('removeShot','close','Remove photo '+(i+1),i)}</div>`).join('')+
 (reading?'<small role="status">'+(sendAfterRead?'Sending when ready…':'Preparing photos…')+'</small>':shots.length<MAX_SHOTS?ib('camera','add','Add another photo'):'');
 $('portionFields').hidden=!shots.length;
 if(!shots.length&&!reading){$('qty').value='';$('unit').value='g';$('prep').value=''}
 resizeDraft()
}
function clearDraft(){
 ++pickGeneration;reading=0;sendAfterRead=false;shots=[];$('ask').value='';showDraft()
}
function onType(){
 startTyping();resizeDraft()
}
async function addShots(files){
 if(!files.length||reading)return;
 if(onBreak())return showBreak();
 const room=MAX_SHOTS-shots.length;
 if(!room)return toast('Up to six photos per message.');
 closeSheet();startTyping();
 const version=++pickGeneration;
 reading=1;showDraft();
 let failed=0;
 for(const file of files.slice(0,room)){
  try{
   const im=new Image(),url=URL.createObjectURL(file);
   try{im.src=url;await im.decode()}finally{URL.revokeObjectURL(url);if(android)PortionDB.cleanup()}
   if(version!==pickGeneration)return;
   const c=document.createElement('canvas'),ratio=Math.min(1,1600/Math.max(im.width,im.height));
   c.width=Math.max(1,Math.round(im.width*ratio));c.height=Math.max(1,Math.round(im.height*ratio));
   c.getContext('2d').drawImage(im,0,0,c.width,c.height);
   const src=c.toDataURL('image/jpeg',.86);
   if(!src.startsWith('data:image/jpeg;base64,'))throw Error();
   let code='';
   if(nativeQueue())try{code=readUPC(c)}catch{}
   shots.push({src,code});showDraft()
  }catch{failed++}
 }
 if(version!==pickGeneration)return;
 reading=0;const sendReady=sendAfterRead;sendAfterRead=false;showDraft();
 if(failed)toast('Could not read '+failed+' photo'+(failed===1?'':'s')+'. Try a JPEG or PNG.');
 else if(files.length>room)toast('Six photos attached. Send the others in your next message.');
 else if(sendReady)sendComposer();
 $('page').scrollTop=$('page').scrollHeight
}
function sendComposer(){
 if(!$('scrim').hidden)return;
 const text=val('ask');
 if(reading){sendAfterRead=true;return showDraft()}
 if(!text&&!shots.length){$('ask').focus();if(!activeJob)toast('Type a message or attach a photo.');return}
 dateRefresh();if(!$('scrim').hidden)return;
 startTyping();
 try{
  if(shots.length){
   if(!raiaEnabled())return toast('Select raia in Plan to send these photos.');
   if(onBreak())return showBreak();
   const qty=val('qty').replace(',','.'),unit=val('unit'),prep=val('prep');
   if(qty&&(!/^(?:\d+\.?\d*|\.\d+)$/.test(qty)||+qty<=0||+qty>50000)){
    $('qty').focus();return toast('Enter a positive amount or leave it blank.')
   }
   const portion=[qty&&qty+' '+unit,prep].filter(Boolean).join(' ');
   requestRaia(text,shots,{qty,unit,prep,portion});
  }else sendText(text)
 }catch{if(!$('ask').value)$('ask').value=text;toast('Message not sent. Your draft is still here.')}
 resizeDraft()
}
function installComposer(){
 Object.assign(actions,{
  removeShot:i=>{sendAfterRead=false;shots.splice(+i,1);showDraft()},
  cancelTurn:id=>{const j=byID(id);if(j){j.state='stopped';j.ctrl?.abort();forgetTurn(j);paintTurns()}},
  retryTurn:id=>{const j=byID(id);if(!j||!['error','stopped'].includes(j.state))return;
   if(!raiaEnabled())return aiSettings();
   try{queueTurn(j)}catch{return toast('Could not queue. Check storage or dismiss older messages.')}
   j.state='queued';j.error='';j.step='';paintTurns(true);pumpTurns()},
  editTurn:id=>{
   const j=byID(id);if(!j)return;
   if(reading||shots.length||val('ask'))return toast('Send or clear the current draft first.');
   $('ask').value=j.text;shots=j.images.slice();
   $('qty').value=j.qty||'';$('unit').value=j.unit||'g';$('prep').value=j.prep||'';
   dropTurn(j);showDraft();$('ask').focus()
  },
  dismissTurn:id=>dropTurn(byID(id)),
  reviewTurn:id=>{const j=byID(id);if(j?.proposal)showProposal(j.proposal,j.display,j)},
  confirmRaia:id=>saveTurn(byID(id))
 });
 $('composer').onsubmit=e=>{e.preventDefault();sendComposer()};
 const a=$('ask');
 a.addEventListener('input',onType);
 a.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
   e.preventDefault();if(!e.repeat)sendComposer()
  }
 });
 a.addEventListener('paste',e=>{
  const pics=Array.from(e.clipboardData?.files||[]).filter(x=>x.type.startsWith('image/'));
  if(!pics.length||!raiaEnabled())return;
  e.preventDefault();addShots(pics)
 });
 // Keep the IME from moving Send away from a touch before click lands.
 $('repeats').addEventListener('pointerdown',e=>{if(e.button===0)e.preventDefault()});
 $('send').addEventListener('pointerdown',e=>{
  if(e.isPrimary!==false&&e.button===0&&$('composer').contains(document.activeElement))e.preventDefault()
 });
 $('qty').addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(!e.repeat)sendComposer()}
 });
 for(const id of ['file','snap'])$(id).onchange=e=>{
  const list=Array.from(e.target.files||[]);
  if(isChatPhoto())addShots(list);else prepare(list[0])
 };
 showDraft()
}
function dropTurn(j){
 if(!j)return;
 j.ctrl?.abort();forgetTurn(j);const i=turns.indexOf(j);if(i>=0)turns.splice(i,1);
 paintTurns()
}
function interruptTurns(){
 for(const j of turns){
  if(['sending','queued'].includes(j.state)){j.state='stopped';j.ctrl?.abort();forgetTurn(j)}
 }
}
function discardTurns(){
 for(const j of turns.splice(0)){j.ctrl?.abort();forgetTurn(j)}
 clearDraft()
}
function saveTurn(j){
 if(!j||j.state!=='review'||j.day!==day)return;
 let r=j.proposal;
 if(j.meal){
  const out=portionResult(j);
  if(out.error)return toast(out.error);
  const food=r.foods.length===1&&!out.save&&j.meal.autoYield?E.scale(r.foods[0],out.entry.g):out.entry;
  if(!out.save&&food===out.entry)food.source='Meal portion';
  if(!j.local&&r.reply&&!/^(logged|saved|added|review\.?$)/i.test(r.reply)){food.evidence=r.reply;out.recipe.evidence=r.reply;r.reference=r.reply}
  r={...r,saveMeal:undefined,template:out.save?out.recipe:undefined,foods:out.log?[food]:[]}
 }
 const pos=turns.indexOf(j);turns.splice(pos,1);
 if(!applyLog(r,j.display,j.local?'Portion':'raia',j.ticket))turns.splice(pos,0,j);
 else forgetTurn(j);
 paintTurns()
}
function newTurnText(j){
 const count=j.images.length;
 return [count?(count===1?'1 photo':count+' photos'):'',j.portion,j.text].filter(Boolean).join(' · ')
}
function requestRaia(text,images=[],details={}){
 const pics=Array.isArray(images)?images:images?[{src:images}]:[];
 const j={id:++jobID,day,mode:demo,text,images:pics.slice(),...details,state:'queued',context:raiaContext()};
 j.display=newTurnText(j);
 if(!j.display)return;
 const prior=visibleTurns().findLast(x=>x.meal&&x.state==='review');
 if(prior)j.prior=prior.id;
 if(prior&&/^(?:actually|no[, ]|yes[, ]|correction|instead|i meant|change |edit |make that|it was|that was|one pack|the whole pack|i used|same meal|estimate it|also add |add (?:it|that) to)/i.test(text))j.replaces=prior.id;
 try{queueTurn(j)}catch{
  j.state='error';j.error='Could not queue. Check device storage or dismiss older messages. Your draft is here.'
 }
 turns.push(j);clearDraft();$('pop').hidden=true;
 chat=true;render();pumpTurns()
}
function statusText(j){
 if(j.state==='queued')return 'Queued';
 if(j.state==='stopped')return 'Stopped. Nothing logged.';
 if(j.state==='error')return j.error;
 return j.status||'Sending…'
}
function turnHTML(j){
 const id=j.id,images=j.images.map((p,i)=>`<img src="${p.src}" alt="Attached photo ${i+1}">`).join('');
 const caption=[j.portion,j.text].filter(Boolean).join(' · ');
 const bubble=`<div class="chatline mine">${images?'<div class="sentShots">'+images+'</div>':''}${caption?'<span>'+esc(caption)+'</span>':''}</div>`;
 if(j.state==='review'){
  if(j.meal&&!j.proposal.goal)return bubble+mealFields(j);
  const r=j.proposal,t=E.sum(r.foods);
  const desc=[...r.foods.map(x=>dec(x.g)+' g '+x.name+(x.state?' · '+x.state:'')),...r.sessions.map(x=>x.kind+' · '+x.status+' · '+short(x.date)+' '+detail(x)),r.weightLb&&dec(r.weightLb)+' lb',r.saveMeal&&'Save as '+r.saveMeal].filter(Boolean);
  return bubble+`<div class="entryReview"><div class="between"><strong>${r.foods.length?num(t.k)+' kcal':'Review entry'}</strong><small>${short(r.date)} ${T.display(r.time)}</small></div>${desc.map(line=>'<p>'+esc(line)+'</p>').join('')}${r.foods.length?'<small>'+esc(macros(t))+'</small>':''}${j.warning?'<p class="negative">'+esc(j.warning)+'</p>':''}<div class="turnActions">${desc.length&&!r.goal&&!j.warning?btn('confirmRaia',r.foods.length?'Log food':'Save entry','primary',id):''}${btn('reviewTurn',r.goal||j.warning?'Review details':'Edit','soft',id)}${btn('dismissTurn','Discard','subtle',id)}</div></div>`
 }
 if(j.state==='error'||j.state==='stopped')return bubble+`<div class="failedTurn"><p>${esc(statusText(j))}</p><div class="turnActions">${btn('retryTurn','Retry','flat',id)}${btn('editTurn','Edit','subtle',id)}${btn('dismissTurn','Dismiss','subtle',id)}${j.settings?btn('ai','Settings'):''}</div></div>`;
 return bubble+`<div class="sending" data-sending="${id}"><span class="pulse"></span><span class="stage">${esc(statusText(j))}</span><small class="elapsed" aria-hidden="true"></small>${btn('cancelTurn','Stop','subtle',id)}</div>`
}
function visibleTurns(){return turns.filter(j=>j.day===day&&j.mode===demo)}
function paintTurns(force=false){
 const page=$('page'),box=$('turns'),items=visibleTurns();
 if(!chat||!box){$('phone').classList.toggle('pending',!!items.length);return}
 const pinned=page.scrollHeight-page.clientHeight-page.scrollTop<80;
 // Keep active fields stable while replies to other messages arrive.
 const focusEl=document.activeElement,focused=document.activeElement?.closest?.('[data-turn]');
 const saved=!force&&focused&&box.contains(focused)&&focusEl.matches('input, select')?focused:null;
 box.innerHTML=items.map(turnHTML).join('');
 if(saved){
  const next=box.querySelector('[data-turn="'+saved.dataset.turn+'"]');
  if(next&&saved.contains(focusEl)){next.replaceWith(saved);focusEl.focus({preventScroll:true})}
 }
 if(pinned||force)page.scrollTop=page.scrollHeight;
 const last=items.at(-1);
 $('sendStatus').textContent=last?(last.state==='review'?'Ready to review':statusText(last)):''
}
function advanceTurn(j,status){
 if(j.ctrl.signal.aborted)throw Error('Stopped');
 j.status=status;
 const row=$('turns')?.querySelector('[data-sending="'+j.id+'"]');
 if(row){row.querySelector('.stage').textContent=status;$('sendStatus').textContent=status}
 else paintTurns()
}
async function pumpTurns(){
 if(activeJob)return;
 const j=turns.find(x=>x.state==='queued');
 if(!j)return;
 activeJob=j;j.ctrl=new AbortController();j.state='sending';j.settings=false;j.long=false;
 const start=Date.now();
 const timer=setInterval(()=>{
  if(activeJob!==j||j.ctrl.signal.aborted)return;
  const sec=Math.floor((Date.now()-start)/1000);
  const el=$('turns')?.querySelector('[data-sending="'+j.id+'"] .elapsed');
  if(el&&sec>=2)el.textContent=sec+'s';
  if(sec>=12&&!j.long&&j.step==='message'){j.long=true;advanceTurn(j,'Waiting for a reply…')}
 },1000);
 try{
  const result=await (j.ticket?waitNative(j):sendRaiaTurn(j));
  if(j.ctrl.signal.aborted||!turns.includes(j))return;
  if(result.meal?.revision&&j.prior)j.replaces=j.prior;
  if(j.replaces&&result.foods.length){
   const old=byID(j.replaces);
   if(old?.meal){
    if(!result.meal)result.meal={name:old.meal.name,mode:old.meal.mode,servings:old.meal.count,eatenServings:old.meal.unit==='servings'?old.meal.amount:undefined};
    j.display=old.display+'\n'+j.display;dropTurn(old)
   }
  }
  if(!result.foods.length&&!result.sessions.length&&!result.weightLb&&!result.saveMeal&&!result.goal){
   if(!result.reply)throw Error('Empty response');
   const prev=JSON.stringify(s);
   record(j.display,result.reply,'raia',j.day);acknowledge(j.ticket);
   if(!persist()){s=JSON.parse(prev);throw Error('Storage')}
   dropTurn(j);
   if(chat&&day===j.day)render()
  }else{
   j.state='review';j.proposal=result;
   if(result.foods.length)j.meal=mealDraft(j);
   const food=result.foods[0];
   if(j.qty&&food&&result.foods.length===1&&j.meal.count===1){
    const g=j.unit==='g'?+j.qty:j.unit==='oz'?+j.qty*28.349523125:null;
    if(g&&Math.abs(food.g-g)>.5)j.warning='You entered '+j.portion+'. Check the estimated weight before saving.'
   }
   if(j.images.length&&!j.qty&&result.foods.length&&!E.amount(j.text)?.g)j.warning='Estimated serving. Tap the food to adjust it.';
   paintTurns()
  }
 }catch(e){
  if(!j.ctrl.signal.aborted){
   j.state='error';const code=String(e.message).match(/(?:Request |HTTP )(\d+)/)?.[1];
   j.settings=j.step!=='photos'&&['401','403'].includes(code);
   j.error=(e.message==='Interrupted'?'Android interrupted this send. Retry when ready.':
    e.message==='Storage'?'Free some storage and reopen Portion.':
    j.settings?'Check your raia key in Assistant.':code==='429'?'raia is busy. Try again shortly.':
    j.step==='photos'?'Photo upload failed. Your pictures are still here.':
    /timeout|timed out/i.test(e.name+' '+e.message)?'No reply yet. Check your connection.':
    j.step==='reply'?'I couldn’t verify the reply. Try a clearer portion or photo.':
    code==='502'&&desktopRaia()?'The Windows launcher could not reach raia. Check its connection.':
    'Couldn’t reach raia. Check your connection.')+' No diary changes.';
   paintTurns()
  }
 }finally{
  clearInterval(timer);activeJob=null;pumpTurns()
 }
}
