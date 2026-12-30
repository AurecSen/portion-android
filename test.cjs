const fs=require('node:fs');
const source=fs.readFileSync('Setbook-preview.html','utf8').split('<script>')[1].split('</script>')[0];
const B=new Function(source.split('const $=q=>')[0]+';return Book')();
const test=require('node:test');
const assert=require('node:assert/strict');

test('A fresh diary has no routines or exercise history',()=>{
 const d=B.fresh();assert.deepEqual(d.plans,[]);assert.deepEqual(d.history,[]);assert.equal(d.active,null);
 assert.equal(B.preferred(d),undefined);
});
test('A day match uses the local date, a deliberate selection wins until tomorrow',()=>{
 const mon=new Date(2026,0,5,23,59).getTime(),tue=mon+60000;
 const plans=[{name:'Friday',id:'f'},{name:'Tuesday · Legs',id:'t'},{name:'Monday · Upper',id:'m'}];
 assert.equal(B.preferred({plans},mon).id,'m');
 const d={plans,pick:'f',pickDay:B.localDay(mon)};
 assert.equal(B.preferred(d,mon).id,'f');
 assert.equal(B.preferred(d,tue).id,'t');
 assert.equal(B.preferred({...d,plans:plans.slice(1)},mon).id,'m');
});
test('Multi-day paste retains headings, ranges and rest in seconds',()=>{
 const p=B.parse('Monday · Upper body\nBench press 3 × 6–8, rest 2 min\nSeated row 3 × 10\n\nThursday · Lower body\nSquat 4 × 5');
 assert.equal(p.groups.length,2);
 const [a,b]=p.groups;
 assert.match(a.name,/Upper body/i);assert.match(b.name,/Lower body/i);
 assert.deepEqual(a.items.map(i=>i.name),['Bench press','Seated row']);
 const e=a.items[0];assert.deepEqual([e.sets,e.lo,e.goal,e.rest],[3,6,8,120]);
 assert.equal(b.items[0].sets,4);
});
test('Markdown tables ignore separators and distinguish sets, reps, kg and seconds',()=>{
 const p=B.parse('## Monday: Lower\n| Exercise | Sets | Reps | Weight | Rest |\n| --- | --- | --- | --- | --- |\n| Leg press | 4 | 8–10 | 80 kg | 90 sec |\n| Calf raise | 2 | 12 | 20 kg | 1 min |');
 const a=p.groups[0].items;
 assert.equal(a.length,2);assert.deepEqual(a.map(e=>e.name),['Leg press','Calf raise']);
 assert.deepEqual([a[0].unit,a[0].weight,a[0].sets,a[0].lo,a[0].goal,a[0].rest],['kg',80,4,8,10,90]);
 assert.equal(a[1].rest,60);
});
test('An empty paste never creates a plan',()=>assert.equal(B.parse('  \n\n ').groups.length,0));
test('Next exercise skips completed lifts and wraps back to missed sets',()=>{
 const s={index:1,items:[false,true,true,false].map(done=>({rows:[{done}]}))};
 assert.equal(B.following(s),3);
 s.index=3;s.items[3].rows[0].done=true;assert.equal(B.following(s),0);
 s.items[0].rows[0].done=true;assert.equal(B.following(s),-1);
});
function done(mode,reps,extra={}){
 const item={...B.lift('Cable row','lb'),sets:3,weight:60,mode,lo:8,goal:10,step:5,...extra};
 const e=B.prepare(B.fresh(),item);
 e.rows.forEach((r,j)=>{r.w=60;r.r=reps[j]??0;r.done=j<reps.length});
 return e;
}
test('Final set drives progression, unless all sets are required',()=>{
 assert.equal(B.verdict(done('load',[8,9,10])).next,65);
 assert.equal(B.verdict(done('load',[8,9,10],{allSets:true})).next,60);
 assert.equal(B.verdict(done('load',[10,10,9])).next,60);
 assert.equal(B.verdict(done('load',[10,10])).next,60);
});
test('Assistance decreases when the target is met',()=>{
 assert.equal(B.verdict(done('assist',[10,10,10])).next,55);
});
test('Repeating a lift carries forward its suggested load and clears the log',()=>{
 const e=done('load',[10,10,10]);const p=B.template(e);
 assert.equal(p.weight,65);assert.equal(p.sets,3);
 assert.equal(p.rows,undefined);assert.equal(p.override,undefined);
 assert.notEqual(p.id,e.id);assert.equal(e.rows[2].done,true);
});

