// The rules of the crossing, with no drawing in them. Metres and seconds; the boat starts by heading to -z.
// The sea is open: the player turns the boat, and rocks stand between sixteen lights.
function seeded(n){let a=n>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const TOTAL=16,turnBy=a=>Math.atan2(Math.sin(a),Math.cos(a));
function crossing(level,attempt,mode){
 const rng=seeded(85267+level*79+attempt*2141),L=Math.max(0,Math.min(11,level-1)),buoys=[],rocks=[];
 let dir=(rng()-.5)*.3,a={x:0,z:0};
 for(let j=0;j<TOTAL;j++){
  if(j)dir=Math.max(-.7,Math.min(.7,dir+(rng()-.5)*(.7+L*.045)));
  const ux=Math.sin(dir),uz=-Math.cos(dir),far=(j?46:42)+rng()*9,b={x:a.x+ux*far,z:a.z+uz*far,ux,uz,turn:rng()*9};
  // up to two rocks near the line, the rest are scenery to either side
  const close=j?1+(rng()<.15+L*.07?1:0):0,want=close+3;
  for(let i=0,tries=0;i<want&&tries<90;tries++){
   const near=i<close,t=near?.42+rng()*.2:rng(),off=near?(rng()-.5)*13:(rng()<.5?-1:1)*(17+rng()*48);
   const r=near?1.5+rng()*1.5:2.2+rng()*4.4,x=a.x+(b.x-a.x)*t-uz*off,z=a.z+(b.z-a.z)*t+ux*off;
   if(Math.hypot(x-b.x,z-b.z)<r+13||Math.hypot(x-a.x,z-a.z)<r+(j?13:24)||buoys.some(q=>Math.hypot(x-q.x,z-q.z)<r+13)||rocks.some(q=>Math.hypot(q.x-x,q.z-z)<q.r+r+11.5))continue;
   rocks.push({x,z,r,kind:Math.floor(rng()*6),turn:rng()*7});i++;
   if(rng()<.5){const n=rng()*7,k=r*(.36+rng()*.2);rocks.push({x:x+Math.cos(n)*r,z:z+Math.sin(n)*r,r:k,kind:Math.floor(rng()*6),turn:n})}
  }
  buoys.push(b);a=b;
 }
 // a later leg must not have put a light too close to an earlier rock
 const course=rocks.filter(q=>buoys.every(b=>Math.hypot(q.x-b.x,q.z-b.z)>q.r+11));
 return {buoys,course,mode,x:0,z:0,h:0,turn:0,speed:0,t:0,elapsed:0,wind:0,index:0,got:0,hits:0,level,L,attempt,windId:-1,event:'',timer:0,END:TOTAL}
}
// Autopilot: aim for the light, and lean away from any rock in the way.
function lookout(s){
 const b=s.buoys[Math.min(s.index,TOTAL-1)],want=Math.atan2(b.x-s.x,-(b.z-s.z));let best=1e9,out=0;
 for(let i=-18;i<=18;i++){
  const o=i/18*1.5,dx=Math.sin(s.h+o),dz=-Math.cos(s.h+o);let c=Math.abs(turnBy(s.h+o-want))+Math.abs(o)*.1;
  for(const r of s.course){
   const rx=r.x-s.x,rz=r.z-s.z,f=rx*dx+rz*dz;if(f<-3||f>42)continue;
   const side=Math.abs(rx*dz-rz*dx)-r.r;if(side<4.4)c+=(1-Math.max(0,f-r.r)/44)*5*(1-Math.max(0,side)/4.4)+(side<2?2:0);
  }
  if(c<best){best=c;out=o}
 }
 return out
}
function advance(s,dt,input,dispatch){
 const demo=s.mode==='demo';s.timer-=dt;s.t+=dt;
 if(s.mode==='crash'){s.speed*=Math.exp(-dt*1.4);s.turn*=Math.exp(-dt*2)}
 else if(s.mode==='finish'){s.speed+=(3-s.speed)*Math.min(1,dt*.6);s.turn*=Math.exp(-dt*2)}
 else if(s.mode==='ready')return;
 else{
  s.elapsed+=dt;
  const top=Math.min(14.5,7.2+s.L*.22+s.elapsed*.062);s.speed+=(top-s.speed)*Math.min(1,dt*1.3);
  // named gusts come and go, first from one side and then the other
  const k=Math.floor((s.elapsed+.6)/4.6),q=(s.elapsed+.6)%4.6;
  if(k!==s.windId&&q>.9){s.windId=k;dispatch('gust',k)}
  const gust=(k%2===0?1:-1)*Math.min(1,Math.max(0,(q-.9)*2.3),Math.max(0,(3.65-q)*2.1));
  s.wind+=(gust-s.wind)*Math.min(1,dt*3);
  const want=demo?Math.max(-1,Math.min(1,lookout(s)*2)):(input.keys||input.pointer||0);
  s.turn+=(want*(.78+s.speed*.014)-s.turn)*Math.min(1,dt*4.8);
 }
 s.h+=s.turn*dt;
 const fx=Math.sin(s.h),fz=-Math.cos(s.h),drift=s.mode==='crash'||s.mode==='finish'?0:s.wind*(.75+.09*s.L);
 s.x+=(fx*s.speed-fz*drift)*dt;s.z+=(fz*s.speed+fx*drift)*dt;
 if(s.mode!=='run'&&!demo)return;
 for(const r of s.course)for(const l of [1.9,.4,-1.5])if(Math.hypot(r.x-s.x-fx*l,r.z-s.z-fz*l)<r.r*.93+.6){
  s.mode='crash';s.timer=.28;s.rock=r;s.speed*=-.32;dispatch('hit');return
 }
 const b=s.buoys[s.index],dx=s.x-b.x,dz=s.z-b.z,ok=Math.hypot(dx,dz)<7.6-.16*s.L;
 if(ok||dx*b.ux+dz*b.uz>5){
  if(ok)s.got++;else s.hits++;
  s.index++;s.event=ok?'pass':'miss';s.timer=.86;dispatch(s.event);
  if(s.index===TOTAL){s.mode='finish';dispatch('finish')}
 }
}
