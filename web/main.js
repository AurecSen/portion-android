'use strict';
const android=!!window.PortionDB;
if(android)document.body.classList.add('android');
let day=today(),tab='diary',demo=!android&&localStorage.getItem('portion-mode')!=='empty',s,undo=null,timer,chat=false,edit=null,meal=null,review=[],choice=null,lastDay=today(),lastFocus=null;
const fresh=()=>({profile:{},foods:{},work:{},weights:{},meals:[],chats:{},version:1});
const dataKey=()=>demo?'portion-sample-v1':'portion-v1';
const foods=(d=day)=>s.foods[d]||[];
const recent=()=>[...new Map(Object.keys(s.foods).sort().flatMap(d=>foods(d)).filter(x=>!x.items).map(x=>[x.name+' '+(x.state||''),x])).values()].reverse().slice(0,20);
const weight=()=>s.weights[E.latest(s.weights,today())];
const currentPlan=(d=today())=>T.budget(s,d);
const onBreak=()=>day===today()&&s.resume>today();
function sample(){
 const a=fresh(),t=today(),items=E.parse('180g cooked chicken breast, 210g cooked white rice, 80g cooked broccoli, 8g olive oil').items;
 a.profile={mode:"variable",targets:T.templates(),tdee:2600,height:175,goal:165,end:E.shift(t,105),adult:true,protein:150,carbs:240,fat:65};
 a.meals=[{name:'Chicken rice bowl',items,yieldG:478,portion:478},{name:'Berry yogurt',items:E.parse('200g greek yogurt, 75g blueberries, 30g granola').items,yieldG:305,portion:305}];
 a.foods[t]=[E.recipe('Berry yogurt',a.meals[1].items,305,305),...E.parse('2 eggs').items,E.recipe('Chicken rice bowl',items,478,478),...E.parse('1 apple').items].map((x,i)=>({...x,time:['8:15 AM','8:15 AM','12:40 PM','3:10 PM'][i]}));
 for(let i=0;i<10;i++){
  const d=E.shift(t,-i);a.weights[d]=+(174+i*.17+Math.sin(i)*.4).toFixed(1);
  if(i!==0&&i!==4)a.foods[d]=[...a.foods[t],E.recipe('Chicken rice bowl',items,478,345+i*29)];
  if(i!==4)a.work[d]=[[['BJJ'],['Lifting'],['Rest']][i%3][0]];
 }
 return a
}
function load(){
 pantry=null;chosenRepeat=null;
 const r=android?PortionDB.load():localStorage.getItem(dataKey());s=r?JSON.parse(r):demo?sample():fresh();
 const firstPlanDay=!s.planningFrom;
 T.migrate(s);if(!r||firstPlanDay)persist();
}
function persist(){
 pantry=null;
 try{const raw=JSON.stringify(s);if(android){if(!PortionDB.save(raw))throw Error()}else localStorage.setItem(dataKey(),raw);return true}
 catch(e){toast('Storage full. This change could not be saved.');return false}
}
function commit(fn,msg){
 const prev=JSON.stringify(s);fn();
 if(!persist()){s=JSON.parse(prev);return false}
 undo=prev;closeSheet();render();if(msg)toast(msg,true);return true
}
function toast(msg,canUndo=false){
 clearTimeout(timer);$('pop').hidden=false;$('pop').innerHTML=`<span>${esc(msg)}</span>${canUndo?btn('undo','Undo'):ib('hide','close','Dismiss')}`;
 timer=setTimeout(()=>$('pop').hidden=true,canUndo?5500:3700)
}
function sheet(title,content){
 if($('scrim').hidden)lastFocus=document.activeElement;
 $('sheet').oninput=null;$('pop').hidden=true;$('scrim').hidden=false;$('sheet').innerHTML=`<div class="title"><h2 id="title">${esc(title)}</h2>${ib('close','close','Close')}</div><div class="stack">${content}</div>`;
 $('sheet').scrollTop=0;$('page').inert=$('top').inert=$('bottom').inert=true;
 $('sheet').querySelector('button')?.focus({preventScroll:true})
}
function closeSheet(){
 if(!$('scrim').hidden&&chat&&$('turns'))paintTurns();
 $('scrim').hidden=true;$('sheet').innerHTML='';$('page').inert=$('top').inert=$('bottom').inert=false;
 if(lastFocus&&lastFocus.isConnected&&lastFocus.tagName==='BUTTON')lastFocus.focus({preventScroll:true});
 photo=null;foodMoment=null;photoDescription='';scanTicket++;stopModel();prefill=0;scanMode='new'
}
const isDark=()=>document.body.classList.contains('dark');
function appearance(dark){
 document.body.classList.toggle('dark',dark);
 if(android)PortionDB.theme?.(dark);
 document.querySelector('meta[name="theme-color"]').content=dark?'#1d1e1a':'#fffdf7'
}
appearance(localStorage.getItem('portion-appearance')==='dark');
function header(){
 const title=day===today()?'Today':short(day,{weekday:'short'});
 const date=btn('date',title+', '+short(day)+icon('down',15),'day');
 const brand='<div class="brand">'+tomato+'Portion</div>';
 const back=ib('back','back','Return to diary');
 if(chat)return '<div class="between">'+back+btn('date','Chat · '+short(day)+icon('down',14),'chatDate')+ib('ai','more','Assistant settings')+'</div>';
 return '<div class="between">'+brand+'<div class="row">'+(tab==='diary'||tab==='meals'?date:'')+ib('chat','chat','Open chat')+'</div></div>'
}
function render(reset=false){
 const prev=$('page').scrollTop;
 $('top').innerHTML=header();$('phone').classList.toggle('demo',demo);
 $('page').innerHTML=chat?chatView():({diary,meals:mealsView,trends:trendsView,plan:settings}[tab])();
 $('nav').innerHTML=['diary','meals','trends','plan'].map(t=>btn('nav',icon(t)+t[0].toUpperCase()+t.slice(1),!chat&&t===tab?'active':'',t)).join('');
 $('page').scrollTop=chat?$('page').scrollHeight:reset?0:prev;
 $('phone').classList.toggle('writing',chat);$('phone').classList.toggle('pending',!chat&&!!visibleTurns().length);resizeDraft();
 $('scope').textContent=demo?'Sample diary with example meals and weigh-ins.':'Your diary. Changes stay in this browser.';
 $('mode').textContent=demo?'Switch to my diary':'Switch to sample diary';$('reset').hidden=!demo
}
function go(t,d){
 if(d&&day!==d){day=d;choice=null;undo=null}
 closeSheet();chat=false;tab=t;render(true)
}
function changeMode(){
 discardTurns();if(!pcRemembered)disconnectRaia();
 demo=!demo;localStorage.setItem('portion-mode',demo?'demo':'empty');undo=null;choice=null;load();go('diary',today());if(!demo&&!hasPlan(s.profile))setup()
}
function setup(){
 const p=s.profile,w=weight();
 sheet('Your daily plan',`${targetsEditor(p)}
 <div class="grid">${field('Weight · lb','weight',w)}${field('Height · cm','height',p.height)}</div>
 <details ${p.goal?'open':''}><summary>Set a weight loss goal</summary><div class="stack"><div class="grid">${field('Goal · lb','goal',p.goal)}${field('Target date','end',p.end,'date','min="'+E.shift(today(),1)+'"')}</div>
 <label class="row"><input type="checkbox" id="adult" ${p.adult?'checked':''}>For weight loss, I’m 20 or older and not pregnant or breastfeeding.</label></div></details>
 <div class="card" id="calc"></div>
 <details id="macroBox"><summary>Macro targets</summary><div class="grid three">${['protein','carbs','fat'].map(k=>field(k[0].toUpperCase()+k.slice(1)+' · g',k,p[k])).join('')}</div>
 </details><small>Estimates only. Day-type and fixed targets already include your planned deficit. A goal only adjusts the two TDEE modes.</small>
 ${btn('savePlan','Save plan','primary')}${!hasPlan(p)?btn('close','Skip for now'):''}`);
 $('sheet').oninput=calc;calc()
}
function profile(){
 return {mode:val("planMode"),targets:readTargets(),credit:read("credit"),tdee:read('tdee'),height:read('height')||undefined,goal:read('goal')||undefined,end:val('end'),adult:$('adult').checked,protein:read('protein')||undefined,carbs:read('carbs')||undefined,fat:read('fat')||undefined}
}
function calc(){
 if(!$('calc'))return;const p=profile(),w=read('weight'),x=T.budget(s,today(),{profile:p,weight:w||undefined});drawTargets(p);
 $('calc').innerHTML=`<h3>${x.target?num(x.target)+' kcal / day':'Set your TDEE'}</h3><p class="hint">${x.note} ${x.limited&&x.eta?'Estimated date: '+short(x.eta,{month:'short',day:'numeric',year:'numeric'})+'.':''}</p>`
}
function savePlan(){
 const p=profile(),w=read('weight');
 if(['fixed','variable'].includes(p.mode)&&!validTargets(p.targets))return toast('Check the calories and grams for each day.');
 if(!['fixed','variable'].includes(p.mode)&&!(p.tdee>=1000&&p.tdee<=9000))return toast('Check your daily maintenance calories.');
 if((w&&(w<50||w>1400))||(p.height&&(p.height<100||p.height>250)))return toast('Check your weight in lb and height in cm.');
 if((p.goal||p.end)&&(!w||!p.height||!p.goal||!p.end||p.end<=today()||p.goal<50||!p.adult))return toast('For a goal, complete weight, height, a future date and eligibility.');
 if(p.goal>w)return toast('Choose a weight-loss goal or leave both goal fields empty.');
 if(p.goal&&p.goal*.45359237/(p.height/100)**2<18.5)return toast('That goal is below the adult BMI range used here. Review it with a clinician.');
 if([p.protein,p.carbs,p.fat].some(v=>v&&(v<=0||v>1200)))return toast('Check your macro targets.');
 commit(()=>{T.saveProfile(s,p,today());if(w&&w!==weight())putWeight(w,today())},'Plan saved')
}
function weigh(d){
 d=d||today();sheet('Weigh in',`<p class="hint">${short(d,{weekday:'long',month:'long',day:'numeric'})} · You can update a previous entry.</p>${timeInput('weightAt',s.weightTimes[d]?.at||(d===today()?T.clock():''))}${field('Body weight · lb','lb',s.weights[d]||'','number','placeholder="'+(weight()||'Current weight')+'"')}${btn('saveWeight','Save weight','primary',d)}${(E.needsCheck(s,today())||s.resume===today())?btn('skip','Skip this check-in'):''}`)
}
function logWeight(w,d=today()){
 if(!(w>=50&&w<=1400))return toast('Check your weight in pounds.');
 if(d===today()&&val('weightAt')>T.clock())return toast('That time is in the future.');
 commit(()=>putWeight(w,d,val('weightAt')),'Saved '+dec(w)+' lb')
}
function showBreak(){
 sheet('Travel & breaks',`<p class="hint">Pause today’s food log. On your return, Portion will ask for a weigh-in. You’ll also get an in-app check-in after three days without logging.</p>
 ${field('Resume on','resumeDate',s.resume>today()?s.resume:E.shift(today(),7),'date','min="'+E.shift(today(),1)+'"')}
 ${btn('saveBreak',s.resume>today()?'Change date':'Pause logging','primary')}${s.resume?btn('resume','Resume now','soft'):''}`)
}
function pause(until){
 if(!until||until<=today())return toast('Choose a future return date.');
 day=today();chat=false;tab='diary';commit(()=>{s.resume=until;delete s.skip},'Paused until '+short(until))
}
function addItems(items,msg,said=''){
 if(onBreak())return showBreak();
 if(!items.length||!items.every(E.valid))return toast('Check each food and amount.');
 const moment=foodMoment;foodMoment=null;
 const k=num(E.sum(items).k);
 tab='diary';choice=null;
 commit(()=>{putFood(items,day,moment?.time,moment?.period);if(said)record(said,'Logged '+items.map(x=>dec(x.g)+' g '+x.name).join(', ')+'. '+k+' kcal. '+balance())},msg||'Logged '+k+' kcal · '+short(day))
}
function editFood(x,mode='new',i=null){
 edit={x,mode,i};let known=!!x.items;
 const convert=!known&&(!x.source||['Manual','Label','USDA FoodData Central','Open Food Facts'].includes(x.source));
 sheet(mode==='entry'?'Edit food':mode==='ingredient'?'Ingredient':'Check food',`
 ${photo?'<img id="previewPhoto" alt="Selected food" src="'+photo+'">':''}
 ${mode==='entry'?eventFields(x):''}${field('Food','foodname',x.name,'text','maxlength="90" placeholder="Name this food"')}
 <div class="grid">${field('Nutrition per · g','base',x.g==null?'':dec(x.g),'number',known?'readonly':'')}${field('Amount · g','grams',x.g==null?'':dec(x.g))}</div>
 ${convert?'<label class="row"><input id="converted" type="checkbox">I weighed it cooked but the label is for uncooked food</label><div class="stack" id="conversion" hidden><p class="hint">Weigh the full batch before and after cooking. Enter cooked grams eaten under Amount. Include oils separately.</p><div class="grid">'+field('Full batch raw · g','before')+field('Full batch cooked · g','after')+'</div></div>':''}
 <div class="grid">${['Calories · kcal','Protein · g','Carbs · g','Fat · g'].map((label,j)=>{let k=E.keys[j];return field(label,k,x[k]==null?'':dec(x[k]),'number',known?'readonly':'')}).join('')}</div>
 <div class="card"><h3 id="portionK"></h3><small>${esc(x.source||'Manual')} ${esc(x.state)} ${esc(x.code)} · Verify portions and macros.</small></div>
 ${x.evidence?'<div class="hint">'+researchText(x.evidence)+'</div>':''}
 ${known?x.items.map(z=>`<small>${esc(z.name)} · ${dec(z.g)} g in full batch</small>`).join(''):''}
 ${btn('confirmFood',mode==='entry'||mode==='review'?'Save changes':mode==='ingredient'?'Add ingredient':'Log food','primary')}
 ${mode==='entry'?btn('remove','Remove from diary','danger',i):''}${mode==='review'?btn('dropReview','Remove item','soft',i):''}`);
 if(convert&&/\bcooked\b/i.test(photoDescription))$('converted').checked=true;
 $('sheet').oninput=()=>{if(!$('portionK'))return;
 if(convert)$('conversion').hidden=!$('converted').checked;
 const base=$('converted')?.checked?E.effectiveBase(read('base'),read('before'),read('after')):read('base');
 $('portionK').textContent=base>0&&read('grams')>0?num(read('k')*read('grams')/base)+' kcal for this amount':$('converted')?.checked?'Enter both batch weights to convert.':'Enter a serving and amount'};$('sheet').oninput()
}
function confirmFood(){
 const {mode,i,x}=edit;
 if(!val('foodname')||read('base')<=0||read('grams')<=0||E.keys.some(k=>val(k)===''))return toast('Fill in the name, grams and four nutrition values.');
 let b={...x,name:val('foodname'),g:read('base'),source:x.source||'Manual'};
 E.keys.forEach(k=>b[k]=read(k)===dec(x[k])?x[k]:read(k));
 if(read('base')===dec(x.g))b.g=x.g;
 if(!E.valid(b)||b.k/b.g>10||E.keys.slice(1).some(k=>b[k]>b.g*1.1))return toast('Check the label values per serving.');
 if($('converted')?.checked){
   b.g=E.effectiveBase(b.g,read('before'),read('after'));if(!b.g)return toast('Enter the full raw and cooked batch weights.');
   b.state='cooked';b.source+=' · batch conversion'
 }
 const item=E.scale(b,read('grams'));if(!E.valid(item))return toast('Invalid portion.');
 if(mode==='entry'){
  const dest=val('eventDay'),at=val('eventTime');
  if(!T.validDate(dest)||dest>today()||dest===today()&&at>T.clock()||at&&!T.validTime(at))return toast('Choose a valid past date and time.');
  return commit(()=>{
   if(at||x.at||dest!==day){item.at=at;item.time=T.display(at);item.zone=dest===day&&at===x.at?x.zone:T.zone()}
   if(dest===day)s.foods[day][i]=item;
   else{s.foods[day].splice(i,1);(s.foods[dest]??=[]).push(item);day=dest;s.last=Object.keys(s.foods).filter(d=>foods(d).length).sort().at(-1)}
  },'Food updated')
 }
 if(mode==='review'&&edit.proposal){const {r,text,job}=edit.proposal;r.foods[i]=item;if(job)job.warning='';return finishIngredient(r,text,job)}
 if(mode==='review'){review[i]=item;return showReview()}
 if(mode==='ingredient'){if(i==null)meal.items.push(item);else meal.items[i]=item;return buildView()}
 addItems([item])
}
function showReview(items=review,note='Tap a row to correct its weight or nutrition.'){
 review=items;
 if(!review.length)return closeSheet();
 sheet('Review foods',`<p class="hint">${esc(note)}</p><div>${items.map((x,i)=>foodRow(x,i,'fix')).join('')}</div>
 <small>${macros(E.sum(items))}</small>${btn('logReview','Log '+num(E.sum(items).k)+' kcal','primary')}${btn('build','Save as meal','soft','review')}`)
}
function pickMeal(){
 const log=foods(),last=log.at(-1)?.time;
 if(!log.length)return build();
 sheet('Save as a meal',`<p class="hint">Choose the foods that belong together.</p>
 <div>${log.map((x,i)=>`<label class="row pick">${foodIcon(x)}<span class="grow"><strong>${esc(x.name)}</strong><small>${dec(x.g)} g ${x.time?' · '+esc(x.time):''}</small></span><input type="checkbox" value="${i}" ${i===log.length-1||(last&&x.time===last)?'checked':''}></label>`).join('')}</div>
 ${btn('makeSelection','Continue','primary')}`)
}
function makeSelection(){
 const selected=Array.from($('sheet').querySelectorAll('.pick input:checked'),b=>foods()[+b.value]);
 if(!selected.length)return toast('Select at least one food.');
 build('selection',selected)
}
function build(source,selected=[]){
 const items=source==='day'?foods():source==='review'?review:selected;
 meal={name:'',items:items.map(x=>{let {time,items,yieldG,...food}=x;return food}),yieldG:'',portion:''};buildView()
}
function captureMeal(){
 if(!$('batchName'))return;
 Object.assign(meal,{name:val('batchName'),yieldG:val('yieldG'),portion:val('serving')})
}
function buildView(){
 const total=E.sum(meal.items),g=dec(meal.items.reduce((n,x)=>n+x.g,0));
 sheet('Create a meal',`${field('Name','batchName',meal.name,'text','placeholder="Chicken rice bowl" maxlength="60"')}
 <div>${meal.items.map((x,i)=>`<div class="row">${foodRow(x,i,'modifyIngredient')}${ib('dropIngredient','close','Remove '+x.name,i)}</div>`).join('')}</div>
 ${field('Add ingredients by message','batchAsk','','text','placeholder="180g cooked chicken, 8g oil" maxlength="500"')}
 <div class="grid">${btn('parseBatch','Add foods','soft')}${btn('labelIngredient','Scan label','soft')}</div>
 ${recent().length?btn('pickIngredient','Choose from recent foods'):''}
 ${btn('manualIngredient','Enter an ingredient manually')}<small>Enter the finished batch weight if cooking changed it. The total calories stay the same.</small>
 <div class="grid">${field('Finished batch · g','yieldG',meal.yieldG,'number','placeholder="'+g+'"')}${field('One serving · g','serving',meal.portion,'number','placeholder="Full batch"')}</div>
 <div class="card"><h3>${num(total.k)} kcal in batch</h3><small id="batchCalc"></small></div>
 ${btn('saveMeal','Save meal','primary')}${btn('saveServe','Save & log a serving','soft')}`);
 $('sheet').oninput=()=>{if($('batchCalc')){const y=read('yieldG')||g,p=read('serving')||y;$('batchCalc').textContent=y?num(total.k*p/y)+' kcal per serving · '+dec(y/p)+' servings':'Add ingredients above.'}};$('sheet').oninput()
}
function saveMeal(log){
 captureMeal();const y=+meal.yieldG||meal.items.reduce((a,x)=>a+x.g,0),portion=+meal.portion||y;
 if(!meal.name||!meal.items.length||y<=0||y>50000||portion<=0||portion>y)return toast('Check name, ingredients and weights. A serving must fit in the batch.');
 if(s.meals.some(x=>x.name.toLowerCase()===meal.name.toLowerCase()))return toast('A meal already has that name.');
 if(log&&onBreak())return showBreak();
 const m={...meal,yieldG:y,portion},x=E.recipe(m.name,m.items,y,portion);
 if(!E.valid(x))return toast('Check meal values.');
 commit(()=>{s.meals.unshift(m);if(log)putFood([x],day)},log?'Saved and logged '+num(x.k)+' kcal':'Saved '+m.name)
}
function serve(i){
 const m=s.meals[i],t=E.sum(m.items);
 sheet(m.name,`${m.evidence?'<div class="hint">'+researchText(m.evidence)+'</div>':''}<small>Batch · ${dec(m.yieldG)} g · ${num(t.k)} kcal</small><div>${m.items.map(x=>`<p class="hint">${esc(x.name)} · ${dec(x.g)} g ${esc(x.state)}</p>`).join('')}</div>
 <div class="grid">${field('Servings','servings',1)}${field('Weight · g','serveG',dec(m.portion))}</div><div class="card" id="preview"></div>
 ${btn('eatMeal','Log for '+(day===today()?'today':short(day)),'primary',i)}
 ${btn('copyMeal','Use as a new recipe','soft',i)}${btn('deleteMeal','Remove saved meal','flat negative',i)}`);
 $('sheet').oninput=e=>{
  if(!$('serveG'))return;
  if(e?.target.id==='servings')$('serveG').value=dec(read('servings')*m.portion);
  else if(e)$('servings').value=Math.round(read('serveG')/m.portion*100)/100;
  const x=E.recipe(m.name,m.items,m.yieldG,read('serveG'));$('preview').innerHTML=`<h2>${num(x.k)} kcal</h2><small>${macros(x)}</small>`
 };$('sheet').oninput()
}
