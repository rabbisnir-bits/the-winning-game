// Builds the shared 3D kit and every realistic game, then adds their entry points to games.js.
import {readFileSync, writeFileSync} from 'node:fs';
import {buildSync, transformSync} from 'esbuild';
const out = process.argv[2] || 'public', get = f => readFileSync(f, 'utf8'), GAMES = ['road'];
writeFileSync(out + '/kit.js', buildSync({
  stdin: {contents: "import * as THREE from 'three';\nimport {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';\n" + get('kit/kit.js'), resolveDir: process.cwd()},
  bundle: true, target: 'es2020', minify: true, write: false, banner: {js: '/*!\n' + get('node_modules/three/LICENSE') + '*/'}
}).outputFiles[0].text);
let add = '\n' + get('kit/bridge.js');
for (const g of GAMES) {
  writeFileSync(`${out}/${g}.js`, transformSync(`(()=>{\n${['rules', 'scene', 'mount'].map(f => get(`${g}/${f}.js`)).join('\n')}\n})();`, {minify: true, target: 'es2020'}).code);
  add += '\n' + get(`${g}/bridge.js`);
}
const games = get(out + '/games.js');
if (games.includes('const vistaCss')) throw Error('3D games are already installed');
writeFileSync(out + '/games.js', games + add);
console.log('3D games ready:', GAMES.join(', '));
