'use strict';
let foodMoment=null,reviewMeta=null;
function putWeight(w,d,at=''){
 s.weights[d]=dec(w);s.weightTimes[d]={...T.stamp(),at:at||(d===today()?T.clock():'')};
 if(d===today()&&s.resume<=today())delete s.resume
}
function putFood(items,d,at='',period=''){
 const time=at||(d===today()&&!period?T.clock():'');
 (s.foods[d]??=[]).push(...items.map(x=>({...x,...T.stamp(),at:time,time:T.display(time)||period})));
 if(!s.last||s.last<d)s.last=d;if(d===today())delete s.skip
}
function putSession(x){
 const xs=s.sessions[x.date]??=[];
 const match=xs.findIndex(a=>a.kind===x.kind&&(!x.time||a.time===x.time||!a.time)&&a.status===x.status);
 const timed=xs.findIndex(a=>a.kind===x.kind&&a.status==='planned'&&a.time===x.time);
 const planned=timed>=0?timed:xs.findIndex(a=>a.kind===x.kind&&a.status==='planned');
 const i=x.status==='done'&&planned>=0?planned:match;
 const old=xs[i]||{};
 const next={...old,...x,minutes:x.minutes??old.minutes,intensity:x.intensity||old.intensity||'',time:x.time||old.time||'',...T.stamp()};
 if(next.status==='done'&&!T.validSession(next)){next.time=x.time||''}
 if(i>=0)xs[i]=next;else xs.push(next);
 T.sync(s,x.date,s.work[x.date]?.includes('Rest'))
}
function projection(d=day){
 const xs=sessions(d),p=currentPlan(d);
 if(d<s.planningFrom||!xs.some(x=>x.status==='planned')||!p.target)return '';
 const without=T.budget(s,d,{sessions:xs.filter(x=>x.status==='done')});
 return without.target!==p.target?'\n'+num(p.target)+' kcal target including planned training.':''
}
function applyLog(r,text,source='',ticket){
 const d=r.date||day,xs=r.sessions||[],foodsToAdd=r.foods||[];
 if(!T.validDate(d)||d>today()||r.time&&!T.validTime(r.time)||d===today()&&r.time>T.clock()||xs.some(x=>!T.validSession(x)))return toast('Check your local date and time. Only plans can be in the future.');
 if(r.weightLb!=null&&(!Number.isFinite(r.weightLb)||r.weightLb<50||r.weightLb>1400))return toast('Check the weight in pounds.');
 if(foodsToAdd.some(x=>!E.valid(x)))return toast('Check the amounts.');
 if(s.resume>today()&&d===today()&&foodsToAdd.length)return showBreak();
 if(r.saveMeal&&(!foodsToAdd.length||s.meals.some(x=>x.name.toLowerCase()===r.saveMeal.toLowerCase())))return toast('Use a new meal name with at least one ingredient.');
 day=d;chat=true;choice=null;
 const notes=[...xs.map(x=>x.kind+' '+x.status+' · '+short(x.date)+(detail(x)?' · '+detail(x):''))];
 if(foodsToAdd.length)notes.push('Logged '+foodsToAdd.map(x=>dec(x.g)+' g '+x.name).join(', ')+'.');
 if(r.weightLb)notes.push('Weight saved at '+dec(r.weightLb)+' lb.');
 if(r.saveMeal||r.template)notes.push('Saved '+(r.template?.name||r.saveMeal)+' to Meals.');
 if(r.template&&!foodsToAdd.length)notes.push('No food added to the diary.');
 if(!notes.length)return respond(text,r.reply||'No changes.');
 return commit(()=>{
  acknowledge(ticket);
  xs.forEach(putSession);
  if(r.weightLb)putWeight(r.weightLb,d,r.time);
  if(foodsToAdd.length)putFood(foodsToAdd,d,r.time,r.period);
  if(r.template)s.meals.unshift(r.template);
  else if(r.saveMeal){
   const g=foodsToAdd.reduce((a,x)=>a+x.g,0);
   s.meals.unshift({name:r.saveMeal,items:foodsToAdd,yieldG:g,portion:g})
  }
  if(r.reference)notes.push(r.reference);
  record(text,notes.join('\n')+(r.template&&!foodsToAdd.length?'':'\n'+balance()+projection()),source)
 },r.template?(foodsToAdd.length?'Meal saved and portion logged':'Saved to Meals'):'Saved · '+short(d))
}
function parseWorkoutMessage(text){
 const t=text.toLowerCase().replace(/[’]/g,"'");
 const z=T.when(text,day),saysNo=/\b(skip(?:ped|ping)?|didn't|did not|no|cancel(?:led|ed)?|delete|remove|won't|not going|not lifting|not doing|rest(?:ed)?(?: day)?)\b/.test(t);
 const quick=/^(?:i (?:did it|finished(?: it)?|skipped it|didn't go)|done|skip(?: it)?|cancel (?:it|my workout)|workout (?:done|complete))[.!]?$/.test(t.trim());
 if(quick){
  const plans=sessions().filter(x=>x.status==='planned');
  if(plans.length===1){resolveSession(day,sessions().indexOf(plans[0]),!saysNo,text);return true}
  if(plans.length>1){respond(text,'Which workout? You can say “I lifted” or “Skip BJJ”.');return true}
  return false
 }
 if(!/\b(?:bjj+j*|jiu[\s-]?jitsu|grappling|rolling|rolled|lift(?:ing|ed)?|weight[\s-]?lifting|weights|strength training|rest day|rested|no training|no workout)\b/.test(t)&&!/^rest[.!]?$/.test(t)){
  if(!z.error&&/^(?:(?:i(?:'m| am| will|'ll)? )?(?:(?:plan(?:ning)?|going) to |gonna )?)?(?:(?:do )?(?:a )?work ?out|work(?:ing)? out|(?:go(?:ing)? to (?:the )?)?gym|training)(?: later| tonight| today| tomorrow| at \d{1,2}(?::\d\d)? ?[ap]m)*[.!]?$/.test(t.trim())){
   chat=true;render();
   sheet('Which workout?',T.kinds.map(k=>btn('pickTraining',k,'soft',k)).join(''));
   actions.pickTraining=k=>{
    closeSheet();
    const x=T.workout(k+' '+text,day);
    if(!x||x.error)return toast('Check the workout time.');
    x.status='planned';applyLog({date:day,sessions:[x]},text)
   };
   return true
  }
  return false
 }
 if(/^(?:(?:what|can|how|should|if|is|would|could|when|why)\b|(?:do|did|will|am) i\b)/.test(t.trim())||(/\?/.test(t)&&!/[.!]\s+/.test(t))){
  if(assistant()==='raia')requestAI(text);
  else {
   const d=!z.error&&z.date<=today()?z.date:day;
   if(day!==d)day=d;
   const proposed=T.workout(text,d),xs=sessions(d);
   const preview=proposed?.kind?T.budget(s,d,{sessions:[...xs.filter(x=>x.kind!==proposed.kind),{...proposed,status:'done'}]}):null;
   respond(text,balance()+projection()+(preview?.target?'\nWith '+proposed.kind+': '+num(preview.target)+' kcal total, '+num(preview.target-E.sum(foods()).k)+' kcal remaining. No changes.':''))
  }return true
 }
 if(saysNo){
  if(z.error||/\b(and|but|ate|had|then|since)\b/.test(t)){respond(text,'Which date and workout should I change? Nothing changed.');return true}
  if(z.date<=today())day=z.date;
  const k=T.workout(text,z.date)?.kind,list=sessions(z.date);
  const planned=list.filter(x=>x.status==='planned'&&(!k||x.kind===k)&&(!z.time||x.time===z.time));
  if(planned.length===1){resolveSession(z.date,list.indexOf(planned[0]),false,text);return true}
  if(planned.length>1){respond(text,'Which planned session should I skip? Include its time.');return true}
  if(z.date>today()||/\b(later|plan(?:ned)?|cancel|skip(?:ped|ping)?)\b/.test(t)){respond(text,'No matching plan for '+short(z.date)+'.');return true}
  if(!k){if(s.work[day]?.includes('Rest'))respond(text,'Rest day already recorded.');else training('Rest');return true}
  const done=list.filter(x=>x.kind===k&&x.status==='done'&&(!z.time||x.time===z.time));
  if(done.length!==1){respond(text,done.length?'Which session? Include its time.':'No '+k+' recorded for '+short(day)+'.');return true}
  chat=true;commit(()=>{s.sessions[day]=list.filter(x=>x!==done[0]);T.sync(s,day);record(text,'Removed '+k+' for '+short(day)+'. '+balance())},'Training updated');return true
 }
 const segments=text.split(/[.!;]\s+|(?:,\s*|\s+(?:and|then|plus)\s+)(?=(?:and |then )?(?:i\b|ate|had|lifted|lifting|did|bjj|rolled|plan to|\d+ ?(?:m|min|minutes|h|hours)\b))/i).filter(x=>x.trim());
 let xs=[],food=[],mealDay,at,period,base=day;
 for(let part of segments){
  part=part.replace(/^(and |then )/i,'').trim();if(!part||/^i(?:'m|’m| am| will)?$/i.test(part))continue;
  if(/^(what|how|can i|do i|is it|where)\b/i.test(part))continue;
  const when=T.when(part,base);
  if(when.error){respond(text,when.error);return true}
  if(when.explicit)base=when.date;
  const x=T.workout(part,base);
  if(x?.error){respond(text,x.error);return true}
  if(x){
   if(/\b(ate|food|breakfast|lunch|dinner|grams?|\d+g)\b/i.test(part))return false;
   xs.push(x);continue
  }
  if(!when.text||/^(pretty |very )?(intense|hard|moderate|easy|light)( rolling)?[, ]*$/i.test(when.text))continue;
  let result=E.parse(when.text,s.meals);
  if(result.unknown.length||result.choices.length||result.guesses||!result.items.length||when.future||mealDay&&mealDay!==when.date)return false;
  mealDay=when.date;at=when.time;period=when.period;food.push(...result.items)
 }
 if(!xs.length)return false;
 const d=mealDay||xs.find(x=>x.status==='done')?.date||xs.find(x=>x.date<=today())?.date||day;
 applyLog({date:d,time:at,period,foods:food,sessions:xs},text);return true
}
function localInput(t){
 foodMoment=null;
 if(/^undo\b/i.test(t))return false;
 if(/^((set|change|update) (my )?)?(weight )?goal\b/i.test(t)){
  const mass=t.match(/(\d{2,3}(?:\.\d+)?)\s*(lb[s]?|pounds?|kg)\b/i),end=t.match(/\b\d{4}-\d\d-\d\d\b/);
  setup();$('goal').closest('details').open=true;
  if(mass)$('goal').value=dec(+mass[1]*(mass[2].toLowerCase()==='kg'?2.20462262:1));
  if(end&&T.validDate(end[0]))$('end').value=end[0];calc();return true
 }
 if(assistant()==='raia'&&!onBreak()&&/^(?:look up |find |search |save (?!this$|that$|meal$)|create (?:a )?meal (?:with|from) )/i.test(t)){requestAI(t);return true}
 if(/^(travel|pause|break mode|set tdee|save |create |update tdee)/i.test(t))return false;
 if(onBreak()&&!/\b(yesterday|last night|how much|how many|remaining|weight)\b/i.test(t)){showBreak();return true}
 if(/^(?:what time|what day|what(?:'s| is) (?:today|the date|the time)|current time|today's date)\b/i.test(t)){
  respond(t,new Date().toLocaleString('en-US',{weekday:'long',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})+' · '+T.zone()+'. Viewing '+short(day)+'.');return true
 }
 if(/^(?:when|what|show|did i|how long).*(?:did i train|workouts?|sessions?|did i lift|did i do bjj|did i roll|my training)/i.test(t)&&!/(calorie|carbs|kcal|eat|protein|if i)/i.test(t)){
  const at=T.when(t,day);if(at.error){respond(t,at.error);return true}
  const xs=sessions(at.date);
  respond(t,short(at.date)+' · '+(xs.length?xs.map(x=>[x.kind,x.status,detail(x)].filter(Boolean).join(' · ')).join('\n'):s.work[at.date]?.includes('Rest')?'Rest day':'No training entries.'));return true
 }
 if(parseWorkoutMessage(t))return true;
 if(/\b(bjj+j*|jiu[ -]?jitsu|rolling|lift(?:ing|ed)?|workout)\b/i.test(t)){
  if(assistant()==='raia'||assistant()==='gemini')requestAI(t);else respond(t,'I need a clearer workout entry. Try “90 min hard BJJ at 6:30 am” or “lifting tonight”. Nothing logged.');
  return true
 }
 const z=T.when(t,day);
 if(z.error){respond(t,z.error);return true}
 if(z.date>today()||z.future&&!/\?/.test(t)||/^(?:i will|i'll|i might|i plan|planning to|going to)\b/i.test(z.text)){
  respond(t,'I can plan a workout ahead. Log meals and weigh-ins after they happen.');return true
 }
 if(z.date!==day){day=z.date;choice=null;undo=null;render()}
 if(assistant()==='raia'&&!choice&&!/^(delete|remove|undo|change|edit|actually|set |update |[0-9]{8,14}$)/i.test(t)){
  requestAI(t);return true
 }
 if(z.time||z.explicit||z.period)foodMoment=z;
 return false
}
function dateRefresh(){
 const next=today(),zone=T.zone(),changed=next!==lastDay||zone!==lastZone;
 if(!$('scrim').hidden||!changed)return;
 if((day===lastDay||day>next)&&!(chat&&visibleTurns().length))day=next;
 lastDay=next;lastZone=zone;choice=null;foodMoment=null;undo=null;render(true);
 if(E.needsCheck(s,next)&&!onBreak())weigh(next)
}
let lastZone=T.zone();
