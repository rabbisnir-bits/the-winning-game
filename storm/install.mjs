// Keep the protected archive intact. Only replace the card 87 entry point after unpacking.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {buildSync} from 'esbuild';
const out=process.argv[2]||'public';
const get=name=>readFileSync('storm/'+name,'utf8');
const source=['route','scene','helm','pilot'].map(file=>get(file+'.js')).join('\n');
const bundle=buildSync({
 stdin:{contents:"import * as T from 'three';\nimport {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';\nconst THREE=T;\n"+source,resolveDir:process.cwd()},
 bundle:true,target:'es2020',minify:true,write:false,
 banner:{js:'/*!\n'+readFileSync('node_modules/three/LICENSE','utf8')+'*/'}
}).outputFiles[0].text;
const games=readFileSync(out+'/games.js','utf8');
const start=games.indexOf('PLAY[87]=');
const end=games.indexOf('\n',games.indexOf('window.__sail=',start));
if(start<0||end<=start||!games.slice(start,end).endsWith('};')||games.indexOf('PLAY[87]=',start+1)!==-1)throw Error('Unexpected card 87 source');
const fallback=games.slice(start,end).replace('PLAY[87]=','const sailFallback=');
writeFileSync(out+'/games.js',games.slice(0,start)+fallback+'\n'+get('bridge.js')+games.slice(end));
const reva=readFileSync(out+'/reva.js','utf8');
writeFileSync(out+'/reva.js',reva.replace('Look ahead to the next opening. Start steering early. You can change your course even when the wind won’t change.','Aim for the glowing green buoys and steer clear of rocks. You can’t control the wind. You can steer the boat.'));
mkdirSync(out+'/storm',{recursive:true});
writeFileSync(out+'/storm.js',bundle);
writeFileSync(out+'/storm/index.html',get('shell.html'));
console.log('Sail the storm ready',bundle.length);
