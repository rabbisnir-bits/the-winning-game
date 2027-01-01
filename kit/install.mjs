// Builds the shared 3D kit and every realistic game, then adds their entry points to games.js.
import {readFileSync, writeFileSync} from 'node:fs';
import {buildSync, transformSync} from 'esbuild';
const out = process.argv[2] || 'public', get = f => readFileSync(f, 'utf8'), GAMES = {road: ['rules', 'scene', 'mount'], doors: ['game'], street: ['game'], golf: ['game'], rails: ['game'], jam: ['game'], plates: ['game'], four: ['game'], jar: ['game'], tree: ['game'], wall: ['game'], roads: ['game']};
writeFileSync(out + '/kit.js', buildSync({
  stdin: {contents: "import * as THREE from 'three';\nimport {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';\n" + get('kit/kit.js'), resolveDir: process.cwd()},
  bundle: true, target: 'es2020', minify: true, write: false, banner: {js: '/*!\n' + get('node_modules/three/LICENSE') + '*/'}
}).outputFiles[0].text);
let add = '\n' + get('kit/bridge.js');
for (const [g, parts] of Object.entries(GAMES)) {
  writeFileSync(`${out}/${g}.js`, transformSync(`(()=>{\n${parts.map(f => get(`${g}/${f}.js`)).join('\n')}\n})();`, {minify: true, target: 'es2020'}).code);
  add += '\n' + get(`${g}/bridge.js`);
}
let games = get(out + '/games.js');
// Card 18 asks two questions before the hole. Give the hole its own name, so the 3D one can stand in for it.
{ const a = games.indexOf('PLAY[18]=(st,win)=>pick18(st,()=>{'), b = games.indexOf('\n/* 28', a), part = games.slice(a, b).trimEnd(); if (a < 0 || b < 0 || !part.endsWith('})});')) throw Error('Unexpected card 18 source');
  games = games.slice(0, a) + part.replace('PLAY[18]=(st,win)=>pick18(st,()=>{', 'const hole18=(st,win)=>{').slice(0, -5) + '})};\n' + games.slice(b); }
if (games.includes('const vistaCss')) throw Error('3D games are already installed');
writeFileSync(out + '/games.js', games + add);
console.log('3D games ready:', Object.keys(GAMES).join(', '));