test('Copied tables can contain multiple workouts and weights in kg',()=>{
 const p=B.parse('Day\tExercise\tSets\tReps\tWeight\tRest\nUpper A\tDumbbell press\t3\t8–12\t12 kg\t90 sec\nLower B\tHip thrust\t4\t6\t40 kg\t2 min');
 assert.deepEqual(p.groups.map(g=>g.name),['Upper A','Lower B']);
 const item=p.groups[1].items[0];assert.deepEqual([item.name,item.rest,item.weight,item.unit],['Hip thrust',120,40,'kg']);
});
test('A name above a prescription stays with its workout',()=>{
 const p=B.parse('## Wednesday – Upper\n### Warm-up\nBand row 2 × 12\n### Main lifts\n1. **Chest press**\n3 sets of 6–8\nRest: 2 minutes\n### Accessories\nRow 3 x 10\n## Progression\nExample 3 x 10');
 assert.equal(p.groups.length,1);
 const g=p.groups[0];assert.deepEqual(g.items.map(e=>e.name),['Chest press','Row']);
 assert.equal(g.items[0].rest,120);assert.deepEqual(g.warmup,['Band row 2 × 12']);
});
test('Separate weight and rep lines are linked to the preceding exercise',()=>{
 const e=B.parse('## Monday – Lower\n1. Squat\nSets: 4\nReps: 6-8\nWeight: 30 kg\nRest: 2 min').groups[0].items[0];
 assert.deepEqual([e.name,e.sets,e.lo,e.goal,e.weight,e.rest],['Squat',4,6,8,30,120]);
});

const simulate="const storage={};const nodes={};\nconst localStorage={getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=v};\nconst window={};\nconst document={querySelector(q){return nodes[q]??={hidden:false,querySelector:s=>this.querySelector(q+' '+s),textContent:'',innerHTML:'',scrollTop:0,children:[],open:false,close(){this.open=false},showModal(){this.open=true},focus(){},dataset:{}}},querySelectorAll(){return []}};\nconst setTimeout=()=>{},clearTimeout=()=>{};"+source.split("document.addEventListener('click'")[0]+"\nlet n=0;function ok(b,msg){if(!b)throw Error(msg+': '+screen);n++}\nchange('train');ok($('#view').innerHTML.includes('Paste a plan'),'home');\naction('import');$('#paste').value='Monday · Upper body\\nBench press 1 x 8 @ 60 lb, rest 2 min\\nSeated row 2 x 10 @ 40 lb\\n\\nFriday · Lower body\\nSquat 3 x 5 @ 95 lb';\nconst initial=$('#paste').value;action('parse');ok(screen==='review','review');ok(draft.groups.length===2,'days');ok(db.plans.length===0,'silent save');\nok(draft.groups[0].items[0].rest===120,'timer');startDay=0;action('saveStart');ok(screen==='work','start');ok(current().rows[0].w===60,'load');\naction('done:0');ok(current().name==='Seated row','advance');ok(!!db.timer,'auto rest');ok(db.timer.end-Date.now()>118000,'rest duration');\naction('done:0');ok(!current().rows[0].done,'double tap');action('undoLast');ok(current().name==='Bench press','undo across');ok(!db.timer,'stop rest');\naction('done:0');advanceBlock=0;action('done:0');advanceBlock=0;action('done:1');ok(count(db.active)===3,'all sets');ok(!db.timer,'no final rest');\naction('next');ok(screen==='finish','review done');action('saveWork');ok(db.history.length===1&&db.active===null,'saved');\nok(nextLoad(db,home().items[0])===65,'progression');action('start');ok(current().rows[0].w===65,'carry forward');\naction('discard');action('discardNow');action('quick');ok(picker.pool[0].group==='Recent','recent');\nconst pos=t=>picker.pool.findIndex(v=>v.item.name===t);\naction('selectLift:'+pos('Push-up'));action('selectLift:'+pos('Squat'));action('useLifts');ok(current().mode==='body'&&db.active.quick,'quick');\nadvanceBlock=0;action('done:0');action('pickMore');action('selectLift:'+pos('Lat pulldown'));action('useLifts');ok(current().name==='Lat pulldown','add');ok(count(db.active)===1,'preserve sets');\naction('finish');$('#keepWorkout').checked=true;$('#workName').value='Quick test';action('saveWork');ok(db.plans[0].name==='Quick test'&&db.plans[0].items.length===1,'optional routine');\naction('nav:trends');ok($('#view').innerHTML.includes('Push-up'),'trends');\naction('nav:history');action('detail:0');action('repeat:0');ok(current().rows.length===1,'repeat count');action('discardNow');action('nav:plans');action('archiveMode');selectedPlans.add(db.plans[0].id);action('archivePicked');ok(db.archived.length===1,'archive');action('unarchive:'+db.archived[0].id);ok(!db.archived.length,'restore');\naction('import');$('#paste').value=initial;action('parse');ok(draft.groups[0].omit,'duplicate');\n$('#paste').value=$('#paste').value.replace('60 lb','65 lb');action('parse');ok(!draft.groups[0].omit,'changed load');\nreturn n;\n";
test('Workout interaction sequence',()=>assert.equal(new Function(simulate)(),30));
