const E=require('../web/engine.js'),decode=require('../web/barcode.js'),assert=require('node:assert/strict');
const test=require('node:test'),k=t=>E.sum(E.parse(t).items).k;
test('Raw and cooked rice and chicken have distinct bases',()=>{
 assert.equal(k('100g cooked rice'),130);assert.equal(k('100g uncooked rice'),365);
 assert.equal(k('50 g raw chicken breast'),60);assert.equal(k('150 g grilled chicken'),247.5);
 assert.equal(E.parse('180g cooked chicken, 150g rice').choices[0].food,'rice')
});
test('Natural log, units and no dropped unknowns',()=>{
 assert.equal(k('I ate 180g cooked chicken and 150g cooked rice'),492);
 assert(Math.abs(k('I had two eggs and a banana')-248.02)<.001);
 assert.equal(k('1 kg cooked rice'),1300);
 assert(Math.abs(k('4oz cooked chicken')-187.10685)<.01);
 assert.equal(E.parse('2 eggs, 1 mystery thing').unknown.length,1);
 assert.equal(E.parse('rice 150g').choices[0].a.g,150)
});
test('Finished yield changes serving density, preserves ingredient total',()=>{
 let items=E.parse('100g dry rice + 200g raw chicken').items;
 assert.equal(E.recipe('Bowl',items,500,250).k,302.5);
 assert.equal(E.recipe('Bowl',items,500,500).k,605);
 assert.equal(E.parse('125g bowl',[{name:'Bowl',items,yieldG:500,portion:250}]).items[0].k,151.25);
});
test('Label per-serving scaling and missing values',()=>{
 const x=E.parseLabel('Serving size 2/3 cup (55g)\nCalories 230\nTotal Fat 8g 10%\nTotal Carbohydrate 37g 13%\nProtein 3g');
 assert.deepEqual([x.g,x.k,x.p,x.c,x.f],[55,230,3,37,8]);
 assert.equal(E.scale(x,82.5).k,345);assert.equal(E.parseLabel('Calories 100').p,null);
 assert(!E.valid({...x,name:'bad',c:NaN}));assert(!E.valid({...x,name:'bad',g:-1}));
});
test('Confirmed product normalization',()=>{
 const x=E.fromOFF({brands:'Example',product_name:'Rice',nutriments:{'energy-kcal_100g':360,proteins_100g:7,carbohydrates_100g:80,fat_100g:1}},'123');
 assert.equal(E.scale(x,25).k,90);assert.equal(E.fromOFF({nutriments:{}}),null);
});
test('EAN checksum validation and UPC prefix',()=>{
 const run='111'+'3211'+'1411'+'3211'+'2122'+'2122'+'2122'+'11111'+'3211'+'3211'+'3211'+'1114'+'1411'+'1114'+'111';
 // Encode UPC 036000291452 as EAN 0036000291452
 const L=['3211','2221','2122','1411','1132','1231','1114','1312','1213','3112'];
 const encode=t=>[...('111'+[...t.slice(0,6)].map(d=>L[d]).join('')+'11111'+[...t.slice(6)].map(d=>L[d]).join('')+'111')].map(d=>+d*3);
 assert.equal(decode(encode('036000291452')),'0036000291452');assert.equal(decode(encode('036000291451')),'');
});
test('Adult plan constraints, deadline, maintenance and rollover',()=>{
 const t='2026-12-29',p={adult:true,goal:165,end:E.shift(t,70),height:173,tdee:2400};
 assert.equal(E.plan(p,175,t).target,1920);assert.equal(E.plan({...p,tdee:2600},175,t).target,2100);
 assert(E.plan({...p,end:E.shift(t,1)},175,t).limited);
 assert.equal(E.plan({...p,tdee:1600},175,t).target,1500);
 assert.equal(E.plan({...p,goal:95},175,t).target,2400);assert.equal(E.plan(p,163,t).target,2400);
 assert.equal(E.plan({...p,adult:false},175,t).target,2400);assert.equal(E.plan(p,175,p.end).target,2400);
 assert.equal(E.shift(t,3),'2027-01-01')
});
test('Return check-in and unplanned gap',()=>{
 let s={last:'2026-12-26',weights:{}},t='2026-12-29';assert(E.needsCheck(s,t));s.resume='2027-01-01';assert(!E.needsCheck(s,t));assert(E.needsCheck(s,s.resume));s.weights[s.resume]=177;assert(!E.needsCheck(s,s.resume))
});
