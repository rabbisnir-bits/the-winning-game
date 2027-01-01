import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {runInNewContext} from 'node:vm';
const {journey,travel}=runInNewContext(readFileSync(new URL('rules.js',import.meta.url),'utf8')+'\n;({journey,travel})');
for(let level=1;level<=12;level++)for(const fps of [30,60,90]){
 const s=journey(level),log=[];
 for(let i=0;i<fps*90&&!s.done;i++){const n=s.rocks.find(r=>r.y>s.dist-.1);travel(s,1/fps,{held:1,x:!n?.5:n.x<.5?.76:.24},e=>log.push(e))}
 assert.ok(s.done);assert.equal(s.bumps,0,'level '+level+' cannot be driven cleanly');assert.equal(log.filter(e=>e==='arrive').length,1);
}
const idle=journey(1);for(let i=0;i<9000&&!idle.done;i++)travel(idle,1/60,{},()=>{});
assert.ok(idle.done&&idle.bumps>5,'looking away should pull the car into the rocks');
console.log('Eyes on the road: every level can be driven cleanly; an idle driver hits '+idle.bumps+' rocks and still arrives.');
