const E=require('../web/engine.js'),assert=require('node:assert/strict'),test=require('node:test');
test('A model cannot change the typed weight or introduce another food',()=>{
 const t='I ate 240 grams of tomato soup.';
 assert.deepEqual(E.localMatch(t,'I ate 36 pieces of tomato soup.'),{name:'tomato soup',g:240,model:false});
 assert.deepEqual(E.localMatch(t,'Chicken noodle soup'),{name:'tomato soup',g:240,model:false});
 assert.deepEqual(E.localMatch(t,'Tomato soup'),{name:'tomato soup',g:240,model:true});
});
test('A search phrase never substitutes grams for ounces',()=>{
 assert(Math.abs(E.localMatch('I had 8oz of tomato soup','Tomato soup').g-226.796)<.001)
});
