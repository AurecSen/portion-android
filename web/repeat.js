'use strict';
// The diary is the source of truth. Rebuild on save, edit, delete, undo or profile change.
let pantry=null,matchesShown=[],chosenRepeat=null;
const foodKey=t=>String(t||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9%]+/g,' ').trim();
const portionText=(x,g=x.g)=>[dec(g)+' g',x.state,x.name].filter(Boolean).join(' ');
function historyIndex(){
 if(pantry)return pantry;
 const seen=new Map();
 function add(item,source,date){
  if(!E.valid(item))return;
  const {loggedAt,at,time,zone,offsetMinutes,...x}=item;
  const name=foodKey(x.name);
  if(!name)return;
  const id=name+'|'+(x.state||'');
  if(seen.has(id)){seen.get(id).uses++;return}
  seen.set(id,{item:x,name,date,uses:1,source,words:name.split(' ')})
 }
 for(const d of Object.keys(s.foods).sort().reverse()){
  const entries=s.foods[d];
  for(let i=entries.length-1;i>=0;i--)add(entries[i],'History',d)
 }
 for(const meal of s.meals){
  const portion=E.recipe(meal.name,meal.items,meal.yieldG,meal.portion);
  if(meal.evidence)portion.evidence=meal.evidence;
  add(portion,'Meals','')
 }
 for(const m of s.meals)for(const food of m.items)add(food,'Ingredient','');
 for(const row of [...seen.values()])if(row.item.items)for(const food of row.item.items)add(food,'Ingredient',row.date);
 return pantry=[...seen.values()]
}
function parseRepeat(text){
 const z=T.when(text,day);
 if(z.error||z.future||z.date>today()||/[?]/.test(text)||/^(what|can|should|when|how|did|i might|edit|delete|change|please change|save|remove|search|find|look up|estimate|if|make|do not|no |actually|why|is )\b/i.test(text))return;
 const state=z.text.match(/\b(cooked|uncooked|raw|dry)\b/i)?.[1].toLowerCase().replace('uncooked','raw')||'';
 const a=E.amount(z.text);
 if(a&&!/^(?:g|k|o|pound|lb)/.test(a.u))return;
 const name=foodKey(z.text.replace(a?.raw||'','').replace(/\b(cooked|uncooked|raw|dry)\b/ig,'')
  .trim().replace(/^(?:(?:i|ate|had|just|my|the|of|another|log|add|usual|same|repeat|please)\s+)+/i,'').replace(/\s+again$/i,''));
 return {name,z,state,a}
}
function suggestHistory(){
 const tray=$('repeats'),text=val('ask');
 const query=chat&&!shots.length&&!reading&&!onBreak()&&text&&parseRepeat(text);
 const key=query?.name;
 if(chosenRepeat&&text!==chosenRepeat.text)chosenRepeat=null;
 if(!key||key.length<2||chosenRepeat){
  tray.hidden=true;tray.innerHTML='';matchesShown=[];return
 }
 const parts=key.split(' ');
 matchesShown=historyIndex().filter(r=>(!query.state||r.item.state===query.state)&&parts.every(part=>r.words.some(w=>w.startsWith(part))))
  .map(r=>({...r,grams:query.a?.g||r.item.g,rank:(r.name===key?200:r.name.startsWith(key)?60:0)+Math.min(25,r.uses*3)+(r.source==='Ingredient'?0:30)}))
  .sort((a,b)=>b.rank-a.rank).slice(0,5);
 tray.hidden=!matchesShown.length;
 tray.innerHTML=matchesShown.map(({item:x,grams,source},i)=>btn('fillRepeat',`<strong>${esc(x.name)}</strong><small>${esc([x.state||source,dec(grams)+' g',num(x.k*grams/x.g)+' kcal'].join(' · '))}</small>`,'repeatItem',i)).join('')
}
function fillRepeat(i){
 const m=matchesShown[+i];if(!m)return;
 const q=parseRepeat(val('ask'));if(!q)return;
 const text=portionText(m.item,m.grams);
 const prefix=[q.z.explicit?q.z.date:'',q.z.time||q.z.period].filter(Boolean).join(' ');
 $('ask').value=(prefix?prefix+' ':'')+text;
 chosenRepeat={item:m.item,text:val('ask'),grams:m.grams,z:q.z};
 resizeDraft();$('ask').focus();
 const begin=prefix?prefix.length+1:0;$('ask').setSelectionRange(begin,begin+String(dec(m.grams)).length)
}
function repeatFood(text){
 if(choice||onBreak()||!text)return false;
 const q=parseRepeat(text);if(!q)return false;
 const {z,state,name,a}=q;
 const chosen=chosenRepeat?.text===text?chosenRepeat:null;
 const last=/^(?:repeat (?:the |my )?last (?:food|entry|meal)|same as last time|same again)$/i.test(text.trim());
 const catalog=historyIndex();
 const matched=catalog.filter(r=>r.name===name&&(!state||state===r.item.state)&&r.source!=='Ingredient');
 const isSaved=s.meals.some(m=>foodKey(m.name)===name);
 if(!chosen&&!last&&(isSaved||matched.length!==1))return false;
 const x=chosen?.item||(last?catalog.find(r=>r.source==='History'&&(!/meal/i.test(text)||r.item.items))?.item:matched[0]?.item);
 if(!x)return false;
 const dest=chosen?.z||z;
 const entry=E.scale(x,chosen?.grams??a?.g??x.g);
 if(!E.valid(entry))return false;
 chosenRepeat=null;applyLog({date:dest.date,time:dest.time,period:dest.period,foods:[entry]},text,'History');return true
}
