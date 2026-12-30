'use strict';
const T=Training, hasPlan=p=>!!(p.tdee||p.mode==='variable'||p.mode==='fixed');
const sessions=(d=day)=>s.sessions[d]||[];
const modes={variable:'Training days',fixed:'Same every day',adaptive:'Rest TDEE + exercise',tdee:'TDEE includes exercise'};
const selector=(label,id,items,key)=>`<label>${label}<select id="${id}">${Object.entries(items).map(([k,v])=>`<option value="${esc(k)}" ${k===key?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
const timeLabel=x=>T.display(x.time)||x.period||'';
const detail=x=>[timeLabel(x),x.minutes&&x.minutes+' min',x.intensity,x.zone&&x.zone!==T.zone()?x.zone:''].filter(Boolean).join(' · ');
function trainingSummary(d=day){
 const xs=sessions(d),p=currentPlan(d),upcoming=xs.some(x=>x.status==='planned');
 const without=upcoming&&d>=s.planningFrom?T.budget(s,d,{sessions:xs.filter(x=>x.status==='done')}):null;
 const description=p.mode==='variable'?T.label(p.bucket):p.mode==='fixed'?'Fixed target':p.mode==='adaptive'?'Exercise +'+num(p.extra)+' kcal':'Activity in TDEE';
 return `<div class="training">${['BJJ','Lifting','Rest'].map((a,i)=>`<button data-go="training" data-value="${a}" aria-pressed="${a==='Rest'?!xs.length&&s.work[d]?.includes(a)===true:xs.some(x=>x.kind===a&&(x.status==='done'||d>=s.planningFrom))}">${icon(['gi','lift','rest'][i],19)}${a}</button>`).join('')}</div>
 <div class="sessionList">${xs.map((x,i)=>sessionRow(x,i,d)).join('')}</div>
 ${btn('budget',esc(description)+(without?.target&&without.target!==p.target?' · '+num(without.target)+' kcal if skipped':'')+icon('right',15),'planLink')}
 ${d===today()?Object.keys(s.sessions).filter(k=>k>E.shift(d,1)&&s.sessions[k]?.some(x=>x.status==='planned')).sort().map(k=>btn('openPlans',short(k)+' · Upcoming training'+icon('right',15),'planLink',k)).join(''):''}
 ${d===today()?sessions(E.shift(d,1)).filter(x=>x.status==='planned').map(x=>btn('tomorrow','Tomorrow · '+x.kind+' '+timeLabel(x)+icon('right',15),'planLink')).join(''):''}`
}
function sessionRow(x,i,d){
 const planned=x.status==='planned',status=planned?d<today()?'Unconfirmed':'Planned':'Done';
 const info=btn('session',`<span class="grow">${x.kind} · ${status}<small>${esc(detail(x)||(planned?'Edit details':'Add time and effort'))}</small></span>${planned?'':icon('edit',16)}`,'sessionRow',i);
 if(!planned)return info;
 return `<div class="plannedRow">${info}${btn('skipSession','Skip','flat',i,'Skip '+x.kind)}${btn('finishSession','Done','soft',i,'Complete '+x.kind)}</div>`
}
function resolveSession(d,index,done,text=''){
 const xs=sessions(d),x=xs[index];
 if(!x||x.status!=='planned'||done&&d>today())return;
 const msg=x.kind+(done?' completed':' skipped')+' · '+short(d);
 commit(()=>{
  if(done){
   const early=d===today()&&x.time>T.clock();
   xs[index]={...x,...T.stamp(),status:'done',time:early?'':x.time,period:early?'':x.period}
  }else xs.splice(index,1);
  T.sync(s,d);
  if(text){chat=true;record(text,msg+'.'+(d===day?' '+balance():''))}
 },msg)
}
function timeInput(id,value=''){return field('Local time',id,value,'time')}
function eventFields(x,d=day){
 return `<div class="grid">${field('Diary date','eventDay',d,'date','max="'+today()+'"')}${timeInput('eventTime',x.at||T.validTime(x.time)&&x.time||'')}</div>`
}
function showSession(kind,i=-1,d=day){
 const x=sessions(d)[i]||{kind,status:d>today()?'planned':'done'};
 sheet(kind,`${selector('Status','status',{done:'Completed',planned:'Planned'},x.status)}
 <div class="grid">${field('Workout date','sessionDay',d,'date')}${timeInput('sessionTime',x.time)}</div>
 <div class="grid">${field('Minutes','minutes',x.minutes||'','number','max="360" placeholder="Optional"')}${selector('Effort','effort',{'':'Unspecified',light:'Light',moderate:'Moderate',hard:'Hard'},x.intensity)}</div>
 <div class="card" id="impact"></div>
 <small>Use active minutes for mixed classes. ${esc(x.zone||T.zone())}${x.loggedAt?' · Logged '+new Date(x.loggedAt).toLocaleString():''}</small>
 ${btn('commitSession',i<0?'Save session':'Save changes','primary')}
 ${i>=0?btn('removeSession','Remove session','danger'):''}`);
 const readSession=()=>({kind,date:val('sessionDay'),time:val('sessionTime'),period:val('sessionTime')?'':x.period,status:val('status'),minutes:val('minutes')?read('minutes'):undefined,intensity:val('effort')});
 const refresh=()=>{
  if(!$('impact'))return;
  const y=readSession();
  if(y.date>today()||y.date===today()&&y.time>T.clock())$('status').value=y.status='planned';
  if(!T.validSession(y)){$('impact').textContent='Check the date, start time and minutes. Future workouts must be planned.';return}
  const xs=sessions(y.date).filter((z,j)=>d!==y.date||j!==i),p=T.budget(s,y.date,{sessions:[...xs,y]});
  $('impact').innerHTML=`<h3>${p.target?num(p.target)+' kcal':'No target yet'}</h3><small>${y.status==='planned'&&y.date<s.planningFrom?'Past plans only count once marked done.':esc(p.note)} ${p.carbs?num(p.carbs)+' g carbs.':''}</small>`
 };
 $('sheet').oninput=refresh;refresh();
 actions.commitSession=()=>{
  const y=readSession();if(!T.validSession(y))return toast('Check the date, status, time and minutes.');
  const orig=sessions(d)[i];
  if(sessions(y.date).some(z=>z!==orig&&z.kind===kind&&z.time===y.time&&z.status===y.status))return toast('Already logged. Give the second session a different time.');
  commit(()=>{
   if(orig){s.sessions[d].splice(i,1);T.sync(s,d)}
   const meta=orig?{loggedAt:orig.loggedAt||new Date().toISOString(),zone:orig.time===y.time&&y.date===d&&orig.zone||T.zone(),editedAt:new Date().toISOString()}:T.stamp();
   (s.sessions[y.date]??=[]).push({...y,...meta});T.sync(s,y.date,s.work[y.date]?.includes('Rest'));
   if(y.date<=today())day=y.date
  },kind+(y.status==='planned'?' planned':' saved')+' · '+short(y.date))
 };
 actions.removeSession=()=>commit(()=>{s.sessions[d].splice(i,1);T.sync(s,d)},'Session removed')
}
function training(t){
 if(t==='Rest'){
  if(s.work[day]?.includes('Rest'))return commit(()=>T.sync(s,day),'Rest cleared');
  if(sessions().length)return sheet('Switch to rest?',`<p>This removes all training for ${short(day)}, including planned workouts.</p>${btn('restDay','Mark rest day','primary')}${btn('close','Keep training','soft')}`);
  return markRest()
 }
 showSession(t,sessions().findIndex(x=>x.kind===t&&x.status==='planned'))
}
function markRest(){commit(()=>{s.sessions[day]=[];T.sync(s,day,true)},'Rest day saved')}
function targetsEditor(p){
 const values=p.targets||T.templates();
 return `${selector('Daily targets','planMode',modes,p.mode||(p.tdee?'tdee':'variable'))}
 <div id="tableEditor"><div class="targetGrid"><b>Day</b><b>kcal</b><b>P</b><b>C</b><b>F</b>
 ${Object.keys(T.templates()).map(k=>`<div class="targetLine" data-type="${k}"><b>${k==='Fixed'?'Daily':k}</b>${values[k].map((v,i)=>`<input aria-label="${T.label(k)} ${['calories','protein','carbs','fat'][i]}" id="${k}${i}" type="number" min="0" step="1" inputmode="numeric" value="${v}">`).join('')}</div>`).join('')}</div>
 <small>Protein, carbs and fat in grams. These are final intake targets. Both means BJJ and lifting.</small></div>
 <div id="baseEditor" class="stack"><p id="baseNote" class="hint"></p>
 ${field('Maintenance · kcal per day','tdee',p.tdee,'number','placeholder="Enter TDEE"')}
 <div id="creditBox">${selector('Share of estimated net exercise energy','credit',{'0':'0%','25':'25%','50':'50%','75':'75%','100':'100%'},String(p.credit??50))}<small>Adjusts carbs only, up to 600 kcal. An editable planning rule, not a measured burn.</small></div></div>`
}
function drawTargets(p){
 const manual=['variable','fixed'].includes(p.mode);
 $('baseEditor').hidden=manual;$('tableEditor').hidden=!manual;$('macroBox').hidden=manual;
 for(const r of document.querySelectorAll('.targetLine'))r.hidden=(r.dataset.type==='Fixed')!==(p.mode==='fixed');
 $('creditBox').hidden=p.mode!=='adaptive';
 $('baseNote').textContent=p.mode==='adaptive'?'Use rest-day maintenance without workouts. Training estimates need a weight, minutes and effort.':'Include usual training in maintenance. No additional workout calories.';
}
const readTargets=()=>Object.fromEntries(Object.keys(T.templates()).map(k=>[k,[0,1,2,3].map(i=>read(k+i))]));
const validTargets=targets=>Object.values(targets).every(([k,...macros])=>Number.isInteger(k)&&k>=1000&&k<=9000&&macros.every(x=>Number.isInteger(x)&&x>0&&x<=1200));
function trendSummary(){
 const {weeks,loss}=T.trend(s,today()),avg=weeks[0].avg,p=s.profile;
 const w=weeks[0].n>=3?avg:weight(),days=p.end?E.days(today(),p.end):0;
 const goal=w&&p.goal?`<p class="hint">${w<=p.goal?'At goal':num(Math.max(0,days))+' days · '+dec(w-p.goal)+' lb to go'}${days>0&&w>p.goal?' · '+dec((w-p.goal)*7/days)+' lb/week needed':''}</p>`:'';
 return `<div class="card stack"><div class="between"><h3>Weight trend</h3><small>7-day means</small></div>
 <div class="grid three">${weeks.map((x,i)=>`<div><small>${['This week','Previous','Two ago'][i]}</small><br><b>${x.avg?dec(x.avg)+' lb':'No data'}</b><br><small>${x.n} weigh-ins</small></div>`).join('')}</div>
 <p class="hint">${loss===null?'Log at least three weights in each of three weeks to see your pace.':dec(Math.abs(loss))+' lb/week '+(loss>=0?'lost':'gained')+' across the last three weeks.'}</p>${goal}</div>`
}
function dayGuide(b){
 const parts=T.mealSlots(b);if(!parts.length)return '';
 const current=day===today()?T.clock():'',i=current?parts.findIndex(x=>x.time>=current):-1;
 const rows=parts.map((x,j)=>'<div class="guideRow'+(j===i?' nextSlot':'')+'"><span>'+T.display(x.time)+'</span><b>'+x.name+'</b>'+x.grams.map(g=>'<span>'+g+'</span>').join('')+'</div>').join('');
 return '<details><summary>6:30 AM BJJ meal example</summary><p class="hint">Scaled to this day’s target grams. The highlighted meal is next on the local clock. This example adds nothing to the log.</p><div class="guideRow"><b>Time</b><b>Meal</b><b>P</b><b>C</b><b>F</b></div>'+rows+'</details>'
}
function balanceInfo(){
 const b=currentPlan(day),p=T.profileAt(s,day),xs=sessions();
 const without=day>=s.planningFrom&&xs.some(x=>x.status==='planned')?T.budget(s,day,{sessions:xs.filter(x=>x.status==='done')}):null;
 sheet('Daily balance',`<h4>${short(day)} · ${modes[b.mode]}</h4><p style="white-space:pre-line">${esc(balance())}</p><p class="hint">${esc(b.note)}</p>
 ${b.mode==='adaptive'?`<p>Base ${num(b.target-b.extra)} + training ${num(b.extra)} kcal</p><small>${num(b.net||0)} estimated net kcal × ${p.credit??50}%, capped at 600 kcal. Uses MET estimates and recent body weight.</small>`:''}
 ${without?.target&&without.target!==b.target?`<div class="card">If you skip planned training<br><b>${num(without.target)} kcal · ${num(without.target-E.sum(foods()).k)} remaining</b></div>`:''}
 ${dayGuide(b)}<small>${esc(T.zone())} · ${T.display(T.clock())} now</small>${btn('setup','Change targets','primary')}`)
}
