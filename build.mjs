import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const src=name=>read('web/'+name,'utf8');
const page=src('index.html').replace('/*CSS*/',()=>src('style.css')+'\n'+src('chat.css')).replace('/*ENGINE*/',()=>src('engine.js')+'\n'+src('training.js')).replace('/*UI*/',()=>src('art.js')+'\n'+src('ui.js')).replace('/*VISION*/',()=>src('barcode.js')+'\n'+src('vision.js')).replace('/*MAIN*/',()=>['schedule.js','logging.js','raia.js','main.js','repeat.js','meal-chat.js','chat.js','outbox.js','actions.js'].map(src).join('\n'));
mkdirSync('build/assets',{recursive:true});
write('build/assets/index.html',page);
write('build/Portion-PC.html',page);
