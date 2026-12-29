'use strict';
// Data uses grams and unrounded nutrient amounts. Round only for display.
const Engine = (() => {
const keys=['k','p','c','f'];
const examples = [
 // Name, kcal, protein, carbs, fat per 100 g, grams per piece, aliases, state
 ['Chicken breast',165,31,0,3.6,0,'chicken|chicken breasts|grilled chicken|roast chicken','cooked'],
 ['Chicken breast',120,22.5,0,2.6,0,'chicken|chicken breasts','raw'],
 ['Chicken thigh',209,26,0,10.9,0,'chicken thighs','cooked'],['Chicken thigh',144,18.6,0,7.9,0,'chicken thighs','raw'],
 ['White rice',130,2.7,28.2,.3,0,'rice|jasmine rice|basmati rice','cooked'],['White rice',365,7.1,80,.7,0,'rice|jasmine rice|basmati rice','raw'],
 ['Brown rice',123,2.7,25.6,1,0,'','cooked'],['Brown rice',367,7.5,76,3.2,0,'','raw'],
 ['Pasta',158,5.8,30.9,.9,0,'spaghetti|penne|linguine|noodles|macaroni','cooked'],['Pasta',371,13,74.7,1.5,0,'spaghetti|penne|linguine|noodles|macaroni','raw'],
 ['Salmon',206,22,0,12.4,0,'atlantic salmon|salmon fillet','cooked'],['Salmon',208,20.4,0,13.4,0,'atlantic salmon|salmon fillet','raw'],
 ['Ground beef 90/10',230,28.5,0,12,0,'ground beef|beef mince|lean ground beef','cooked'],['Ground beef 90/10',176,20,0,10,0,'ground beef|beef mince|lean ground beef','raw'],
 ['Sirloin steak',212,29,0,10,0,'steak|sirloin|beef','cooked'],['Sirloin steak',165,22,0,8,0,'steak|sirloin|beef','raw'],
 ['Shrimp',99,24,.2,.3,0,'prawns','cooked'],['Shrimp',85,20,0,.5,0,'prawns','raw'],
 ['Potato',93,2.5,21.2,.1,0,'potatoes|baked potato','cooked'],['Potato',77,2.1,17.5,.1,0,'potatoes','raw'],
 ['Sweet potato',90,2,20.7,.2,0,'sweet potatoes','cooked'],['Sweet potato',86,1.6,20,.1,0,'sweet potatoes','raw'],
 ['Broccoli',35,2.4,7.2,.4,0,'','cooked'],['Broccoli',34,2.8,6.6,.4,0,'','raw'],
 ['Rolled oats',379,13.2,67.7,6.5,0,'oatmeal|oats','raw'],['Rolled oats',71,2.5,12,1.5,0,'oatmeal|oats','cooked'],
 ['Quinoa',120,4.4,21.3,1.9,0,'','cooked'],['Quinoa',368,14,64,6,0,'','raw'],
 ['Egg',143,12.6,.7,9.5,50,'eggs|large eggs|large egg|boiled eggs|boiled egg'],
 ['Egg whites',52,10.9,.7,.2,33,'egg white'],['Banana',89,1.1,22.8,.3,118,'bananas|medium banana'],
 ['Apple',52,.3,13.8,.2,182,'apples|medium apple'],['Orange',47,.9,11.8,.1,131,'oranges'],
 ['Avocado',160,2,8.5,14.7,150,'avocados'],['Blueberries',57,.7,14.5,.3,0,'blueberry'],
 ['Strawberries',32,.7,7.7,.3,0,'strawberry'],['Grapes',69,.7,18.1,.2],['Pineapple',50,.5,13,.1],['Mango',60,.8,15,.4],
 ['Greek yogurt, nonfat',59,10.2,3.6,.4,0,'greek yogurt|nonfat greek yogurt|plain greek yogurt|greek yoghurt|yogurt'],
 ['Whole milk',61,3.2,4.8,3.3,0,'milk'],['Skim milk',34,3.4,5,.1],['Cottage cheese',98,11,3.4,4.3],
 ['Cheddar',403,25,1.3,33,28,'cheddar cheese|cheese'],['Mozzarella',280,28,3,17],['Parmesan',431,38,4,29],
 ['Peanut butter',588,25,20,50,0,'pb'],['Almonds',579,21.2,21.6,50],['Walnuts',654,15,14,65],
 ['Olive oil',884,0,0,100,0,'extra virgin olive oil|evoo|oil'],['Avocado oil',884,0,0,100],['Butter',717,.9,.1,81],
 ['Whole wheat bread',247,13,41,4.2,32,'bread|toast|whole grain bread|slices of bread|slice of bread'],
 ['Sourdough',272,10.8,51.9,2.4,50,'sourdough bread'],['Bagel',277,11,53,1.4,98,'bagels'],
 ['Flour tortilla',312,8,52,8,45,'tortillas|tortilla|flour tortillas'],['Corn tortilla',218,5.7,45,2.9,24,'corn tortillas'],
 ['Black coffee',1,.1,0,0,240,'coffee'],['Tofu',144,17,2.8,8.7,0,'firm tofu'],['Tuna in water',116,25.5,0,.8,0,'tuna|canned tuna'],
 ['Black beans',132,8.9,23.7,.5,0,'','cooked'],['Lentils',116,9,20,.4,0,'','cooked'],['Turkey breast',135,30,0,1,0,'turkey','cooked'],
 ['Carrot',41,.9,9.6,.2,61,'carrots'],['Spinach',23,2.9,3.6,.4],['Tomato',18,.9,3.9,.2,123,'tomatoes'],
 ['Cucumber',15,.7,3.6,.1],['Onion',40,1.1,9.3,.1],['Garlic',149,6.4,33,.5,3,'garlic cloves'],
 ['Mixed greens',20,2,3,.2,0,'lettuce|salad greens'],['Kimchi',15,1.1,2.4,.5],['Sugar',387,0,100,0,'white sugar'],
 ['Honey',304,.3,82.4,0],['Whey protein',400,80,10,5,30,'whey|protein powder|scoop of whey|scoops of whey'],
 ['Pizza, cheese',266,11,33,10,107,'pizza|slice of pizza|slices of pizza|cheese pizza'],['Potato chips',536,7,53,35,0,'chips'],
 ['Chicken nuggets',296,15,15,20,16,'nuggets|chicken nugget'],['Granola',471,10,64,20],['Water',0,0,0,0,240]
];
const db=examples.map(([name,k,p,c,f,each,aliases,state])=>({name,k,p,c,f,each,state,alias:[name.toLowerCase(),...(aliases||'').split('|').filter(Boolean)],g:100,source:'Generic estimate'}));
const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const shift=(s,n)=>{let d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return dateKey(d)};
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
const sum=xs=>Object.fromEntries(keys.map(k=>[k,xs.reduce((n,x)=>n+x[k],0)]));
const scale=(x,g)=>({...x,g,...Object.fromEntries(keys.map(k=>[k,x[k]*g/x.g]))});
const fmt=n=>Math.round(n*10)/10;
const valid=x=>x && typeof x.name==='string' && !!x.name.trim() && x.name.length<=90 && x.g>0 && Number.isFinite(x.g) && x.g<=50000 && keys.every(k=>Number.isFinite(x[k])&&x[k]>=0&&x[k]<=1e5);
const recipe=(name,items,yieldG,grams)=>scale({name,g:yieldG,...sum(items),source:'Saved meal',items:items.map(x=>({...x})),yieldG},grams);
function plan(p,w,today=dateKey()){
 let target=p.tdee,note='Maintenance includes your usual activity.',rate=0,limited=false,eta='';
 if(!target)return {target:0,note:'Set your TDEE to see a daily budget.'};
 if(p.goal&&w&&p.end){
  const span=days(today,p.end),delta=w-p.goal;
  if(delta<=0) note='Goal reached. Using maintenance.';
  else if(!(span>0))note='Choose a new date. Using maintenance for now.';
  else if(!p.height||p.goal*.45359237/((p.height/100)**2)<18.5||!p.adult)note='Weight-loss planning is unavailable for this profile. Using maintenance.';
  else{
    const requested=3500*delta/span;
    const deficit=Math.min(requested,500,Math.max(0,target-1500),target*.2);
    target=Math.round(target-deficit);rate=deficit/500;limited=requested>deficit+.1;
    eta=deficit?shift(today,Math.ceil(3500*delta/deficit)):'';
    note=deficit?(limited?'That date is too soon for this plan. ':'')+'About '+(rate<.1?'<0.1':fmt(rate))+' lb/week at a '+Math.round(deficit)+' kcal daily deficit.':'No deficit suggested. Review your TDEE and goal with a clinician.';
  }
 }
 return {target,note,limited,eta,rate}
}
const latest=(weights,day)=>Object.keys(weights).filter(d=>d<=day).sort().at(-1);
const needsCheck=(s,today)=>!!(s.resume&&s.resume<=today&&!(s.weights[today]||s.skip===today))||(!s.resume&&!!s.last&&days(s.last,today)>=3&&(!s.skip||s.skip<s.last)&&!(latest(s.weights,today)>=shift(s.last,1)));
const normalize=t=>t.toLowerCase().trim().replace(/[.!?]+$/,'').replace(/\b(one|two|three|four|five|six|half a|half an|an|a)\b/g,x=>({one:1,two:2,three:3,four:4,five:5,six:6,'half a':.5,'half an':.5}[x]||1)).replace(/[ ]+/g,' ');
function amount(t){
 const m=t.match(/(\d+(?:\.\d+)?|\.\d+)\s*(kilograms?|kg|grams?|gr|g|ounces?|oz|pounds?|lbs?|tbsp|tablespoons?|tsp|teaspoons?|cups?|servings?|scoops?)\b/i);
 if(!m)return null;
 const u=m[2].toLowerCase(), num=+m[1], factor=/^k/.test(u)?1000:/^o/.test(u)?28.349523125:/^(lb|pound)/.test(u)?453.59237:1;
 return {g:num*factor,u,num,raw:m[0]};
}
function parsePart(t,saved=[]){
 let a=amount(t), state=/\b(raw|dry|uncooked|unprepared)\b/.test(t)?'raw':/\b(cooked|boiled|roasted|grilled|baked|steamed)\b/.test(t)?'cooked':'';
 const q=t.replace(a?.raw||'','').replace(/^(?:and |i |just |had |ate |log |add |please |my |about |another |for (?:dinner|lunch|breakfast) |of )+/,'').replace(/\b(?:raw|uncooked|unprepared|cooked|dry|roasted|grilled|baked|steamed|boiled|for dinner|for lunch|for breakfast|today)\b/g,'').replace(/\s+/g,' ').trim();
 let count=q.match(/^(\d+(?:\.\d+)?|\.\d+)(?:\s*x)?\s+/);
 let food=q.slice(count?.[0].length||0).replace(/^of /,'').trim();
 const meal=saved.find(m=>m.name.toLowerCase()===food||m.name.toLowerCase()===t);
 if(meal&&!state){
  if(a&&/^(t|cup|scoop)/.test(a.u))return {};
  const g=a&&!/^serv/.test(a.u)?a.g:(a?.num??(count?+count[1]:1))*meal.portion;
  return {item:recipe(meal.name,meal.items,meal.yieldG,g)}
 }
 let opts=db.filter(x=>x.alias.includes(food));
 if(!opts.length)return {};
 if(!state&&opts.length>1)return {choice:opts,food,a};
 let x=opts.find(x=>!state||x.state===state||!x.state);
 if(!x)return {};
 let g=a?.g,guess=!a&&(!count||!x.each);
 if(!a)g=x.each?(count?+count[1]:1)*x.each:count?+count[1]:100;
 if(a&&/^serv|^scoop/.test(a.u)){if(!x.each)return {};g=x.each*a.num;guess=true}
 if(a&&/^t/.test(a.u)){
  const tbsp=({'Olive oil':13.5,'Avocado oil':14,'Peanut butter':16,Butter:14.2,Honey:21,Sugar:12.5})[x.name];
  if(!tbsp)return {};g=a.num*tbsp/(/^tsp|^tea/.test(a.u)?3:1)
 }
 if(a&&/^cup/.test(a.u)){
  const cup=({'White rice':state==='raw'?185:158,'Brown rice':state==='raw'?185:195,'Rolled oats':state==='raw'?81:234,'Whole milk':244,'Black coffee':237,Blueberries:148,Water:237})[x.name];
  if(!cup)return {};g=a.num*cup;guess=true;
 }
 let {alias,each,...clean}=x;
 return {item:scale(clean,g),guess:guess||(!a&&!['Egg','Egg whites','Banana','Apple','Orange'].includes(x.name))}
}
function parse(t,saved=[]){
 const raw=normalize(t).replace(/[()]/g,' ').replace(/ +/g,' ').trim().replace(/^(?:(?:please|log|i|just|had|ate|add|for breakfast|for dinner|for lunch)\s+)+/,'').replace(/(\d),(\d{3})\b/g,'$1$2');
 const parts=raw.split(/\s*(?:[,;+\n]|\band\b|\bwith\b|\bplus\b)\s*/).filter(Boolean);
 for(let i=0;i<parts.length;i++){
  const first=amount(parts[i]);
  if(!first)continue;
  const cut=parts[i].indexOf(first.raw)+first.raw.length,tail=parts[i].slice(cut),next=amount(tail);
  if(next&&tail.indexOf(next.raw)>1){
   const idx=cut+tail.indexOf(next.raw);parts.splice(i,1,parts[i].slice(0,idx).trim(),parts[i].slice(idx).trim())
  }
 }
 const out=parts.map(z=>parsePart(z,saved));
 return {items:out.map(o=>o.item).filter(valid),guesses:out.some(o=>o.guess),unknown:parts.filter((z,i)=>!valid(out[i].item)&&!out[i].choice),choices:out.map((o,i)=>({...o,index:i})).filter(o=>o.choice),parts};
}
function localMatch(text,raw){
 const a=amount(text),g=a&&/^(g|kg|kilogram|o|lb|pound)/.test(a.u)?a.g:0;
 const clean=t=>t.toLowerCase().replace(/[^a-z0-9' -]+/gi,' ').replace(/\b(?:i|ate|have|had|just|please|today|of|some|log|add|my|earlier|for|about|around|lunch|breakfast|dinner|was|it|a|an|the)\b/g,' ').replace(/\s+/g,' ').trim().slice(0,90);
 const source=clean(text.replace(a?.raw||'','')),name=clean(raw.replace(/^food( name)?:/i,''));
 const model=!!name&&name.length>1&&!/\d/.test(name)&&name.split(' ').every(w=>source.split(' ').includes(w))&&name.split(' ').length>=Math.min(2,source.split(' ').length);
 return {name:model?name:source,g,model}
}
function effectiveBase(labelG,before,after){
 if(!Number.isFinite(before)||!Number.isFinite(after)||before<=0||after<=0)return 0;
 return labelG*after/before
}
function parseLabel(text){
 const clean=text.replace(/[,](?=\d\b)/g,'.').replace(/[|]/g,' ');
 const find=re=>{const m=clean.match(re);return m?+m[1]:null};
 return {name:'',g:find(/(?:serving size|serving|per|portion)[^\n]{0,60}?[ (](\d+(?:\.\d+)?)\s*[gq9](?:\b|\))/i)??find(/\((\d+(?:\.\d+)?)\s*[gq9]\)/i),
 k:find(/\bcalories\s*:?\s*(\d+(?:\.\d+)?)/i)??find(/(\d+(?:\.\d+)?)\s*kcal/i),
 p:find(/\bprotein\s*:?[\s<]*(\d+(?:\.\d+)?)/i),c:find(/\b(?:total\s+)?carb(?:ohydrate)?s?\s*:?[\s<]*(\d+(?:\.\d+)?)/i),
 f:find(/(?:total\s+fat|(?:^|\n)\s*fat)\s*:?[\s<]*(\d+(?:\.\d+)?)/i),source:'Label'};
}
function fromOFF(product,code){
 const n=product?.nutriments;if(!n||product.nutrition_data_per==='serving'&&!product.serving_quantity)return null;
 const read=k=>n[k+'_100g']==null||n[k+'_100g']===''?null:+n[k+'_100g'];
 const item={name:[product.brands?.split(',')[0],product.product_name_en||product.product_name].filter(Boolean).join(' ').slice(0,90),g:100,k:read('energy-kcal')??(read('energy-kj')!=null?read('energy-kj')/4.184:null),p:read('proteins'),c:read('carbohydrates'),f:read('fat'),source:'Open Food Facts',code};
 return item.name&&item.k!=null?item:null
}
return {keys,db,dateKey,shift,days,sum,scale,fmt,valid,recipe,plan,latest,needsCheck,parse,parsePart,amount,parseLabel,fromOFF,effectiveBase,localMatch}
})();
if(typeof module!=='undefined')module.exports=Engine;
