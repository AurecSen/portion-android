const test=require('node:test'),assert=require('node:assert/strict'),E=require('../web/engine.js');
test('Raw label applies to cooked weight using actual measured yield',()=>{
 const rice=E.parse('100g dry rice').items[0];
 const grams=E.effectiveBase(100,200,600);
 assert.equal(grams,300);assert.equal(E.scale({...rice,g:grams},150).k,182.5);
 assert.equal(E.effectiveBase(100,0,600),0)
});
test('Scanned g read as 9 in parentheses and a 55 g weight',()=>{
 assert.equal(E.parseLabel('Serving size 1 cup (559)\nCalories 230').g,55);
 assert.equal(E.parseLabel('Serving Size (59g)').g,59)
});
test('Clarified amount keeps the ingredient together',()=>{
 assert.equal(E.parse('cooked 120g rice').items[0].k,156);
 assert.equal(E.parse('150g chicken cooked 100g rice raw').items.length,2)
});
