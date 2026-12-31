import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {runInNewContext} from 'node:vm';
const {advance,crossing}=runInNewContext(readFileSync('route.js','utf8')+'\n;({advance,crossing})');
let runs=0,clean=0,time=0;
for(let level=1;level<=12;level++)for(let attempt=0;attempt<15;attempt++){
 const s=crossing(level,attempt,'demo'),events=[];runs++;
 assert.equal(s.buoys.length,16);
 for(let i=0;i<9000&&s.mode==='demo';i++)advance(s,1/60,{},e=>events.push(e));
 if(process.env.V&&!(s.mode==='finish'&&s.got===16))console.log(level,attempt,s.mode,s.got,s.hits,s.elapsed.toFixed(0));
 if(s.mode==='finish'&&s.got===16){clean++;time+=s.elapsed;
  assert.equal(events.filter(e=>e==='pass').length,16);
  assert.equal(events.filter(e=>e==='finish').length,1)}
}
console.log(`Autopilot reached every light on ${clean} of ${runs} crossings, ${(time/clean).toFixed(0)} seconds on average.`);
assert.ok(clean===runs,'some crossings are too tight');
// steering away from the lights counts as misses, and never blocks the finish
const wide=crossing(1,0,'run');wide.course=[];for(let i=0;i<20000&&wide.mode==='run';i++)advance(wide,1/60,{},()=>{});
assert.equal(wide.mode,'finish');assert.equal(wide.got+wide.hits,16);assert.ok(wide.hits>0);
const wall=crossing(1,0,'run'),events=[];wall.course.push({x:0,z:-30,r:9});
for(let i=0;i<900;i++)advance(wall,1/60,{},e=>events.push(e));
assert.equal(wall.mode,'crash');assert.equal(events.filter(e=>e==='hit').length,1);assert.ok(!events.includes('finish'));
const fresh=crossing(1,1,'run');assert.equal(fresh.got+fresh.hits+fresh.z,0);
console.log('Misses, collision and fresh start are right.');
