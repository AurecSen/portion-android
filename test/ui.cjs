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
test('Mixed chat counts planned exercise once in the budget and logs just the described food',t=>{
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
 send('some unknown food');await new Promise(resolve=>setTimeout(resolve,20));assert.ok($('scrim').hidden);assert.match($('turns').textContent,/No diary changes/);assert.equal(log().length,4)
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

function useRaia(t){
 const u=open(t),{win,$,click,set}=u;
 click('nav','plan');click('ai');$('provider').value='raia';$('provider').onchange();set('raKey','fake-test-credential');click('setAI');click('nav','diary');
 const calls=[],defer=[];
 const ok=data=>({ok:true,json:async()=>data});
 win.fetch=async(url,options)=>{
  if(url.startsWith('https://upload.test/')){
   assert.ok(!options.headers);calls.push({upload:url,form:options.body});return ok({})
  }
  const body=JSON.parse(options.body);calls.push({url,body});
  if(url.endsWith('upload-url'))return ok({storagePath:'storage/'+body.fileName,upload:{url:'https://upload.test/'+body.fileName,method:'POST',fields:{policy:'test'}}});
  if(url.endsWith('/messages'))return new Promise((res,rej)=>defer.push({reply:r=>res(ok({message:JSON.stringify(r)})),fail:()=>rej(Error('offline'))}));
  return ok({id:'test-123'})
 };
 const reply={foods:[{name:'Rice',g:140,k:182,p:3.8,c:39.5,f:.4,state:'cooked'}]};
 const input=str=>{set('ask',str)};
 const key=(key,opts={})=>$('ask').dispatchEvent(new win.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...opts}));
 return {...u,calls,defer,reply,input,key}
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,18));
test('Typing navigates before Send, Enter sends once, follow-ups queue and drafts survive',async t=>{
 const {win,$,input,key,defer,calls,reply,click,log}=useRaia(t);
 $('ask').focus();input('stew');assert.ok($('turns'));assert.equal(win.document.activeElement,$('ask'));
 key('Enter',{isComposing:true});key('Enter',{shiftKey:true});assert.equal(calls.length,0);
 key('Enter');assert.ok($('scrim').hidden);assert.match($('page').textContent,/stew/);assert.equal($('ask').value,'');
 $('send').click();await tick();assert.equal(defer.length,1);
 input('also some cooked rice');$('send').click();input('next draft');
 assert.match($('page').textContent,/Queued/);assert.equal(defer.length,1);
 defer[0].reply({reply:'Which soup?'});await tick();assert.equal(defer.length,2);assert.match($('page').textContent,/Which soup/);
 defer[1].reply(reply);await tick();assert.equal($('ask').value,'next draft');assert.equal(log().length,4);
 click('confirmRaia');assert.equal(log().length,5);assert.equal($('ask').value,'next draft');
 assert.equal($('turns').textContent,'');assert.equal(calls.filter(x=>x.url?.endsWith('messages')).length,2)
});
test('An interrupted request keeps text for retry and ignores late native replies',async t=>{
 const {send,click,$,reply,defer,log,win}=useRaia(t);
 send('my supper');await tick();defer[0].fail();await tick();
 assert.match($('turns').textContent,/Retry/);click('retryTurn');await tick();assert.equal(defer.length,2);
 click('cancelTurn');defer[1].reply(reply);await tick();assert.equal(log().length,4);assert.match($('turns').textContent,/Stopped/);
 click('editTurn');assert.equal($('ask').value,'my supper');
 win.PortionDB={keyStatus:()=>'yes',send(payload){const req=JSON.parse(payload);setTimeout(()=>win.nativeReply(req.id,200,JSON.stringify({message:JSON.stringify(reply)})),0);return 'ok'}};
 $('send').click();await tick();assert.match($('turns').textContent,/182 kcal/);
});
function fakePictures(win){
 const pics=[{src:'data:image/jpeg;base64,YWJj'},{src:'data:image/jpeg;base64,MTIz'}];
 win.Image=class{async decode(){throw Error('no barcode')}};
 return pics
}
test('Two pictures, one portion and a note reach one request, with no image in diary storage',async t=>{
 const {win,click,reply,$,data,calls,defer,log}=useRaia(t);
 win.requestRaia('My bowl',fakePictures(win),{qty:'140',unit:'g',prep:'Cooked',portion:'140 g Cooked'});await tick();
 const msg=calls.filter(x=>x.url?.endsWith('/messages'));assert.equal(msg.length,1,$('page').textContent);
 assert.deepEqual(msg[0].body.files.map(x=>x.fileName),['portion-1.jpg','portion-2.jpg']);
 assert.equal(calls.filter(x=>x.upload).length,2);assert.match(msg[0].body.message,/My bowl/);assert.match(msg[0].body.message,/140 g Cooked/);
 defer[0].reply(reply);await tick();assert.equal(log().length,4);click('confirmRaia');assert.equal(log().length,5);
 assert.ok(!JSON.stringify(data()).includes('data:image'));assert.equal($('turns').textContent,'')
});
test('Photo alone needs no classification choice. Failed upload restores both photos for editing',async t=>{
 const {win,click,$,calls,defer,reply,log}=useRaia(t);
 const saved=win.fetch;let count=0;
 win.fetch=async(...args)=>{if(args[0].startsWith('https://upload.test')&&++count===2)throw Error('upload');return saved(...args)};
 win.requestRaia('',fakePictures(win));await tick();assert.equal(defer.length,0);assert.match($('turns').textContent,/upload failed/);
 click('editTurn');assert.equal($('film').querySelectorAll('img').length,2);
 click('removeShot','0');$('send').click();await tick();
 assert.equal(calls.at(-1).body.files.length,1);defer[0].reply(reply);await tick();
 assert.match($('turns').textContent,/Estimated serving/);assert.equal(log().length,4);
 click('confirmRaia');assert.equal(log().length,5)
});
test('Navigation and unrelated sheets never swallow an in-flight reply',async t=>{
 const {click,send,$,defer,reply}=useRaia(t);send('what is for dinner');await tick();click('nav','plan');click('ai');
 defer[0].reply(reply);await tick();assert.ok(!$('scrim').hidden);assert.match($('sheet').textContent,/Chat mode/);
 click('close');click('chat');assert.match($('turns').textContent,/Rice/);click('dismissTurn');assert.equal($('turns').textContent,'')
});

