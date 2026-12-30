'use strict';
const E=Engine, $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), num=n=>Math.round(n).toLocaleString('en-US'), dec=E.fmt;
const paths={
 diary:'M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2z M4 18q0-2 2-2h13M8 8h7M8 11h4',
 meals:'M5 3h14v18l-7-4-7 4z M9 8h6M9 11h4',
 trends:'M4 19V9m6 10V5m6 14v-6m5 6V3',
 plan:'M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 send:'M12 20V4m-7 7 7-7 7 7',cam:'M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2 M16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
 arrow:'M4 12h16m-6-6 6 6-6 6',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',close:'M6 6l12 12M18 6 6 18',add:'M5 12h14M12 5v14',check:'M4 12l5 5L20 6',
 chat:'M20 15a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z M8 9h8M8 12h5',
 bowl:'M2 11h20q-1 7-8 8h-4q-7-1-8-8zM9 21h6M11 11l9-8M15 11l7-5M4 11a4 4 0 0 1 7-3',
 fruit:'M12 8C4 3-1 14 8 21l4-1 4 1c9-7 4-18-4-13zM12 8c-1-4 1-6 5-6q0 4-5 4M12 8 9 3',
 egg:'M20 14a8 8 0 0 1-16 0C4 9 8 2 12 2s8 7 8 12z M15 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 coffee:'M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 9h2a3 3 0 0 1 0 6h-2M7 2v3M12 2v3',
 gi:'M8 3l4 6 4-6 6 5-3 6-2-1v8H7v-8l-2 1-3-6zM8 3h8L9 15M7 15h10m-5 0 2 3',
 lift:'M5 5v14M8 7v10M16 7v10M19 5v14M2 10v4m20-4v4M8 12h8',
 rest:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z',weight:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3zM7 8q5-3 10 0l-2 4H9zM12 12l2-4',
 scan:'M3 7V3h4m10 0h4v4M3 17v4h4m10 0h4v-4M6 8v8m3-8v8m4-8v8m2-8v8m3-8v8',
 image:'M4 3h16q1 0 1 2v14q0 2-1 2H4q-1 0-1-2V5q0-2 1-2zM3 17l6-6 4 4 3-3 5 5M16 7h.1v.1H16z',
 edit:'M14 5l5 5M4 20l4-1L21 6l-4-4L4 15z',
 pause:'M8 5v14m8-14v14',back:'M20 12H4m6-6-6 6 6 6',more:'M5 12h.1m6.9 0h.1m6.9 0h.1',down:'M6 9l6 6 6-6'
};
const icon=(name,n=21)=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const btn=(action,label,cls='flat',value='',aria='')=>`<button type="button" class="${cls}" data-go="${action}" data-value="${esc(value)}" ${aria?'aria-label="'+esc(aria)+'"':''}>${label}</button>`;
const ib=(action,i,aria,value='')=>btn(action,icon(i),'icon',value,aria);
const field=(label,id,value='',type='number',extra='')=>`<label>${label}<input type="${type}" id="${id}" value="${esc(value)}" ${type==='number'?'step="any" min="0" inputmode="decimal"':''} ${extra}></label>`;
const val=id=>$(id).value.trim(), read=id=>+val(id), today=()=>E.dateKey();
const short=(d,opts={month:'short',day:'numeric'})=>new Date(d+'T12:00:00').toLocaleDateString('en-US',opts);
const macros=x=>`${num(x.p)}g protein · ${num(x.c)}g carbs · ${num(x.f)}g fat`;
const tile=(i,color='blue')=>`<span class="tile ${color}">${icon(i,23)}</span>`;
const row=(a,v,i,title,sub,right=icon('right',17))=>btn(a,`${i}<span class="grow"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>${right}`,'item',v);
const foodRow=(x,i,a='entry')=>row(a,i,foodIcon(x),x.name,[dec(x.g)+' g',x.state,x.time].filter(Boolean).join(' · '),`<span class="entryTotals"><b>${num(x.k)} kcal</b><small>${Number.isFinite(x.p)?(x.p>0&&x.p<.1?'&lt;0.1':dec(x.p))+' g protein':'Protein unknown'}</small></span>`);
const box=(a,i,title,sub,v='',color='blue')=>btn(a,`${tile(i,color)}<span class="grow"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>${icon('right',18)}`,'box',v);
function overview(){
 const x=E.sum(foods()),{target}=currentPlan(day),left=target-x.k,p=currentPlan(day);
 const dietary=[['Protein',x.p,p.protein],['Carbs',x.c,p.carbs],['Fat',x.f,p.fat]];
 const ratio=target?Math.min(1,x.k/target):0;
 const ticks=Array.from({length:81},(_,i)=>`<path d="M${i*4+2} 25v-${i%10===0?22:i%5===0?16:11}" stroke="${ratio&&i/80<=ratio?'var(--bright)':'var(--tick)'}"/>`).join('');
 const meter=`<svg class="ruler" viewBox="0 0 324 28" preserveAspectRatio="none" aria-hidden="true" stroke-width="1.75">${ticks}<path d="M${ratio*320+2} 25V4" stroke="var(--bright)" stroke-width="2.7"/><circle cx="${ratio*320+2}" cy="4" r="3.75" fill="var(--bright)"/></svg>`;
 const kcal=`<span class="numeral">${num(Math.abs(target?left:x.k))}<span class="unit">kcal ${!target?'eaten':left<0?'over':'left'}</span></span>`;
 const numbers=target?`<span class="mini"><span>Eaten</span><b>${num(x.k)}</b><span>Target</span><b>${num(target)}</b></span>`:`<span class="flat">Set target ${icon('arrow',16)}</span>`;
 const metrics=dietary.map(([name,v,t])=>`<span><small>${name}</small><b>${num(v)}<em>${t?' / '+num(t):''} g</em></b></span>`).join('');
 return btn(target?'budget':'setup',`<span class="between">${kcal}${numbers}</span>${target?meter:''}<span class="metrics">${metrics}</span>`,'hero')
}
function diary(){
 const log=foods(),paused=onBreak(),session=s.work[day]||[],w=s.weights[day];
 const check=day===today()&&E.needsCheck(s,today())&&!paused;
 const pauseView=`<div class="empty">${tile('pause')}<h2>On a break</h2><p class="hint">Logging resumes ${short(s.resume)}. Check in with your weight when you're back.</p>${btn('resume','Resume now','soft')}</div>`;
 const tools=`<div class="row">${log.length?btn('pickMeal',icon('meals',16)+' Save meal','flat secondary'):''}${btn('add',icon('add',18)+' Add')}</div>`;
 const empty=`<div class="empty">${ink(dishes.bowl)}<h3>What did you eat?</h3><p class="hint">Scan a label or type a few foods together.</p>${btn('example','Try “2 eggs and 1 banana” '+icon('arrow',16))}</div>`;
 return `${paused?pauseView:(check?box('weigh','weight','Welcome back','Check in with your current weight.'):'')+overview()}
 <div class="title"><h3>Food log</h3>${paused?'':tools}</div>
 ${log.length?log.map((x,i)=>foodRow(x,i)).join(''):paused?'<p class="hint">No entries.</p>':empty}
 <div class="title"><h3>Training</h3>${btn('weigh',icon('weight',17)+(w?dec(w)+' lb':'Weigh in'),'flat secondary')}</div>
 ${trainingSummary()}`;
}
function mealsView(){
 const quick=(x,i,isMeal=false)=>`<div class="quick">${row(isMeal?'serve':'reuse',i,foodIcon(x),x.name,dec(x.g)+' g'+(isMeal?' per serving':x.state?' · '+x.state:''),`<span class="entryTotals"><b>${num(x.k)} kcal</b><small>${Number.isFinite(x.p)?(x.p>0&&x.p<.1?'&lt;0.1':dec(x.p))+' g protein':'Protein unknown'}</small></span>`)}${btn(isMeal?'quickMeal':'quickFood',icon('add',20),'icon',i,'Log '+dec(x.g)+' g '+x.name)}</div>`;
 return `<div class="title"><h1>Meals</h1>${btn('build',icon('add',18)+' Create')}</div>
 <p class="hint">Tap + to log the amount shown. Tap the name to change the portion.</p>
 <div class="title"><h3>Saved meals</h3><small>kcal</small></div>
 ${s.meals.map((m,i)=>quick(E.recipe(m.name,m.items,m.yieldG,m.portion),i,true)).join('')||`<div class="empty">${ink(dishes.bowl)}<h3>Save your first meal</h3><p class="hint">Pick foods from your log or enter ingredients.</p>${btn('build','Create meal','primary')}</div>`}
 <div class="title"><h3>Recent foods</h3></div>
 ${recent().map((x,i)=>quick(x,i)).join('')||'<p class="hint">Foods you log will appear here.</p>'}`
}

