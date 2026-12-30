'use strict';
// Local calendar dates are diary keys. UTC instants record when an entry was made.
const Training=(()=>{
const eng=typeof Engine==='undefined'?require('./engine.js'):Engine;
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'Local';
const pad=n=>String(n).padStart(2,'0');
const clock=(now=new Date())=>pad(now.getHours())+':'+pad(now.getMinutes());
const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&eng.shift(d,0)===d;
const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const display=t=>validTime(t)?((+t.slice(0,2)%12)||12)+t.slice(2)+(+t.slice(0,2)>=12?' PM':' AM'):'';
const stamp=()=>({loggedAt:new Date().toISOString(),zone:zone()});
const templates=()=>({Rest:[2050,170,185,70],Lifting:[2210,170,225,70],BJJ:[2390,170,270,70],Both:[2630,170,330,70],Fixed:[2510,170,300,70]});
const label=k=>({Both:'BJJ + lifting',Fixed:'Every day',Rest:'Rest day',BJJ:'BJJ day',Lifting:'Lifting day'})[k]||k;
const kinds=['BJJ','Lifting'];
const intensity=['light','moderate','hard'];
function migrate(s){
 s.sessions??={};s.work??={};s.plans??={};s.weightTimes??={};
 for(const [d,values] of Object.entries(s.work)){
  if(!s.sessions[d])s.sessions[d]=values.filter(k=>kinds.includes(k)).map(kind=>({kind,date:d,status:'done',legacy:true}))
 }
 // Keep historical targets stable across both a version upgrade and local midnight.
 s.planningFrom??=eng.dateKey(new Date());
 s.version=2;return s
}
function sync(s,d,rest=false){
 const a=[...new Set((s.sessions[d]||[]).filter(x=>x.status==='done').map(x=>x.kind))];
 s.work[d]=a.length?a:rest&&!s.sessions[d]?.length?['Rest']:[]
}
function bucket(xs){
 const done=kinds.filter(k=>xs.some(x=>x.kind===k));
 return done.length===2?'Both':done[0]||'Rest'
}
function trend(s,d){
 const week=i=>{const a=Array.from({length:7},(_,j)=>s.weights[eng.shift(d,-i*7-j)]).filter(x=>x>0);
 return {n:a.length,avg:a.length?a.reduce((a,b)=>a+b,0)/a.length:null}};
 const weeks=[week(0),week(1),week(2)];
 return {weeks,loss:weeks.every(x=>x.n>=3)?(weeks[2].avg-weeks[0].avg)/2:null}
}
function profileAt(s,d){
 const key=eng.latest(s.plans||{},d);return key?s.plans[key]:s.profile
}
function saveProfile(s,p,d){
 s.plans??={};if(!Object.keys(s.plans).length&&s.profile.tdee)s.plans['1900-01-01']={...s.profile};
 s.plans[d]=p;s.profile=p
}
// Gross MET minus one resting MET. Values are rough proxies, especially for mixed classes.
function extra(x,lb){
 if(!x.minutes||!x.intensity||!lb||!['done','planned'].includes(x.status))return 0;
 const met=({BJJ:[5.3,7.8,10.3],Lifting:[3.5,5,6]})[x.kind]?.[intensity.indexOf(x.intensity)];
 return met?Math.round((met-1)*lb*.45359237*x.minutes/60):0
}
function budget(s,d,options={}){
 const p=options.profile||profileAt(s,d),mode=p.mode||'tdee',xs=options.sessions||s.sessions?.[d]||[];
 const tr=trend(s,d),w=options.weight??(tr.weeks[0].n>=3?tr.weeks[0].avg:s.weights[eng.latest(s.weights,d)]);
 // Plan the intake ahead. Completed history always comes from the original sessions.
 const includePlans=d>=(s.planningFrom||eng.dateKey(options.now||new Date()));
 const active=xs.filter(x=>x.status==='done'||includePlans&&x.status==='planned');
 const b=bucket(active);
 const base={mode,bucket:b,weight:w,protein:p.protein,carbs:p.carbs,fat:p.fat,extra:0};
 if(mode==='variable'||mode==='fixed'){
  const key=mode==='fixed'?'Fixed':b;
  const [target,protein,carbs,fat]=p.targets?.[key]||templates()[key];
  return {...base,target,protein,carbs,fat,note:mode==='fixed'?'Same target every day.':label(key)+' target.'+(active.some(x=>x.status==='planned')?' Includes planned training.':'')}
 }
 const result=eng.plan(p,w,d),net=active.reduce((n,x)=>n+extra(x,w),0);
 const credit=mode==='adaptive'&&result.target?Math.min(600,Math.round(net*(p.credit??50)/100)):0;
 const note=mode==='adaptive'?(!w?'Add a weigh-in to estimate training. ':active.some(x=>!x.minutes||!x.intensity)?'Enter duration and effort to include each workout. ':'')+result.note.replace('Maintenance includes your usual activity.','Rest-day maintenance.') :result.note;
 return {...base,...result,note,net,extra:credit,target:result.target+credit,carbs:p.carbs?Math.round(p.carbs+credit/4):undefined}
}
function mealSlots(p){
 const shares=[[10,30,0],[40,80,15],[40,70,20],[30,40,10],[50,80,25]];
 const times=['05:45','08:00','12:00','16:00','19:00'];
 const names=['Pre-BJJ','Breakfast','Lunch','Snack','Dinner'];
 const totals=[p.protein,p.carbs,p.fat],sums=[170,300,70],allocated=[0,0,0];
 if(totals.some(v=>!v))return [];
 return shares.map((row,i)=>{
  const grams=row.map((n,j)=>{const g=i===4?totals[j]-allocated[j]:Math.round(n*totals[j]/sums[j]);allocated[j]+=g;return g});
  return {time:times[i],name:names[i],grams}
 })
}
function validSession(x,now=new Date()){
 const d=eng.dateKey(now);
 if(!x||!kinds.includes(x.kind)||!['planned','done'].includes(x.status)||!validDate(x.date))return false;
 if(x.time&&(!validTime(x.time)||clock(new Date(x.date+'T'+x.time))!==x.time))return false;
 if(x.minutes!=null&&(!Number.isInteger(x.minutes)||x.minutes<1||x.minutes>360))return false;
 if(x.intensity&&!intensity.includes(x.intensity))return false;
 if(x.status==='done'&&(x.date>d||x.date===d&&x.time>clock(now)))return false;
 return true
}
function when(text,selected,now=new Date()){
 let t=text.toLowerCase().replace(/[’]/g,"'").trim(),d=selected,time='',period='',explicit=false;
 const today=eng.dateKey(now);
 let dates=t.match(/\b(?:\d{4}-\d\d-\d\d|yesterday|tomorrow|today|last night|(?:last |next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/g)||[];
 if(dates.length>1)return {error:'Use one date per entry.'};
 const key=dates[0];
 if(key){
  explicit=true;t=t.replace(key,' ');
  if(key==='yesterday'||key==='last night'){d=eng.shift(today,-1);if(key==='last night')period='evening'}
  else if(key==='today')d=today;
  else if(key==='tomorrow')d=eng.shift(today,1);
  else if(/^\d/.test(key))d=key;
  else{
   let n=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(key.split(' ').at(-1))-now.getDay();
   if(key.startsWith('next ')){if(n<=0)n+=7}else if(n>0||(!n&&key.startsWith('last ')))n-=7;
   d=eng.shift(today,n)
  }
 }
 const part=t.match(/\b(?:(?:this|in the|tomorrow|yesterday)\s+)?(morning|afternoon|evening|tonight|noon|midnight)\b/);
 if(part){
  t=t.replace(part[0],' ');period=part[1]==='tonight'?'evening':part[1];
  if(!explicit&&/this |tonight/.test(part[0]))d=today;
  if(period==='noon'||period==='midnight')time=period==='noon'?'12:00':'00:00'
 }
 const tm=t.match(/\b(?:at\s+)?(\d{1,2})(?::(\d\d)\s*(am|pm)?|\s*(am|pm))\b/);
 if(tm){
  const ampm=tm[3]||tm[4];let h=+tm[1];
  if(ampm&&(h<1||h>12))return {error:'Check AM or PM.'};
  if(ampm)h=h%12+(ampm==='pm'?12:0);
  else if(h<12&&['evening','afternoon'].includes(period))h+=12;
  time=pad(h)+':'+(tm[2]||'00');t=t.replace(tm[0],' ')
 }
 if(!validDate(d)||time&&(!validTime(time)||clock(new Date(d+'T'+time))!==time))return {error:'Check that local date and time.'};
 return {date:d,time,period,explicit,text:t.replace(/^\s*(?:on\s+|at\s+)?[,:\s]*/,'').replace(/\s+/g,' ').trim(),future:d>today||d===today&&!!time&&time>clock(now)}
}
function workout(text,selected,now=new Date()){
 const z=when(text,selected,now);if(z.error)return z;
 const t=z.text;
 const kind=/\b(bjj+j*|jiu[\s-]?jitsu|rolled|rolling|grappling)\b/.test(t)?'BJJ':/\b(lift(?:ed|ing)?|weights|weight[\s-]?lifting|strength training)\b/.test(t)?'Lifting':'';
 if(!kind)return null;
 const hr=t.match(/(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b/),m=t.match(/(\d+)\s*(?:m|mins?|minutes?)\b/);
 const mins=hr||m?Math.round(+(hr?.[1]||0)*60+ +(m?.[1]||0)):undefined;
 const effort=/\b(hard|intense|intensely|vigorous|heavy|tough)\b/.test(t)?'hard':/\b(easy|light|slow|drilling)\b/.test(t)?'light':/\b(moderate|normal|medium)\b/.test(t)?'moderate':'';
 const past=/\b(did|trained|finished|completed|lifted|rolled|went|done)\b/.test(t);
 const plan=/\b(will|plan|planning|planned|might|going to|intend|later|i'll|gonna|tomorrow)\b/.test(text.toLowerCase().replace(/’/g,"'"))||!past&&(z.future||/\btonight\b/.test(text.toLowerCase())||/\b(?:i'?m|i am) (lifting|training|doing bjj)\b/.test(t));
 const x={kind,date:z.date,time:z.time,period:z.period,minutes:mins,intensity:effort,status:plan?'planned':'done'};
 return validSession(x,now)?x:{error:'Check the time and duration. Future sessions must be planned.'}
}
return {clock,display,zone,stamp,mealSlots,templates,label,kinds,intensity,validDate,validTime,validSession,when,workout,extra,migrate,sync,trend,budget,profileAt,saveProfile}
})();
if(typeof module!=='undefined')module.exports=Training;
