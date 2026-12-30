'use strict';
// Android owns the send from the moment the user taps Send, even when a
// prior reply is being processed. Desktop continues to use the browser.
const nativeQueue=()=>!!window.PortionDB?.submit;
function queueTurn(j){
 if(!nativeQueue())return;
 const {id,day:d,mode,text,images,display,qty,unit,prep,portion,prior,replaces,context}=j;
 if(images.length){
  const barcodes=images.flatMap((p,i)=>/^\d{8,14}$/.test(p.code)?[{photo:i+1,barcode:p.code}]:[]);
  context.photoEvidence={count:images.length,amount:qty?Number(qty):null,unit:qty?unit:null,preparation:prep||null,barcodes};
 }
 const deviceId=j.deviceId??=(crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16))).join(''));
 const payload={id,day:d,mode,text,images,display,qty,unit,prep,portion,prior,replaces,context,deviceId,
  user:s.raiaUser,thread:s.raiaThread?.date===d?s.raiaThread.id:undefined,message:composeRaiaMessage(j)};
 const ticket=PortionDB.submit(JSON.stringify(payload));
 if(!ticket)throw Error('Could not queue');
 forgetTurn(j);j.ticket=ticket
}
function forgetTurn(j){
 if(!j.ticket)return;
 try{PortionDB.forget(j.ticket)}catch{}
 delete j.ticket
}
// Write this receipt in the same diary transaction as the user's confirmation.
function acknowledge(ticket){
 if(ticket)s.delivered=[...(s.delivered||[]).slice(-47),ticket]
}
function restoreNativeTurns(){
 if(!nativeQueue())return;
 let ids;
 try{ids=JSON.parse(PortionDB.pending())}catch{return}
 for(const ticket of ids||[]){
  try{
   if(s.delivered?.includes(ticket)){PortionDB.forget(ticket);continue}
   const j=JSON.parse(PortionDB.readTurn(ticket));
   if(!j||!T.validDate(j.day)||j.mode!==demo||!Array.isArray(j.images)||!Number.isInteger(j.id))continue;
   jobID=Math.max(jobID,j.id);
   turns.push({...j,ticket,state:'queued'})
  }catch{toast('A pending message could not be opened.')}
 }
 if(turns.length){day=turns[0].day;chat=true}
}
async function waitNative(j){
 const ticket=j.ticket,signal=j.ctrl.signal;
 let last='';
 while(!signal.aborted){
  // A hidden WebView may suppress prompts. Never interpret that as a send failure.
  if(!document.hidden){
   const status=PortionDB.status(ticket);
   if(status==='interrupted')throw Error('Interrupted');
   if(status==='ready'){
    const r=JSON.parse(PortionDB.result(ticket));
    if(r?.user&&r.thread){
     s.raiaUser=raiaId(r.user);s.raiaThread={date:j.day,id:raiaId(r.thread)}
    }
    if(r?.error!=null){j.step=r.step;throw Error('HTTP '+r.error)}
    j.step='reply';return parseRaiaResult(r.out,j.day)
   }
   if(status&&last!==status){
    last=status;
    j.step=/Reading|Waiting/.test(status)?'message':/Uploading/.test(status)?'photos':'setup';
    advanceTurn(j,status)
   }
  }
  await new Promise(resolve=>setTimeout(resolve,500))
 }
 throw Error('Stopped')
}
