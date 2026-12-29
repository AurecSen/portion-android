const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(__dirname+'/../build/Portion-PC.html','utf8');
function open(t,raw='',android=false){
 const disk={value:raw};
 const dom=new JSDOM(html,{runScripts:'dangerously',url:'https://portion.test/',beforeParse(w){
    if(android)w.PortionDB={load:()=>disk.value,save:s=>!!(disk.value=s)};
    else if(raw)w.localStorage.setItem('portion-sample-v1',raw)
 }});
 t.after(()=>dom.window.close());
 const d=dom.window.document,$=id=>d.getElementById(id),click=(a,v='')=>{let b=d.querySelector('button[data-go="'+a+'"]'+(v!==''?'[data-value="'+v+'"]':''));assert.ok(b,a+' '+v);b.click()},send=m=>{$('ask').value=m;$('send').click()},data=()=>JSON.parse(android?disk.value:dom.window.localStorage.getItem('portion-sample-v1'));
 const set=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new dom.window.Event('input',{bubbles:true}))};
 return {d,$,send,click,set,data,win:dom.window,log:()=>data().foods[Object.keys(data().foods).sort().at(-1)]}
}
test('Mixed chat keeps planned exercise out of the budget and logs just the described food',t=>{
 const {click,send,data,$}=open(t,'',true);click('savePlan');
 send("I did 90 minutes of BJJ this morning, pretty intense rolling. I'm lifting tonight. I had 180g cooked chicken and 200g cooked rice. How much can I eat tonight?");
 const d=Object.keys(data().sessions)[0];
 assert.ok(d,$('page').textContent);const xs=data().sessions[d];assert.equal(xs.length,2);
 assert.equal(xs[0].minutes,90);assert.equal(xs[0].intensity,'hard');
 assert.equal(xs[1].status,'planned');assert.equal(data().foods[d].length,2);assert.match($('page').textContent,/2,630/);
 click('nav','diary');assert.match($('page').textContent,/2,390/);send('I lifted today');click('nav','diary');
 assert.match($('page').textContent,/2,630/);assert.equal(data().sessions[d].length,2);
 send('undo');assert.deepEqual(data().work[d],['BJJ'])
});
test('Late workout, meal and weigh-in retain the original date and time',t=>{
 const {send,data,click}=open(t,'',true);click('savePlan');send('Yesterday I did 60 min BJJ at 6:30 am');
 const d=Object.keys(data().sessions)[0];assert.equal(data().sessions[d][0].time,'06:30');
 send('Yesterday I ate 2 eggs at 8:15 am');assert.equal(data().foods[d][0].at,'08:15');assert.ok(data().foods[d][0].loggedAt);
 send('Yesterday I weighed 178 lb at 7 am');assert.equal(data().weights[d],178);assert.equal(data().weightTimes[d].at,'07:00');
 send('I am lifting tomorrow at 6 pm');assert.equal(Object.keys(data().sessions).length,2);
});
test('New session form saves effort, future plan and removal, without overwriting a rest day',t=>{
 const {set,click,$,data}=open(t,'',true);click('savePlan');click('training','BJJ');set('minutes',60);set('effort','moderate');set('status','planned');click('commitSession');
 assert.match($('page').textContent,/2,050/);assert.match($('page').textContent,/2,390/);
 click('session','0');set('status','done');click('commitSession');assert.match($('page').textContent,/2,390/);
 click('session','0');click('removeSession');assert.match($('page').textContent,/2,050/);assert.equal(Object.values(data().sessions)[0].length,0);
});
test('raia request uses current clock, isolated device and review before changing local data',async t=>{
 const {click,set,$,win,send,log,data}=open(t);
 click('nav','plan');click('ai');$('provider').value='raia';$('provider').onchange();set('raKey','fake-test-credential');click('setAI');
 const seen=[];win.fetch=async(url,opts)=>{seen.push([url,JSON.parse(opts.body)]);return {ok:true,json:async()=>url.endsWith('/users')?{id:'user'}:url.endsWith('/conversations')?{id:'thread'}:{message:JSON.stringify({reply:'Review.',foods:[{name:'Bean stew',g:300,k:338,p:14,c:48,f:10}],saveMeal:'Stew',sessions:[{kind:'Lifting',status:'planned',minutes:60}]})}}};
 send('I ate a stew. Save as Stew');await new Promise(resolve=>setTimeout(resolve,30));
 assert.equal(log().length,4);assert.equal(seen.length,3,$('sheet').textContent);
 const c=JSON.parse(seen[2][1].context);assert.ok(c.zone);assert.equal(c.now.slice(0,10),c.today);
 assert.equal(c.selectedDate,c.today);assert.ok(!JSON.stringify(data()).includes('fake-test-credential'));
 click('confirmRaia');assert.equal(log().length,5);assert.equal(data().meals[0].name,'Stew');click('undo');assert.equal(log().length,4)
});
test('Session-only keys and unsafe assistant replies do not write to the diary',async t=>{
 const {click,set,$,win,send,log}=open(t);click('nav','plan');click('ai');$('provider').value='raia';$('provider').onchange();set('raKey','fake-test-credential');click('setAI');
 win.fetch=async(url)=>({ok:true,json:async()=>url.endsWith('messages')?{message:'{"reply":"Bad","foods":[{"name":"X","g":1,"k":900,"c":1,"p":1,"f":1}]}'}:{id:'mock'}});
 send('some unknown food');await new Promise(resolve=>setTimeout(resolve,20));assert.match($('sheet').textContent,/No diary changes/);assert.equal(log().length,4)
});
test('Quick log uses the selected day and serving size, supports undo and respects a break',t=>{
 const {click,log,data,$}=open(t);
 click('date');click('prev');const dates=Object.keys(data().foods).sort(),yesterday=dates.at(-2),before=data().foods[yesterday].length;
 click('nav','meals');click('quickMeal','0');
 assert.equal(data().foods[yesterday].length,before+1);
 assert.equal(data().foods[yesterday].at(-1).g,478);assert.equal(log().length,4);
 click('undo');assert.equal(data().foods[yesterday].length,before);
 click('date');click('next');click('nav','meals');click('quickFood','0');assert.equal(log().length,5);
 click('undo');click('nav','plan');click('break');click('saveBreak');click('nav','meals');click('quickMeal','0');
 assert.match($('sheet').textContent,/Travel/);assert.equal(log().length,4)
});
test('Pick just breakfast from a full day and save it without double logging',t=>{
 const {click,d,set,data,log}=open(t);click('pickMeal');
 const choices=d.querySelectorAll('.pick input');assert.equal(choices.length,4);
 choices.forEach((input,i)=>input.checked=i<2);click('makeSelection');set('batchName','Breakfast');click('saveMeal');
 assert.deepEqual(data().meals[0].items.map(x=>x.name),['Berry yogurt','Egg']);
 assert.equal(log().length,4);
 click('nav','meals');click('quickMeal','0');assert.equal(log().at(-1).g,405);
 assert.equal(log().at(-1).name,'Breakfast')
});
test('Optional controls are collapsed for new users and appearance is independent of diary entries',t=>{
 const {click,d,win,data}=open(t,'',true);
 assert.equal(d.querySelectorAll('details:not([open])').length,2);
 click('close');click('nav','plan');const prior=data();click('appearance');
 assert.ok(d.body.classList.contains('dark'));assert.equal(win.localStorage.getItem('portion-appearance'),'dark');
 assert.deepEqual(data(),prior);click('appearance');assert.ok(!d.body.classList.contains('dark'))
});
test('Clarifies raw or cooked, preserves rest of message, corrects and undoes',t=>{
 const {send,log,click,$}=open(t);send('180g cooked chicken, 150g rice');
 assert.equal(log().length,4);click('state','cooked');assert.equal(log().length,6);
 assert.equal(log().at(-1).k,195);assert.equal(log().at(-2).k,297);
 send('change rice to 120g');assert.equal(log().at(-1).k,156);send('undo');assert.equal(log().at(-1).k,195);
 send('how much protein is left?');assert.match($('page').textContent,/Protein:/);
 send('150g rice and 110g chicken');send('uncooked');send('cooked');assert.equal(log().length,8)
});
test('Form, maintenance, deadline, training, weight, SQLite interface and relaunch',t=>{
 const {set,$,click,send,data}=open(t,'',true);
 assert.match($('sheet').textContent,/Your daily plan/);set('tdee',2500);set('weight',173);set('height',170);set('goal',165);set('end','2029-07-05');$('adult').checked=true;click('savePlan');assert.equal(data().profile.goal,165);
 send('I did BJJ today');send('I lifted today');assert.deepEqual(Object.values(data().work)[0],['BJJ','Lifting']);
 send('weight 171.5 lb');assert.equal(Object.values(data().weights)[0],171.5);
 const again=open(t,JSON.stringify(data()),true);assert.equal(again.$('scrim').hidden,true);assert.match(again.$('page').textContent,/171.5 lb/)
});
test('Build and serve a weighed meal, then use it by name',t=>{
 const {set,click,send,data,log}=open(t);click('nav','meals');click('build');set('batchName','Lunch bowl');
 set('batchAsk','100g dry rice and 200g raw chicken');click('parseBatch');set('yieldG',500);set('serving',250);click('saveMeal');
 assert.equal(data().meals[0].items.length,2);click('serve','0');set('serveG',125);click('eatMeal','0');assert.equal(log().at(-1).k,151.25);
 send('250g Lunch bowl');assert.equal(log().at(-1).k,302.5)
});
test('Travel mode blocks food and requests a return check-in',t=>{
 const {send,log,data,click,$}=open(t);send('travel mode 7 days');click('saveBreak');assert.ok(data().resume);
 send('2 eggs');assert.equal(log().length,4);click('resume');assert.match($('sheet').textContent,/Body weight/);
 click('skip');assert(!data().resume);send('2 eggs');assert.equal(log().length,5)
});
test('Manual label, serving adjustment, safe name rendering and removal',t=>{
 const {click,set,log,$}=open(t);click('add');click('manual');
 for(const [id,value] of Object.entries({foodname:'<b>Example</b>',base:55,grams:82.5,k:230,p:3,c:37,f:8}))set(id,value);
 click('confirmFood');assert.equal(log().at(-1).k,345);assert.match($('page').textContent,/<b>Example/);
 click('entry','4');set('grams',55);click('confirmFood');assert.equal(log().at(-1).k,230);
 click('entry','4');click('remove','4');assert.equal(log().length,4)
});
test('Stored personal diary is independent of the sample',t=>{
 const {click,$,send,win}=open(t);$('mode').click();click('close');send('2 eggs');const before=win.localStorage.getItem('portion-v1');$('mode').click();$('reset').click();assert.equal(win.localStorage.getItem('portion-v1'),before)
});
test('Structured AI review validates and commits only on demand',async t=>{
 const {click,$,set,send,win,log}=open(t);click('nav','plan');click('ai');$('provider').value='gemini';$('provider').onchange();set('apiKey','unit-test-placeholder');click('setAI');
 const food={name:'Test soup',g:200,k:100,p:10,c:8,f:3};
 win.fetch=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({reply:'Estimate',foods:[food]})}]}}]})});
 send('a small bowl of soup');await new Promise(r=>setTimeout(r,10));assert.equal(log().length,4);assert.match($('sheet').textContent,/Test soup/);
 click('logReview');assert.equal(log().at(-1).k,100);assert(!win.localStorage.getItem('portion-sample-v1').includes('unit-test-placeholder'))
});
