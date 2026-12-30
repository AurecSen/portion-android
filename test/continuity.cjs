const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(__dirname+'/../build/Portion-PC.html','utf8');
const T=require('../web/training.js');
function device(t){
 const disk={value:'',queue:new Map(),count:0,fail:false};
 const bridge={
  load:()=>disk.value, save:x=>!disk.fail&&!!(disk.value=x),
  keyStatus:()=>'yes',pending:()=>JSON.stringify([...disk.queue.keys()]),
  submit:job=>{const ticket='job'+(++disk.count);disk.queue.set(ticket,{job,status:'Sending…'});return ticket},
  forget:id=>disk.queue.delete(id),readTurn:id=>disk.queue.get(id).job,
  status:id=>disk.queue.get(id)?.status,result:id=>disk.queue.get(id)?.result
 };
 const launch=()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',url:'https://portion.test/',pretendToBeVisual:true,beforeParse(w){w.PortionDB=bridge}});
  const w=dom.window,d=w.document,click=a=>{const b=d.querySelector('button[data-go="'+a+'"]');assert.ok(b,a);b.click()};
  const send=m=>{d.getElementById('ask').value=m;d.getElementById('send').click()};
  t.after(()=>w.close());
  if(!JSON.parse(disk.value)?.profile?.mode)click('savePlan');
  return {w,d,click,send,data:()=>JSON.parse(disk.value)}
 };
 const ready=(id,reply)=>Object.assign(disk.queue.get(id),{status:'ready',result:JSON.stringify({out:{message:reply}})});
 return {launch,ready,disk}
}
const tick=()=>new Promise(r=>setTimeout(r,40));
test('Two sends survive window destruction. Review, storage failure, duplicate receipt and original photo details',async t=>{
 const {launch,ready,disk}=device(t);
 let a=launch();
 a.w.requestRaia('Lunch',[{src:'data:image/jpeg;base64,YWJj',code:'123456789012'},{src:'data:image/jpeg;base64,YWJj'}],{qty:'150',unit:'g',prep:'cooked',portion:'150 g cooked'});
 a.w.requestRaia('Question');
 assert.equal(disk.queue.size,2);
 const pending=disk.queue.get('job1'),j=JSON.parse(pending.job);
 assert.match(j.message,/150 g cooked/);assert.equal(j.context.photoEvidence.barcodes[0].photo,1);
 assert.ok(!disk.value.includes('data:image'));a.w.close();
 ready('job1',{foods:[{name:'Test bowl',g:150,p:22.5,k:200,c:12,f:7}]});ready('job2',{reply:'No changes.'});
 a=launch();await tick();
 assert.equal(a.d.querySelectorAll('.sentShots img').length,2);
 assert.equal(disk.count,2);assert.equal(disk.queue.size,1);
 disk.fail=true;a.click('confirmRaia');assert.equal(disk.queue.size,1);disk.fail=false;
 a.click('confirmRaia');assert.equal(disk.queue.size,0);
 assert.equal(a.data().foods[j.day].length,1);a.w.close();
 disk.queue.set('job1',pending);a=launch();await tick();
 assert.equal(disk.queue.size,0);assert.equal(a.data().foods[j.day].length,1);
 assert.match(a.d.querySelector('.entryTotals').textContent,/22\.5 g protein/);
 assert.equal(disk.count,2)
});
test('A killed service offers manual retry. Stop ignores stale replies and leaves the log unchanged',async t=>{
 const {launch,disk}=device(t);let a=launch();
 a.w.requestRaia('One example');a.w.close();
 disk.queue.get('job1').status='interrupted';a=launch();await tick();
 assert.match(a.d.body.textContent,/interrupted/);assert.equal(disk.count,1);
 a.click('retryTurn');assert.equal(disk.count,2);assert.equal(disk.queue.size,1);
 a.click('cancelTurn');assert.equal(disk.queue.size,0);assert.deepEqual(a.data().foods,{})
});
test('Later counts immediately. Done, skip, undo and a change of plan never duplicate a session',t=>{
 const a=device(t).launch(),target=()=>a.w.eval('currentPlan(day).target');
 a.send('I will lift later');assert.equal(target(),2210);
 a.w.eval("go('diary',today())");a.click('finishSession');assert.equal(target(),2210);
 const d=Object.keys(a.data().sessions)[0];assert.deepEqual(a.data().work[d],['Lifting']);
 a.send('BJJ later');assert.equal(target(),2630);
 a.w.eval("go('diary',today())");a.click('skipSession');assert.equal(target(),2210);
 a.click('undo');assert.equal(target(),2630);a.send('skip BJJ');assert.equal(target(),2210);
 assert.deepEqual(a.data().work[d],['Lifting']);
 a.send('BJJ tomorrow');assert.equal(target(),2210);a.send('cancel BJJ tomorrow');assert.equal(target(),2210);
 a.send('BJJ later');a.send('I did it');assert.equal(target(),2630);assert.equal(a.data().sessions[d].length,2);
 assert.equal(a.data().work[d].length,2)
});
test('Prompt only for a missing type. Tomorrow stays separate from today',t=>{
 const a=device(t).launch();a.send('I am going to work out later');a.click('pickTraining');
 assert.equal(a.w.eval('currentPlan(day).target'),2390);a.send('Skip it');assert.equal(a.w.eval('currentPlan(day).target'),2050);
 a.send('Lifting tomorrow');assert.equal(a.w.eval('currentPlan(day).target'),2050);
 assert.equal(a.w.eval('currentPlan(E.shift(today(),1)).target'),2210)
});
test('Adaptive plans give one credit. Fixed and inclusive targets stay put. Yesterday’s target stays stable without claiming a workout was completed',()=>{
 const d='2026-10-01',now=new Date(d+'T22:00:00'),tomorrow=new Date('2026-10-02T00:00:00');
 const x={kind:'Lifting',status:'planned',minutes:60,intensity:'hard',date:d};
 const s=T.migrate({profile:{mode:'adaptive',tdee:2200,credit:50},sessions:{[d]:[x]},weights:{[d]:180}});
 s.planningFrom=d;
 const plan=()=>T.budget(s,d,{now});assert.ok(plan().extra>0);
 const value=plan().target;assert.equal(T.budget(s,d,{now:tomorrow}).target,value);assert.ok(!s.work[d]?.length);
 x.status='done';assert.equal(plan().target,value);x.status='planned';
 s.profile.mode='fixed';assert.equal(plan().target,2510);s.profile.mode='tdee';assert.equal(plan().target,2200)
});
