import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const src=name=>read('web/'+name,'utf8');
const page=src('index.html').replace('/*CSS*/',()=>src('style.css')).replace('/*ENGINE*/',()=>src('engine.js')).replace('/*UI*/',()=>src('art.js')+'\n'+src('ui.js')).replace('/*VISION*/',()=>src('barcode.js')+'\n'+src('vision.js')).replace('/*MAIN*/',()=>src('main.js')+'\n'+src('actions.js'));
mkdirSync('build/assets',{recursive:true});
write('build/assets/index.html',page);
write('build/Portion-PC.html',page);
