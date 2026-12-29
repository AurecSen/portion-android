'use strict';
function balance(){
 const x=E.sum(foods()),p=s.profile,target=currentPlan(day).target;
 const rest=(goal,n,u)=>goal?num(Math.abs(goal-n))+u+(goal>=n?' left':' over'):'';
 return (target?rest(target,x.k,' kcal')+' · ':'')+num(x.k)+' kcal eaten.\n'+macros(x)+'.'+(p.protein?'\nProtein: '+rest(p.protein,x.p,' g')+'.':'')
}
function record(user,reply){
 const list=(s.chats[day]??=[]);list.push({user,reply});if(list.length>50)list.shift()
}
function respond(user,msg){record(user,msg);persist();chat=true;render()}
function chatView(){
 return `<div class="card"><h4>Diary · ${short(day)}</h4><div class="hint" style="margin-top:6px;white-space:pre-line">${esc(balance())}</div></div>
 ${(s.chats[day]||[]).map(m=>`<div class="chatline mine">${esc(m.user)}</div><div class="chatline">${esc(m.reply)}</div>`).join('')||`<div class="chatline">Log a meal, adjust a portion or check your totals. For weighed food, include raw or cooked.</div><div class="stack">${sampleTexts.slice(0,4).map(t=>btn('preset',esc(t),'soft',t)).join('')}</div>`}
 ${choice?`<div class="grid">${btn('state','Cooked','soft','cooked')}${btn('state','Raw / dry','soft','raw')}</div>`:''}`
}
const sampleTexts=['2 eggs and 1 banana','180g cooked chicken, 150g rice','How much protein is left?','I did BJJ today','Change the last one to 120g'];
function sendText(t){
 if(!t)return;
 $('ask').value='';const l=t.trim().toLowerCase().replace(/[!?\.]+$/,'');
 if(l==='undo')return doUndo();
 if(/^(how (much|many)|what|where|show me|do i|am i|can i|calories left|macros|remaining|total|protein left)/.test(l)&&/(left|remaining|so far|have i|did i|eaten|my|budget|target|total|macros|over|more|today|day)/.test(l))return respond(t,balance());
 if(/^(how (many|much)|what).*?(?:in|for) /.test(l)){
   const names=l.split(/\b(?:in|for) /).at(-1),r=E.parse(names,s.meals);
   if(r.items.length&&!r.choices.length&&!r.unknown.length){const x=E.sum(r.items);return respond(t,'Estimate for '+r.items.map(x=>dec(x.g)+' g '+x.name).join(', ')+': '+num(x.k)+' kcal · '+macros(x)+'. No changes made.')}
   return respond(t,'Include an amount and whether it was weighed raw or cooked. No changes made.')
 }
 if(/^(travel|pause|take a break|i.m traveling|break mode)/.test(l)){showBreak();const m=l.match(/(\d+)\s*days?/);if(m&&+m[1]<=365)$('resumeDate').value=E.shift(today(),+m[1]);return}
 if(/^(set |update |my )?(tdee|goal|maintenance|targets)/.test(l)){setup();const v=l.match(/(\d{4})/);if(l.includes('tdee')&&v){$('tdee').value=v[1];calc()}return}
 if(/^(save (this|that|meal)|create (a )?meal)/.test(l))return pickMeal();
 if(onBreak())return showBreak();
 if(day===today()&&/^yesterday\b/.test(l)){day=E.shift(day,-1);choice=null;return sendText(t.replace(/^yesterday[,\s]*/i,''))}
 if(/\b(yesterday|tomorrow|last night)\b/.test(l))return respond(t,'Pick the day in the diary, then send the entry without a date. Nothing logged.');
 const mass=l.match(/^(?:i weigh(?:ed)?(?: in)?(?: at)?|my weight(?: is)?|weigh[ -]?in|weight|i.m|i am|log weight)?\s*:?\s*(\d{2,3}(?:\.\d+)?)\s*(lbs?|pounds?|kg)?(?: today)?$/);
 if(mass&&(mass[2]||/weigh/.test(l))){let w=+mass[1]*(mass[2]==='kg'?2.20462262:1);if(w<50||w>1400)return respond(t,'Check that weight. Try “weight 175 lb”.');chat=true;return commit(()=>{record(t,'Weight saved at '+dec(w)+' lb.');s.weights[day]=dec(w);if(day===today()&&s.resume<=today())delete s.resume},'Weight saved')}
 const skipped=l.match(/^(?:i )?(?:didn.t|did not|skipped|no) (?:do )?(bjj|lifting|weights|training|workout)(?: today)?$/);
 if(skipped){const v=skipped[1],remain=(s.work[day]||[]).filter(x=>x!==(v==='bjj'?'BJJ':'Lifting'));if(!remain.length||['workout','training'].includes(v))training('Rest',true);else commit(()=>s.work[day]=remain,'Training updated');return}
 const sessions=[/\b(bjj|jiu[\s-]?jitsu|rolled|grappling)\b/.test(l)&&'BJJ',/\b(lift(ed|ing)?|weight[\s-]?lifting|weights|strength training)\b/.test(l)&&'Lifting'].filter(Boolean);
 if(/^(rest( day)?|no (training|workout)|i rested)( today)?$/.test(l))sessions.push('Rest');
 if(sessions.length&&!/\b(no|not|didn.t|skipped|tomorrow|will|might|going to|ate|had)\b/.test(l.replace(/^no (training|workout)/,'rest'))&&!t.includes('?')){
  chat=true;return commit(()=>{s.work[day]=sessions.includes('Rest')?['Rest']:[...new Set([...(s.work[day]||[]).filter(v=>v!=='Rest'),...sessions])];record(t,'Recorded '+sessions.join(' and ')+'. Your daily budget stays the same because TDEE includes usual training.')},'Training saved')
 }
 if(/^(change|actually|make|edit|it was|that was|i meant|update|set|correct)\b/.test(l)&&foods().length){
  const a=E.amount(l);
  if(a&&/^(g|k|o|lb|pound)/.test(a.u)){
   const list=foods(),who=list.findLastIndex(x=>x.name.toLowerCase().split(' ').some(word=>word.length>2&&l.includes(word)));
   if(who<0&&!/last|that|it |actually|i meant/.test(l))return respond(t,'Which food should I change? Tap it in the diary.');
   const i=who<0?list.length-1:who,old=list[i],x=E.scale(old,a.g);
   if(!E.valid(x))return respond(t,'Check that amount. No change made.');
   if(/raw|uncooked|cooked|dry/.test(l)){const r=E.parse(a.g+'g '+(/raw|uncooked|dry/.test(l)?'raw':'cooked')+' '+x.name);if(!r.items[0]?.state)return respond(t,'Open the food in your diary to check the nutrition values.');Object.assign(x,r.items[0])}
   chat=true;return commit(()=>{list[i]=x;record(t,'Updated '+x.name+' to '+dec(x.g)+' g. '+balance())},'Portion updated')
  }
 }
 if(/^(delete|remove) (the )?(last|previous)/.test(l)&&foods().length)return remove(foods().length-1,t);
 if(choice&&/^(it was |weighed |i weighed it )?(cooked|raw|dry|uncooked)$/.test(l)){
   const {parts,index}=choice;parts[index]+=(/raw|dry|uncooked/.test(l)?' raw':' cooked');t=parts.join(', ')
 }
 choice=null;
 if(/^\d{8,14}$/.test(l))return lookup(l);
 if(/^(search|look up|find) /.test(l))return searchForm(t.slice(l.indexOf(' ')+1).replace(/^up /,''));
 if(/calories|kcal/.test(l)&&/protein/.test(l)&&/carb/.test(l))return editFood(E.parseLabel(t));
 const r=E.parse(t,s.meals);
 if(r.choices.length){
  const c=r.choices[0];choice={parts:r.parts,index:c.index};return respond(t,'Did you weigh the '+c.food+' cooked or raw? I’ll keep the rest of this meal together.')
 }
 if(r.unknown.length||!r.items.length||t.includes('?')){
  if(assistant()!=='basic')return requestAI(t);
  const missing=r.unknown.join(', ')||t;
  respond(t,'I couldn’t match “'+missing+'”. Nothing logged. Search a food, scan a label, or turn on an AI model in Plan.');
  return sheet('Find a match',`<p class="hint">${esc(missing)} · Nothing logged.</p>${btn('fallback','Search food databases','primary',missing)}${btn('ai','Set up AI chat','soft')}${btn('manual','Enter nutrition','soft')}${r.items.length?btn('known','Review only matched foods','flat',t):''}`)
 }
 if(r.guesses)return showReview(r.items,'I estimated at least one portion. Tap it to adjust the grams.');
 addItems(r.items,'Logged '+num(E.sum(r.items).k)+' kcal',t)
}
function remove(i,text){commit(()=>{const x=s.foods[day].splice(i,1)[0];if(text)record(text,'Removed '+x.name+'. '+balance())},'Removed food')}
function doUndo(){
 if(!undo)return toast('No recent change to undo.');
 s=JSON.parse(undo);undo=null;choice=null;persist();closeSheet();render();toast('Change undone')
}
function showInfo(){
 sheet('Sources & privacy',`<h3>Food values</h3><p class="hint">Common foods use rounded reference estimates. Brand, oil, cut and cooking method matter. Verify each match with your package. Barcode and brand lookup use Open Food Facts contributors (ODbL) and food search uses USDA FoodData Central. Only the barcode or search words are sent for lookups.</p>
 <h3>Daily estimate</h3><p class="hint">Your entered TDEE includes usual exercise. An optional adult goal estimates a daily deficit as pounds to lose × 3,500 ÷ days left. This simple estimate changes after weigh-ins and is not a prediction. Portion limits the deficit to the smallest of 500 kcal, 20% of TDEE, and the amount above 1,500 kcal. These are app limits. Personal needs vary.</p>
 <p class="hint">For adults 20+ only. Weight-loss planning excludes pregnancy, breastfeeding and targets below BMI 18.5. For medical or athletic weight management consult a qualified clinician. See CDC Healthy Weight and the NIH Body Weight Planner.</p>
 <h3>Stored here</h3><p class="hint">Food, chat and weights stay on this device. No account or sync. Clearing app or browser data removes the diary. Images are processed in memory. Local models download from jsDelivr and Hugging Face. Optional Gemini receives the messages or photos you send to it and current nutrition totals. Review AI estimates before logging.</p>`)
}
const actions={
 pickMeal,makeSelection,
 quickMeal:i=>{const m=s.meals[i];addItems([E.recipe(m.name,m.items,m.yieldG,m.portion)])},
 quickFood:i=>addItems([recent()[i]]),
 appearance:()=>{appearance(!isDark());localStorage.setItem('portion-appearance',isDark()?'dark':'light');render()},
 nav:t=>go(t),prev:()=>go('diary',E.shift(day,-1)),next:()=>day<today()&&go('diary',E.shift(day,1)),jump:d=>go('diary',d),
 date:()=>sheet('Diary date',field('Choose a day','date',day,'date','max="'+today()+'"')+btn('selectDate','View diary','primary')+btn('jump','Today','soft',today())+'<div class="grid">'+btn('prev',icon('left',16)+' Previous')+(day<today()?btn('next','Next '+icon('right',16)):'')+'</div>'),
 selectDate:()=>val('date')&&val('date')<=today()?go('diary',val('date')):toast('Choose today or earlier.'),
 chat:()=>{chat=true;render();$('ask').focus()},back:()=>go('diary'),undo:doUndo,hide:()=>$('pop').hidden=true,
 close:closeSheet,setup,savePlan,about:showInfo,break:showBreak,saveBreak:()=>pause(val('resumeDate')),
 resume:()=>{commit(()=>{s.resume=today();delete s.skip},'Tracking resumed');weigh(today())},
 weigh:d=>weigh(d||(tab==='diary'?day:today())),saveWeight:d=>logWeight(read('lb'),d),
 skip:()=>commit(()=>{s.skip=today();delete s.resume},'Check-in skipped'),
 training:t=>training(t),ai:()=>aiSettings(),setAI:()=>saveAI(),swap:changeMode,
 budget:()=>sheet('Daily balance',`<p style="white-space:pre-line">${esc(balance())}</p><p class="hint">${esc(currentPlan(day).note)}</p>${btn('setup','Change targets','primary')}`),
 example:()=>actions.preset(sampleTexts[0]),preset:t=>{closeSheet();$('ask').value=t;$('ask').focus()},state:v=>sendText(v),
 add:()=>sheet('Add food',box('write','chat','Describe a meal','Log multiple foods in one message.')+box('camera','cam','Scan food','Label, barcode or plate.','','green')+box('search','scan','Find a food','Search by name or barcode.')+box('manual','edit','Enter nutrition','Use values from a package.','','gold')+btn('nav','Saved meals','soft','meals')),
 write:()=>{closeSheet();$('ask').focus()},manual:()=>editFood({}),entry:i=>editFood(foods()[i],'entry',+i),reuse:i=>editFood(recent()[i]),
 remove:i=>remove(+i),confirmFood,fix:i=>editFood(review[i],'review',+i),dropReview:i=>{review.splice(i,1);showReview()},logReview:()=>addItems(review),
 known:t=>showReview(E.parse(t,s.meals).items),build,serve,dropIngredient:i=>{captureMeal();meal.items.splice(i,1);buildView()},
 modifyIngredient:i=>{captureMeal();editFood(meal.items[i],'ingredient',+i)},manualIngredient:()=>{captureMeal();editFood({},'ingredient')},
 parseBatch:()=>{captureMeal();const r=E.parse(val('batchAsk'),s.meals);if(r.choices.length||r.unknown.length||!r.items.length)return toast('Include grams and raw or cooked. Use the label for unknown foods.');meal.items.push(...r.items);buildView()},
 pickIngredient:()=>{captureMeal();sheet('Recent foods','<div>'+recent().map((x,i)=>foodRow(x,i,'ingredient')).join('')+'</div>')},ingredient:i=>editFood(recent()[i],'ingredient'),
 saveServe:()=>saveMeal(true),saveMeal:()=>saveMeal(false),eatMeal:i=>{const m=s.meals[i];addItems([E.recipe(m.name,m.items,m.yieldG,read('serveG'))])},
 copyMeal:i=>{meal={...s.meals[i],items:[...s.meals[i].items],name:s.meals[i].name+' copy'};buildView()},
 deleteMeal:i=>commit(()=>s.meals.splice(i,1),'Saved meal removed'),
 confirmLocal:()=>{const name=val('localName');if(!name)return toast('Enter a food name.');searchForm(name);lookup(name)},fallback:q=>{scanTicket++;stopModel();searchForm(q);if(val('find'))lookup(val('find'))},camera:()=>camera(),photoMode:m=>selectPhoto(m),search:q=>searchForm(q),lookup:()=>lookup(val('find')),result:i=>openResult(i),typeLabel:()=>editFood({},scanMode==='ingredient'?'ingredient':'new'),
 readText:()=>editFood(E.parseLabel($('labelText').value)),inspect:()=>inspectPhoto(),aiPhoto:()=>requestAI(val('description'),photo),labelIngredient:()=>{captureMeal();camera(true)},dish:n=>searchForm(n),
 reset:()=>{if(demo){s=sample();persist();undo=null;go('diary',today());toast('Sample diary reset')}}
};
function back(){
 if(!$('scrim').hidden){closeSheet();return true}
 if(chat||tab!=='diary'||day!==today()){go('diary',today());return true}return false
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-go]');if(b&&!b.disabled){actions[b.dataset.go]?.(b.dataset.value||'');return}
 if(e.target===$('scrim'))closeSheet()
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')back();
 if(e.key==='Enter'&&e.target.id==='batchAsk')actions.parseBatch();
 if(e.key==='Enter'&&e.target.id==='find')actions.lookup();
 if(e.key==='Tab'&&!$('scrim').hidden){
  const list=[...$('sheet').querySelectorAll('button:not([disabled]),input,select,textarea,summary')],first=list[0],last=list.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 }
});
$('composer').onsubmit=e=>{e.preventDefault();sendText(val('ask'))};
$('cam').innerHTML=icon('cam',23);$('cam').onclick=()=>camera();$('send').innerHTML=icon('send',22);
$('mode').onclick=changeMode;$('reset').onclick=actions.reset;
$('samples').innerHTML=sampleTexts.map(t=>btn('preset',esc(t)+icon('arrow',16),'',t)).join('');
$('sizes').onclick=e=>{if(!e.target.dataset.width)return;document.documentElement.style.setProperty('--size',e.target.dataset.width+'px');$('phone').classList.toggle('narrow',e.target.dataset.width==='360');for(const el of $('sizes').children)el.classList.toggle('active',el===e.target)};
function refreshDate(){if(lastDay!==today()&&$('scrim').hidden){if(day===lastDay)day=today();lastDay=today();choice=null;render()}}
document.addEventListener('visibilitychange',refreshDate);setInterval(refreshDate,60000);
load();render(true);
if(!demo&&!s.profile.tdee&&!s.last)setup();
else if(E.needsCheck(s,today())&&!onBreak())weigh(today());
