const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const width of [360,393,430]){
   const p=await browser.newPage({viewport:{width,height:790},hasTouch:true,isMobile:true});
   p.setDefaultTimeout(3500);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(pathToFileURL(resolve('Setbook-preview.html')).href);
   const tap=a=>p.locator('[data-a="'+a+'"]').first().tap();
   const verify=async s=>{
    await p.locator('main[data-screen="'+s+'"]').waitFor();
    const overflow=await p.locator('header,#view,footer').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.tagName+':'+n.scrollWidth+'/'+n.clientWidth));
    assert.deepEqual(overflow,[],width+' '+s+' '+overflow);
   };
   await verify('train');await tap('import');
   await p.locator('#paste').fill('Monday · Upper body\nBench press 1 x 8 @ 60 lb, rest 2 min\nSeated row 2 x 10 @ 40 lb');
   await p.locator('#paste').evaluate(el=>el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertFromPaste'})));
   await verify('review');await tap('saveStart');await verify('work');
   await tap('weight:1');await tap('rep:-1');
   assert.equal(await p.locator('#countR').textContent(),'7');
   await p.locator('footer .primary').tap();await p.getByRole('heading',{name:'Seated row'}).waitFor();
   await verify('work');await p.locator('#timer:visible').waitFor();await tap('undoLast');
   await p.getByRole('heading',{name:'Bench press'}).waitFor();
   await p.locator('footer .primary').tap();await tap('finish');await tap('saveWork');await verify('train');
   await tap('quick');await verify('picker');await p.locator('#query').fill('Push-up');
   await p.locator('#choices [data-a^="selectLift:"]').first().tap();await tap('useLifts');await verify('work');
   await p.locator('footer .primary').tap();await tap('finish');await p.locator('#keepWorkout').check();await tap('saveWork');await verify('train');
   await p.reload();await p.getByRole('heading',{name:'Push-up'}).waitFor();
   assert.deepEqual(errors,[]);await p.close();console.log('Passed '+width+'px');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