function trendsView(){
 const ds=Array.from({length:7},(_,i)=>E.shift(today(),i-6)),data=ds.map(d=>foods(d).length?E.sum(foods(d)).k:null),logged=data.filter(v=>v!==null),max=Math.max(1,...logged),dates=Object.keys(s.weights).sort().slice(-30),ws=dates.map(d=>s.weights[d]),minW=Math.min(...ws),range=Math.max(1,Math.max(...ws)-minW);
 const pts=ws.map((w,i)=>[6+i*278/Math.max(1,ws.length-1),96-83*(w-minW)/range]);
 return `<div class="title"><h1>Trends</h1>${btn('weigh',icon('add',16)+' Weigh in')}</div>
 <div class="stack"><div class="card"><h4>Last 7 days</h4><h2 style="margin:8px 0">${logged.length?num(logged.reduce((a,b)=>a+b,0)/logged.length)+' kcal / day':'No food logged yet'}</h2><small>Average for ${logged.length} days with entries</small>
 <div class="week">${ds.map((d,i)=>btn('jump',`<small>${data[i]===null?'·':num(data[i])}</small><i style="height:${(data[i]||0)/max*70}px;opacity:${data[i]===null?.2:1}"></i><small>${short(d,{weekday:'narrow'})}</small>`,'slot',d,short(d))).join('')}</div>
 <div class="between">${['BJJ','Lifting','Rest'].map(t=>`<small>${t} · ${ds.filter(d=>s.work[d]?.includes(t)).length}</small>`).join('')}</div></div>
 ${trendSummary()}<div class="card"><div class="between"><h3>Body weight</h3><small>${s.profile.goal?'Goal '+s.profile.goal+' lb':''}</small></div>
 ${ws.length?`<h2 style="margin-top:10px">${dec(ws.at(-1))} lb</h2>`:'<p class="hint">Add your first weight to start a chart.</p>'}
 ${ws.length>1?`<svg viewBox="0 0 290 110" class="chart" aria-label="Weight over the last ${ws.length} weigh-ins"><path d="M5 13H285M5 55H285M5 96H285" stroke="var(--line)"/><polyline points="${pts.join(' ')}" stroke="var(--green)" fill="none" stroke-width="2"/>${pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="var(--green)"/>`).join('')}</svg><div class="between"><small>${short(dates[0])}</small><small>${short(dates.at(-1))}</small></div>`:''}</div></div>
 <div class="title"><h3>Weigh-ins</h3></div>${dates.reverse().map(d=>row('weigh',d,tile('weight','green'),short(d,{year:'numeric',month:'short',day:'numeric'}),s.weights[d]+' lb',icon('edit',18))).join('')}`
}
function settings(){
 const p=s.profile,plan=currentPlan(),w=weight();
 return `<div class="title"><h1>Plan</h1></div><div class="stack">
 <div class="card stack"><div class="between"><h4>Daily target</h4><small>${modes[p.mode||"tdee"]}</small></div>
 <h1>${plan.target?num(plan.target)+' kcal':'Start your plan'}</h1><p class="hint">${plan.note} ${plan.limited&&plan.eta?'Estimated date at this pace: '+short(plan.eta,{month:'short',day:'numeric',year:'numeric'})+'.':''}</p>
 ${hasPlan(p)?`<div class="between"><small>${w?w+' lb':'No weight'} ${p.height?'· '+p.height+' cm':''}</small><small>${p.goal?p.goal+' lb by '+short(p.end):'Maintenance'}</small></div>`:''}${btn('setup',hasPlan(p)?'Change targets':'Set up targets','primary')}</div>
 ${box('weigh','weight','Weigh in','Update your weight and plan.','','green')}
 ${box('break','pause','Travel & breaks',s.resume?'Return on '+short(s.resume):'Pause logging and check in on return.','','gold')}
 ${box('ai','chat','Assistant',aiLabel())}
 ${box('appearance','rest','Dark mode',isDark()?'On':'Off')}
 ${box('about','diary','Sources & privacy','How estimates and data storage work.')}
 ${!android&&innerWidth<760?btn('swap',demo?'Use my diary':'Try sample diary','soft'):''}</div>`
}
