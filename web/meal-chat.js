// Display only explicit public HTTPS references as links. Other model output stays text.
function researchText(raw){
 const cleaned=String(raw||'').replace(/\[([^\]]{1,180})\]\((https:\/\/[^\s<>]+)\)/g,'$1 $2');
 return cleaned.split(/(https:\/\/[^\s<>"']+)/g).map((part,i)=>{
  if(i%2===0)return esc(part);
  try{
   const u=new URL(part.replace(/[),.;\]]+$/,''));
   if(u.protocol==='https:'&&!u.username&&!u.password&&u.hostname.includes('.')&&/[a-z]{2,}$/i.test(u.hostname)&&!u.hostname.endsWith('.local')&&!u.hostname.endsWith('.localhost')){
    return `<a class="sourceLink" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" href="${esc(u.href)}">${esc(u.hostname.replace(/^www\./,''))} ↗</a>`
   }
  }catch{}
  return esc(part)
 }).join('')
}
'use strict';
// All ingredients describe the full batch. Only the serving is scaled.
const mealNumber=v=>Number(String(v??'').trim().replace(',','.'));
const validMealNumber=v=>Number.isFinite(v)&&v>0&&v<=50000;
const mealRound=v=>Math.round(v*1000)/1000;
const totalGrams=items=>mealRound(items.reduce((n,x)=>n+x.g,0));
function batchCount(text){
 const match=text.match(/\b(?:makes?|made|split into|serves|for|about|roughly|like)?\s*(\d{1,3}|two|three|four|five|six|seven|eight|nine|ten)\s+(?:roughly |equal |even )*(?:servings?|portions?|meals?)\b/i);
 if(!match)return 0;
 return +match[1]||['','','two','three','four','five','six','seven','eight','nine','ten'].indexOf(match[1].toLowerCase())
}
function fractionOfBatch(t){
 if(/\b(?:a |one |the )?half(?: of (?:it|the batch|the meal))?\b/i.test(t))return .5;
 if(/\b(?:a |one )?quarter\b/i.test(t))return .25;
 const x=t.match(/\b(?:ate|had|eating|log|portion is|i want)\s+(\d+)\s*\/\s*(\d+)\b/i);
 return x&&+x[2]>0?+x[1]/+x[2]:0
}
function recipeName(foods){
 const names=foods.slice(0,2).map(x=>x.name.trim());
 return names.join(' & ').slice(0,60)
}
function mealDraft(j){
 const {foods,saveMeal,meal={}}=j.proposal;
 const grams=totalGrams(foods),text=j.text||'';
 const yieldG=validMealNumber(+meal.yieldG)?+meal.yieldG:grams;
 const count=validMealNumber(+meal.servings)?+meal.servings:batchCount(text)||1;
 const fraction=fractionOfBatch(text);
 const explicit=validMealNumber(+meal.portionG)?+meal.portionG:0;
 let eaten=validMealNumber(+meal.eatenServings)?+meal.eatenServings:1;
 if(fraction&&count>1&&!meal.eatenServings&&/\b(?:ate|eating|had|log) (?:a )?(?:half|quarter|\d+\s*\/)/i.test(text))eaten=fraction*count;
 const saveOnly=/\b(?:save only|only save|just save|don['’]?t log|do not log|without logging|save for later)\b/i.test(text);
 const both=/\b(?:both|save (?:it )?(?:and|&) log|log (?:it )?(?:and|&) save)\b/i.test(text);
 const mode=saveOnly?'save':both?'both':['log','save','both'].includes(meal.mode)?meal.mode:saveMeal||count>1?'both':'log';
 let name=(saveMeal||meal.name||recipeName(foods)).trim().slice(0,60);
 const base=name;
 for(let n=2;s.meals.some(x=>x.name.toLowerCase()===name.toLowerCase());n++)name=base.slice(0,53)+' ('+n+')';
 return {name,mode,grams,weight:yieldG,count,unit:explicit?'g':'servings',amount:explicit||eaten,autoYield:!meal.yieldG,expanded:false}
}
function portionResult(j){
 const m=j.meal,count=mealNumber(m.count),weight=mealNumber(m.weight),amount=mealNumber(m.amount);
 const g=m.mode==='save'?weight/count:m.unit==='g'?amount:weight*amount/count;
 const name=m.name.trim(),save=m.mode!=='log',log=m.mode!=='save';
 let error='';
 if(!validMealNumber(weight)||!validMealNumber(count)||count>1000||count<1)error='Check the batch weight and servings.';
 else if(!validMealNumber(g)||g>weight+.001)error='Enter a portion up to the full batch.';
 else if(save&&!name)error='Give this meal a name.';
 else if(save&&s.meals.some(x=>x.name.toLowerCase()===name.toLowerCase()))error='That name is taken. Use another name or log only.';
 if(error)return {error};
 const recipe={name:name||recipeName(j.proposal.foods),items:j.proposal.foods,yieldG:weight,portion:weight/count};
 const entry=E.recipe(recipe.name,recipe.items,weight,g);
 if(!E.valid(entry))return {error:'Check the recipe amounts.'};
 const full=E.sum(recipe.items),k=num(entry.k);
 const label=m.mode==='save'?'Save meal':(m.mode==='both'?'Save & log ':'Log ')+k+' kcal';
 return {recipe,entry,save,log,label,full}
}
function mealFraction(m){
 if(m.mode==='save')return m.count+' serving'+(Number(m.count)===1?'':'s');
 return m.unit==='g'?m.amount+' g of '+m.weight+' g':m.amount+' of '+m.count+' serving'+(Number(m.count)===1?'':'s')
}
function mealFields(j){
 const {id,proposal:r,meal:m}=j;
 const out=portionResult(j);
 const option=(v,label)=>btn('mealMode',label,v===m.mode?'active':'',id+':'+v);
 const input=(label,key,type='text')=>`<label>${label}<input type="text" data-meal="${key}" value="${esc(m[key])}" ${type==='number'?'inputmode="decimal" maxlength="9"':'maxlength="60"'}></label>`;
 const show=m.expanded;
 return `<div class="recipeReview" data-turn="${id}">
  <div class="between"><strong>${esc(r.meal?.name||r.saveMeal||recipeName(r.foods))}</strong><small>${short(r.date)} ${T.display(r.time)}</small></div>
  ${r.reply&&!/^(logged|saved|added|review\.?$)/i.test(r.reply)?'<p class="estimate">'+researchText(r.reply)+'</p>':''}
  <div class="ingredients">${r.foods.map((x,i)=>btn('ingredientEdit',`<span>${esc(x.name)}${x.state?' · '+esc(x.state):''}</span><b>${dec(x.g)} g</b>${icon('right',14)}`,'ingredientLine',id+':'+i)).join('')}</div>
  ${r.sessions.map(x=>'<p>'+esc(x.kind+' · '+x.status+' · '+short(x.date)+' '+detail(x))+'</p>').join('')}
  ${r.weightLb?'<p>Weigh-in · '+dec(r.weightLb)+' lb</p>':''}
  <div class="switch mealModes" aria-label="What should I save?">${option('log','Log portion')}${option('save','Save meal')}${option('both','Both')}</div>
  <details class="servingDetails" ${show?'open':''}><summary><span>${m.mode==='save'?'Recipe details':'Portion'} <b class="fraction">${esc(mealFraction(m))}</b></span><span>Adjust</span></summary>
   ${m.mode!=='log'?input('Meal name','name'):''}
   <div class="mealAmounts">${input('Batch weight (g)','weight','number')}${input('Servings made','count','number')}</div>
   ${m.mode!=='save'?`<div class="mealAmounts">${input('I ate','amount','number')}<label>Measured in<select data-meal="unit"><option value="servings" ${m.unit==='servings'?'selected':''}>Servings</option><option value="g" ${m.unit==='g'?'selected':''}>Grams</option></select></label></div>`:''}
   <small>${m.autoYield?'Use the finished batch weight for cooked grams.':'Batch weight includes the full finished meal.'}</small>
  </details>
  <div class="mealNumbers" aria-live="polite">${portionCaption(j,out)}</div>
  ${j.warning?'<p class="negative">'+esc(j.warning)+'</p>':''}
  <div class="turnActions">${btn('confirmRaia',out.error?'Check amounts':out.label,'primary',id)}${btn('dismissTurn','Discard','subtle',id)}</div>
 </div>`
}
function portionCaption(j,out){
 if(out.error)return '<span class="negative">'+esc(out.error)+'</span>';
 const {entry,log,full}=out;
 const m=j.meal;
 return `<b>${log?'Your portion':'Per serving'} · ${num(entry.k)} kcal</b><small>${esc(macros(entry))}</small>${!log?'<small>Recipe only. No food added to the diary.</small>':m.count>1||entry.g!==m.weight?'<small>Full batch · '+num(full.k)+' kcal</small>':''}`
}
function installMealFields(){
 Object.assign(actions,{
  mealMode:v=>{const [id,mode]=v.split(':'),j=byID(id);if(!j?.meal)return;j.meal.mode=mode;paintTurns(true)},
  ingredientEdit:v=>{
   const [id,i]=v.split(':'),j=byID(id);if(!j?.meal)return;
   editFood(j.proposal.foods[i],'review',+i);edit.proposal={r:j.proposal,text:j.display,job:j}
  }
 });
 $('page').addEventListener('toggle',e=>{
  if(!e.target.classList.contains('servingDetails')||!e.target.isConnected)return;
  const j=byID(e.target.closest('[data-turn]').dataset.turn);
  if(j?.meal){j.meal.expanded=e.target.open;if(j.meal.expanded)e.target.scrollIntoView?.({block:'nearest'})}
 },true);
 $('page').addEventListener('input',e=>{
  const key=e.target.dataset.meal;if(!key)return;
  const box=e.target.closest('[data-turn]'),j=byID(box.dataset.turn),m=j.meal;
  if(key==='unit'&&e.target.value!==m.unit){
   const weight=mealNumber(m.weight),n=mealNumber(m.count),amt=mealNumber(m.amount);
   if(weight>0&&n>0)m.amount=mealRound(m.unit==='g'?amt*n/weight:amt*weight/n);
   box.querySelector('[data-meal="amount"]').value=m.amount
  }
  m[key]=e.target.value;if(key==='weight')m.autoYield=false;
  box.querySelector('.fraction').textContent=mealFraction(m);const out=portionResult(j);box.querySelector('.mealNumbers').innerHTML=portionCaption(j,out);
  box.querySelector('[data-go="confirmRaia"]').textContent=out.error?'Check amounts':out.label
 })
}
function finishIngredient(r,text,job){
 if(!job)return showProposal(r,text);
 if(!r.foods.length){delete job.meal;closeSheet();paintTurns();return}
 if(job.meal.autoYield)job.meal.weight=totalGrams(r.foods);
 job.warning='';closeSheet();paintTurns(true)
}
function reviseMeal(text){
 const j=visibleTurns().findLast(x=>x.meal&&x.state==='review');
 if(!j||onBreak())return false;
 const m=j.meal,t=text.trim().toLowerCase().replace(/[.!]$/,'');
 const portion=t.match(/^(?:(?:actually|i|only|had|ate|make|it|was|just|one of|log|about|the|last|my|change|to|portion|save|is|eating|i'm|i’m)[, ]+)*(\d+(?:\.\d+)?|half|a quarter|one|the last|last)\s*(?:of (?:it|that|the batch|the meal)|servings?|portions?|g|grams?)?$/);
 if(/^(?:just log it|log only|just the portion|only the portion)$/.test(t))m.mode='log';
 else if(/^(?:both|save and log|save both|log and save)(?: it)?$/.test(t))m.mode='both';
 else if(/^(?:just |only )?save (?:it|this|as a meal|meal)(?: only)?$/.test(t))m.mode='save';
 else if(/^(?:just |only )?(?:log|add)(?: it| portion| the portion| this)(?: only)?$/.test(t))m.mode='log';
 else if(/^(?:save (?:it |this )?as|call (?:it|this)|name it) .+/i.test(text)){
  m.name=text.replace(/^(?:save (?:it |this )?as|call (?:it|this)|name it) /i,'').trim().slice(0,60);if(m.mode==='log')m.mode='both'
 }else if(/^(?:(?:it|this|that|i) (?:made|makes|was) |(?:split into |makes? ))(?:like |about )?(\d+|two|three|four|five|six|seven|eight|nine|ten) (?:equal )?(?:portions?|servings?)(?: and .*last.*)?$/.test(t)){
  m.count=batchCount(t);m.amount=1;m.unit='servings'
 }else if(portion){
  m.unit=/\d\s*(?:grams?|g)$/.test(t)?'g':'servings';
  m.amount=portion[1]==='half'?m.count/2:portion[1]==='a quarter'?m.count/4:Number(portion[1])||1;
  if(m.mode==='save')m.mode='both'
 }else if(raiaEnabled()&&/^(?:actually|correction|change |edit |make that|i meant|that was|it was)/.test(t)){
  requestRaia(text);return true
 }else return false;
 m.expanded=false;j.text+='\n'+text;j.display=newTurnText(j);
 paintTurns(true);return true
}
function quickRecipe(text){
 if(/[?]/.test(text)||onBreak()||choice||/^(?:how|should|can|did|if|what|i might|i plan|don't|do not|skip|remove|delete)\b/i.test(text))return false;
 const z=T.when(text,day);
 if(z.error||z.future||z.date>today())return false;
 const q=z.text.trim().replace(/[.!]$/,'');
 const plain=q.toLowerCase().replace(/^(?:(?:i|ate|had|log|add|my|the|of|please|just|another)\s+)+/,'');
 const amount=E.amount(plain);
 const key=plain.replace(amount?.raw||'','').trim().replace(/^(?:\s*(?:of|the|my|a|portion|serving|half|another|saved)\s+)+/,'').trim();
 const prior=s.meals.find(m=>m.name.toLowerCase()===key);
 if(prior&&(!amount||/^(?:serv|g|k|o|pound|lb)/i.test(amount.u))){
  const grams=amount?(/^serv/.test(amount.u)?prior.portion*amount.num:amount.g):(/\bhalf\b/.test(plain)?.5:1)*prior.portion;
  const food=E.recipe(prior.name,prior.items,prior.yieldG,grams);
  if(E.valid(food)){applyLog({date:z.date,time:z.time,period:z.period,foods:[food]},text);return true}
 }
 if(!raiaEnabled()&&!/^(?:i )?(?:made|cooked a batch|meal prep|prepared|recipe)\b/i.test(q))return false;
 if(!/^(?:i |just |ate |had |log |made |meal prep |recipe |prepared |[0-9])/i.test(q))return false;
 const parts=q.split(/[.;]\s+(?=(?:this |that |it |i |made |makes |split |about |save |serves |ate ))/i);
 const base=parts[0].replace(/^(?:i )?(?:made|meal prep|recipe|prepared)[: ]+/i,'');
 if(parts.length>1&&!parts.slice(1).every(x=>/^(?:(?:this|it|that) (?:makes?|made) |(?:makes?|made) )?(?:about |like )?(\d+|two|three|four|five|six) (?:equal )?(?:portions?|servings?)(?: and (?:i'm eating|i ate) (?:the last|one)(?: portion)?)?$|^(?:i )?(?:ate|had) (?:one|half|a quarter)(?: of it)?$/i.test(x)))return false;
 const found=E.parse(base,s.meals);
 if(!found.items.length||found.unknown.length||found.choices.length||found.guesses||found.items.some(x=>!E.valid(x)))return false;
 const count=batchCount(parts.slice(1).join(' '));
 if(!count&&found.items.length===1&&!/^(?:i )?(?:made|prepared|recipe|meal prep)\b/i.test(q))return false;
 const cooked=/^(?:i )?(?:made|prepared|recipe|meal prep)\b/i.test(q);
 const mode=cooked?(/\b(ate|had|eating)\b/i.test(q)?'both':'save'):'log';
 const r={date:z.date,time:z.time||'',period:z.period,foods:found.items,sessions:[],meal:{servings:count||1,mode}};
 const j={id:++jobID,day,mode:demo,text,images:[],display:text,proposal:r,state:'review',local:true};
 j.meal=mealDraft(j);turns.push(j);chat=true;render();return true
}
