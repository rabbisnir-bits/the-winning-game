// Eyes on the road: the rules, with no drawing in them. Same course, pace and scoring as the flat game.
// x runs 0..1 across the road, dist runs 0..LEN along it. The car goes where you look.
const ROAD_ROCKS=17,ROAD_LEN=2.6+16*1.72+256*.012+1.8;
function journey(level){
 const X=[.3,.68,.42,.7,.28,.55,.34,.66,.45,.6],rocks=[];
 for(let i=0;i<ROAD_ROCKS;i++)rocks.push({y:2.6+i*1.72+i*i*.012,x:X[i%10],hit:0});
 return {level,rocks,LEN:ROAD_LEN,look:.5,car:.5,dist:0,pace:.5,bumps:0,t:0,done:false}
}
function travel(s,d,input,dispatch){
 if(s.done)return;
 s.t+=d;const held=input.held,keys=input.keys||0;
 if(s.t>.7){
  s.pace+=((.62+s.level*.08+(1.35+s.level*.12)*Math.min(1,s.dist/s.LEN)-Math.min(.5,s.bumps*.09))-s.pace)*Math.min(1,d*1.2);
  s.dist+=d*s.pace;
  // with no finger on the road, the next rock pulls at your eyes
  const near=s.rocks.find(r=>!r.hit&&r.y-s.dist>.1&&r.y-s.dist<2.6);
  if(near&&!held&&!keys)s.look+=(near.x-s.look)*d*1.5;
 }
 if(keys)s.look+=keys*d*.9;
 if(held&&input.x!=null)s.look=input.x;
 s.look=Math.max(.14,Math.min(.86,s.look));
 s.car+=(s.look-s.car)*Math.min(1,d*(2.7+s.pace*1.1));
 for(const r of s.rocks)if(!r.hit&&Math.abs(r.y-s.dist)<.13&&Math.abs(r.x-s.car)<.122){
  r.hit=1;r.side=r.x<s.car?-1:1;s.bumps++;s.pace*=.6;dispatch('bump',r)
 }
 if(s.dist>=s.LEN){s.done=true;dispatch('arrive')}
}
