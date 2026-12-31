import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {runInNewContext} from 'node:vm';
const source=readFileSync('scene.js','utf8')+'\n'+readFileSync('route.js','utf8');
const {advance,crossing}=runInNewContext(source+'\n;({advance,crossing})');
for(let level=1;level<=12;level++)for(let attempt=0;attempt<15;attempt++){
 const s=crossing(level,attempt,'demo'),events=[];
 assert.equal(s.buoys.length,16);
 for(let i=0;i<3000&&s.mode==='demo';i++)advance(s,1/60,{},e=>events.push(e));
 assert.equal(s.got,16);
 assert.equal(s.mode,'finish');
 assert.equal(events.filter(e=>e==='pass').length,16);
 assert.equal(events.filter(e=>e==='finish').length,1);
 assert.ok(s.speed>10);
}
const unattended=crossing(1,0,'run'),events=[];
for(let i=0;i<3000;i++)advance(unattended,1/60,{},e=>events.push(e));
assert.equal(unattended.mode,'crash');
assert.equal(events.filter(e=>e==='hit').length,1);
assert.ok(!events.includes('finish'));
const fresh=crossing(1,1,'run');
assert.equal(fresh.got+fresh.hits+fresh.z,0);
console.log('Passed 180 crossings, collision and fresh start.');
