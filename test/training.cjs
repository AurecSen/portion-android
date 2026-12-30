const assert=require('node:assert/strict'),test=require('node:test');
const T=require('../web/training.js'),E=require('../web/engine.js');
const d='2027-03-15',now=new Date(d+'T11:12:00');
const make=()=>T.migrate({profile:{mode:'variable',targets:T.templates()},work:{},weights:{[d]:180}});
test('Timed meal examples preserve each plan’s daily grams',()=>{
 for(const [key,[,protein,carbs,fat]] of Object.entries(T.templates())){
  const slots=T.mealSlots({protein,carbs,fat});
  assert.deepEqual([0,1,2].map(i=>slots.reduce((s,x)=>s+x.grams[i],0)),[protein,carbs,fat]);
  if(key==='Fixed'){assert.deepEqual(slots[0].grams,[10,30,0]);assert.deepEqual(slots[4].grams,[50,80,25])}
 }
});
test('All four targets match the plan and exercise is counted only once',()=>{
 const s=make();
 for(const [k,types,expected] of [['Rest',[],[2050,170,185,70]],['Lifting',['Lifting'],[2210,170,225,70]],['BJJ',['BJJ'],[2390,170,270,70]],['Both',['Lifting','BJJ','BJJ'],[2630,170,330,70]]]){
  s.sessions[d]=types.map(kind=>({kind,status:'done',minutes:90,intensity:'hard'}));
  s.sessions[d].push({kind:'Lifting',status:'planned',minutes:45});
  s.planningFrom='2027-03-16';const b=T.budget(s,d);assert.equal(b.bucket,k);assert.deepEqual([b.target,b.protein,b.carbs,b.fat],expected);assert.equal(b.extra,0)
 }
 s.profile.mode='fixed';assert.equal(T.budget(s,d).target,2510);assert.equal(T.budget(s,d).carbs,300)
});
test('Adaptive net exercise credit is capped. An activity-inclusive TDEE never gets extra calories.',()=>{
 const s=make();s.profile={mode:'adaptive',tdee:2300,credit:50,carbs:200};
 const x={date:d,kind:'BJJ',intensity:'light',minutes:60,status:'done'};
 s.sessions[d]=[x];const a=T.budget(s,d);
 assert.equal(a.target,2476);assert.equal(a.carbs,244);
 x.intensity='hard';assert.ok(T.budget(s,d).target>a.target);
 x.minutes=240;assert.equal(T.budget(s,d).target,2900);s.profile.mode='tdee';assert.equal(T.budget(s,d).target,2300)
});
test('Earlier local calendar dates, plans, and invalid future completions',()=>{
 assert.equal(T.when('yesterday at 10:35 pm',d,now).date,'2027-03-14');
 assert.equal(T.when('yesterday at 10:35 pm',d,now).time,'22:35');
 assert.equal(T.when('I ate 2 eggs at midnight',d,now).time,'00:00');
 assert.equal(T.when('last night',d,now).date,'2027-03-14');
 assert.equal(T.when('2027-02-29',d,now).error!==undefined,true);
 assert.equal(T.when('last Friday',d,now).date,'2027-03-12');
 assert.equal(T.workout('I did BJJ yesterday at 6:30 AM for 90 minutes',d,now).minutes,90);
 assert.equal(T.workout('I’m lifting tonight',d,now).status,'planned');
 assert.equal(T.workout('I did BJJ today at 8 pm',d,now).error!==undefined,true);
 assert.equal(T.workout('BJJ tomorrow at 6:30 am',d,now).date,'2027-03-16')
});
test('Calendar rollover and travel preserve original local dates and handle daylight saving gaps',()=>{
 const tz=process.env.TZ;
 try{
  process.env.TZ='America/Chicago';
  const dt=new Date('2027-03-15T03:30:00Z'),x=T.when('today',d,dt);
  assert.equal(x.date,'2027-03-14');assert.equal(E.days('2027-03-14',d),1);
  assert.ok(T.when('2027-03-14 at 2:30 am',d,dt).error);
  process.env.TZ='Europe/London';
  assert.equal(T.when('today',d,dt).date,d);assert.equal(x.date,'2027-03-14');
  assert.equal(T.when('yesterday',d,new Date('2027-01-01T00:01')).date,'2026-12-31')
 }finally{if(tz)process.env.TZ=tz;else delete process.env.TZ}
});
test('A version 1 log stays usable with dated plan revisions',()=>{
 const s=T.migrate({work:{[d]:['BJJ']},profile:{tdee:2420},weights:{}});assert.equal(s.sessions[d][0].legacy,true);
 T.saveProfile(s,{mode:'fixed',targets:T.templates()},E.shift(d,1));assert.equal(T.budget(s,d).target,2420);assert.equal(T.budget(s,E.shift(d,1)).target,2510)
});
test('Weight trend excludes gaps and future weigh-ins',()=>{
 const s=make();s.weights={};for(let n=0;n<21;n++)s.weights[E.shift(d,-n)]=170+Math.floor(n/7);
 s.weights[E.shift(d,1)]=270;assert.equal(T.trend(s,d).loss,1);
 for(let n=7;n<14;n++)delete s.weights[E.shift(d,-n)];assert.equal(T.trend(s,d).loss,null)
});