test('Camera output is accepted as a JPEG data URL and an early Send waits for decoding',async t=>{
 const {win,input,$,calls,defer}=useRaia(t);
 win.URL.createObjectURL=()=>'blob:example';win.URL.revokeObjectURL=()=>{};
 win.Image=class{width=800;height=500;async decode(){if(this.src!=='blob:example')throw Error('no barcode')}};
 win.HTMLCanvasElement.prototype.getContext=()=>({drawImage(){}});
 win.HTMLCanvasElement.prototype.toDataURL=()=>'data:image/jpeg;base64,YWJj';
 input('Breakfast');const done=win.addShots([{},{}]);$('send').click();$('send').click();
 await done;await tick();
 assert.equal(defer.length,1,$('page').textContent);assert.equal(calls.at(-1).body.files.length,2);assert.equal($('ask').value,'');
 assert.match(calls.at(-1).body.message,/Breakfast/);assert.equal($('turns').querySelectorAll('img').length,2);
 defer[0].reply({reply:'Which portion?'});await tick()
});

test('Signed URL takes JPEG bytes without credentials and text stays attached',async t=>{
 const {win,$,defer,calls}=useRaia(t);
 const old=win.fetch;let upload;
 win.fetch=async(url,o)=>{
  if(url.endsWith('upload-url'))return {ok:true,json:async()=>({signedUrl:'https://upload.test/one',storagePath:'images/one'})};
  if(url==='https://upload.test/one'){upload=o;return {ok:true}}
  return old(url,o)
 };
 win.requestRaia('My lunch',fakePictures(win).slice(0,1));await tick();
 assert.equal(upload.method,'PUT');assert.equal(upload.body.type,'image/jpeg');assert.equal(upload.body.size,3);
 assert.deepEqual(Object.keys(upload.headers),['Content-Type']);assert.equal(upload.credentials,'omit');assert.equal(upload.redirect,'error');
 assert.match(calls.at(-1).body.message,/My lunch/);assert.equal(calls.at(-1).body.files[0].storagePath,'images/one');
 defer[0].reply({reply:'Was that a full serving?'});await tick();assert.match($('page').textContent,/full serving/)
});
test('Invalid amounts retain notes and photos. Sending via quantity Enter cannot double-submit',async t=>{
 const {win,input,$,defer,calls}=useRaia(t);
 win.requestRaia('notes',fakePictures(win).slice(0,1));await tick();defer[0].fail();await tick();
 $('turns').querySelector('[data-go=editTurn]').click();$('qty').value='0';$('send').click();
 assert.equal($('ask').value,'notes');assert.equal($('film').querySelectorAll('img').length,1);
 $('qty').value='1.5';$('unit').value='oz';$('prep').value='Cooked';
 $('qty').dispatchEvent(new win.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
 $('send').click();await tick();assert.equal(defer.length,2);assert.match(calls.at(-1).body.message,/1.5 oz Cooked/);
 defer[1].reply({reply:'OK'});await tick()
});

const batch13={
 reply:'Estimated one inner chicken pack. Both oils are included.',
 foods:[{name:'Roasted chicken',state:'raw',g:604,k:920,p:124,c:0,f:46},
 {name:'Mixed peppers',g:128,k:80,p:6,c:14,f:0},
 {name:'Sunflower oil',g:14,k:120,p:0,c:0,f:14},{name:'Olive oil',g:14,k:120,p:0,c:0,f:14}],
 meal:{name:'Chicken and peppers',servings:4,eatenServings:1,mode:'both'}
};
test('Four portions including both oils, one eaten. Save full recipe, reuse and undo',async t=>{
 const {win,send,click,log,data,$,defer,calls}=useRaia(t);
 send('Made four portions with chicken, a cup and a half of veg, and two oils. Eating the last portion.');await tick();
 assert.equal(JSON.parse(calls.at(-1).body.context).mealReviewVersion,1);
 defer[0].reply(batch13);await tick();assert.equal(log().length,4);
 assert.match($('turns').textContent,/310 kcal/);assert.match($('turns').textContent,/1,240 kcal/);
 click('confirmRaia');const meal=data().meals[0];
 assert.equal(meal.items.length,4);assert.equal(meal.yieldG,760);assert.equal(meal.portion,190);
 assert.equal(log().length,5);assert.equal(log().at(-1).g,190);assert.equal(log().at(-1).k,310);
 send('I had 95g of my Chicken and peppers');assert.equal(log().at(-1).k,155);assert.equal(defer.length,1);
 send('undo');assert.equal(log().length,5);assert.equal(data().meals[0].name,'Chicken and peppers')
});
test('Save meal only never consumes a portion, even with a raia saveMeal suggestion',async t=>{
 const {send,click,log,data,$,defer}=useRaia(t);
 send('Make a recipe for later');await tick();defer[0].reply({...batch13,saveMeal:'Chili'});await tick();
 $('turns').querySelector('[data-value$=":save"]').click();
 assert.match($('turns').textContent,/No food added/);
 click('confirmRaia');assert.equal(log().length,4);assert.equal(data().meals[0].name,'Chili');
 send('undo');assert.equal(data().meals.length,2);assert.equal(log().length,4)
});
test('Clarifications update an open proposal without creating a second meal or a new API call',async t=>{
 const {send,click,log,data,$,defer}=useRaia(t);
 send('My roast meal');await tick();defer[0].reply(batch13);await tick();
 send('it made 5 portions');send('I ate 2 portions');send('just log it');
 assert.equal(defer.length,1);assert.match($('turns').textContent,/496 kcal/);
 click('confirmRaia');assert.equal(log().at(-1).k,496);assert.equal(data().meals.length,2)
});
test('A cooked batch weight changes calories per gram but preserves the total food energy',async t=>{
 const {send,click,log,data,$,defer,win}=useRaia(t);
 send('Made my own stew');await tick();defer[0].reply(batch13);await tick();
 const enter=(key,val)=>{const input=$('turns').querySelector('[data-meal="'+key+'"]');input.value=val;input.dispatchEvent(new win.Event('input',{bubbles:true}))};
 enter('weight','620');enter('name','Weeknight stew');enter('unit','g');enter('amount','155');
 assert.match($('turns').textContent,/310 kcal/);click('confirmRaia');
 assert.equal(data().meals[0].yieldG,620);assert.equal(data().meals[0].name,'Weeknight stew');
 assert.equal(log().at(-1).k,310);assert.equal(log().at(-1).g,155)
});
test('Recognized batches get an instant local review even when the connector is offline',t=>{
 const {send,$,log,click,data,calls}=useRaia(t);
 send('I made 400g cooked chicken and 400g cooked rice. This made 4 portions and I ate one');
 assert.equal(calls.length,0);assert.match($('turns').textContent,/Servings made/);
 click('confirmRaia');assert.equal(log().at(-1).g,200);assert.equal(data().meals[0].yieldG,800)
});

test('Nutrition links survive confirmation, unsafe links remain text and estimates stay editable',async t=>{
 const {send,$,click,defer,reply,log}=useRaia(t);
 send('look up the calories in this item');await tick();
 defer[0].reply({...reply,reply:'Estimate, source https://food.example/product. <img src=x> javascript:alert(1)'});await tick();
 const link=$('turns').querySelector('.sourceLink');
 assert.equal(link.href,'https://food.example/product');assert.equal(link.rel,'noopener noreferrer');
 assert.equal($('turns').querySelector('img'),null);click('confirmRaia');
 assert.match(log().at(-1).evidence,/food.example/);assert.ok($('page').querySelector('.sourceLink'))
});
test('Focused controls switch meal actions immediately, including save-only and back',async t=>{
 const {send,$,defer}=useRaia(t);send('my dinner');await tick();defer[0].reply(batch13);await tick();
 for(const mode of ['save','log','both']){
  const b=$('turns').querySelector('[data-value$=":'+mode+'"]');b.focus();b.click();
  assert.equal($('turns').querySelector('.mealModes .active').dataset.value.split(':')[1],mode)
 }
});
test('A corrected batch replaces the earlier proposal and logs only once',async t=>{
 const {send,click,$,defer,log,calls}=useRaia(t);send('my dinner');await tick();defer[0].reply(batch13);await tick();
 send('actually I used extra olive oil');await tick();
 assert.equal(JSON.parse(calls.at(-1).body.context).pendingMeal.details.count,4);
 const revised=structuredClone(batch13);revised.foods.at(-1).k=160;revised.foods.at(-1).g=18;defer[1].reply(revised);await tick();
 assert.equal($('turns').querySelectorAll('.recipeReview').length,1);click('confirmRaia');
 assert.equal(log().length,5);assert.equal(log().at(-1).k,320)
});

test('History suggests a matching entry as you type and rescales edits without another call',async t=>{
 const {win,click,send,input,$,calls,log,defer}=useRaia(t);
 send('Something new from the store');await tick();
 defer[0].reply({reply:'Sample',foods:[{name:'Red lentil stew',g:200,k:250,p:15,c:34,f:6,state:'cooked'}]});await tick();click('confirmRaia');
 const first=calls.length;
 input('lent');assert.match($('repeats').textContent,/Red lentil stew/);click('fillRepeat','0');
 assert.equal($('ask').value,'200 g cooked Red lentil stew');assert.ok($('repeats').hidden);
 input('80 g cooked Red lentil stew');$('send').click();
 assert.equal(calls.length,first);assert.equal(log().at(-1).k,100);assert.equal(log().at(-1).g,80);
 input('lent');assert.match($('repeats').textContent,/80 g/);
 input('raw lent');assert.ok($('repeats').hidden);input('');send('undo');
 input('lent');assert.match($('repeats').textContent,/200 g/);win.document.getElementById('mode').click();click('close');input('lent');assert.ok($('repeats').hidden)
});
test('Saved meals autocomplete without raia and preserve original nutrition for new grams',t=>{
 const {input,$,click,calls,log}=useRaia(t);
 input('239g chick');assert.match($('repeats').textContent,/Chicken rice bowl/);
 click('fillRepeat','0');assert.match($('ask').value,/239 g Chicken rice bowl/);$('send').click();
 assert.equal(calls.length,0);assert.equal(log().at(-1).g,239);assert.equal(log().at(-1).k,log()[2].k/2)
});
