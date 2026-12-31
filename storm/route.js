// Metres, seconds. At every crossing there is a clear swept path between successive lights.
function crossing(level,attempt,mode){
 const rng=seeded(85267+level*79+attempt*2141);
 const buoys=[],course=[];
 const L=Math.max(0,Math.min(11,level-1));
 let previous=0;
 for(let j=0;j<16;j++){
   const z=16+j*20;
   let x=j===0?.46:j===1?-3.3:j===2?-3.6:j===3?1.53:Math.max(-4.75,Math.min(4.75,previous+(rng()>.5?1:-1)*(3.15+2.45*rng())));
   if(j>3&&Math.abs(x-previous)<2)x=previous-Math.sign(previous)*4.6;
   buoys.push({x,z});
   if(j===0){course.push({x:-4.8,z:12,r:1.51,h:2.53},{x:5.95,z:19,r:1.4,h:2.54},{x:7.66,z:21,r:1.86,h:1.9})}
   else{
    let pos=j===1?1.12:j===2?.09:x+(rng()>.5?-1:1)*(4.7+2*rng()-.085*L);
    if(Math.abs(pos)>7.8)pos=x-Math.sign(pos)*(4.65+1.39*rng());
    const size=j===2?1.55:1.09+rng()*.84;
    course.push({x:pos,z:z+.28,r:size,h:size*(1.45+.8*rng())});
    if(j>=3){
     const mid=(previous+x)*.5,sgn=mid>.0?-1:1;
     const mx=mid+sgn*(4.95+2.35*rng()-.057*L);
     course.push({x:mx,z:z-9.6,r:1.14+rng()*.91,h:2.21+1.25*rng()});
     if(j%3===1)course.push({x:mx+sgn*1.63,z:z-10.5,r:1.25,h:1.66});
    }
   }
   previous=x;
 }
 course.sort((a,b)=>a.z-b.z);
 return {buoys,course,mode,x:0,z:0,t:.41,wind:0,v:0,index:0,got:0,hits:0,speed:7.15+L*.235,level,L,attempt,elapsed:0,windId:-1,event:'',timer:0,END:buoys[15].z+5}
}
function advance(s,dt,input,dispatch){
 const demo=s.mode==='demo';
 s.timer-=dt;s.t+=dt;
 if(s.mode!=='run'&&!demo)return;
 s.elapsed+=dt;
 s.speed=Math.min(15.8,s.speed+dt*.182);
 s.z+=dt*s.speed;
 const k=Math.floor((s.elapsed+.6)/4.6),q=(s.elapsed+.6)%4.6;
 if(k!==s.windId&&q>.9){s.windId=k;dispatch('gust',k)}
 const gust=(k%2===0?1:-1)*Math.min(1,Math.max(0,(q-.9)*2.3),Math.max(0,(3.65-q)*2.1));
 s.wind+=(gust-s.wind)*Math.min(1,dt*3);
 if(demo){
  const b=s.buoys[Math.min(s.index,15)],a=s.index===0?{x:0,z:0}:s.buoys[s.index-1];
  const f=Math.max(0,Math.min(1,(s.z-a.z+1.97)/Math.max(.01,b.z-a.z))),x=a.x+(b.x-a.x)*f*f*(3-2*f);
  s.v=(x-s.x)/dt;s.x=x;
 }else{
  const command=input.keys||input.pointer||0;
  const want=command*(6.15+.19*s.speed)+s.wind*(.57+.048*s.L);
  s.v+=(want-s.v)*(1-Math.exp(-dt*6.74));
  s.x+=s.v*dt;
  if(Math.abs(s.x)>6.6){s.x=Math.sign(s.x)*6.6;s.v=0}
 }
 for(const r of s.course){
   const dz=r.z-s.z;
   if(dz>5)break;if(dz< -3)continue;
   const dx=s.x-r.x;
   if((dx/(r.r*.78+.71))**2+((dz-.57)/(r.r*.71+1.29))**2<1){
    s.mode='crash';s.timer=.28;dispatch('hit');return;
   }
 }
 const b=s.buoys[s.index];
 if(b&&s.z>=b.z-1.97){
   const ok=Math.abs(s.x-b.x)<2.26-.061*s.L;
   if(ok)s.got++;else s.hits++;
   s.index++;
   s.event=ok?'pass':'miss';s.timer=.86;dispatch(s.event);
 }
 if(s.z>=s.END){s.mode='finish';dispatch('finish')}
}
