function seeded(s){return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)}
function createWorld(T,renderer,scene,camera,reduced){
 const rand=seeded(874);
 const low=navigator.hardwareConcurrency<=4;
 const noise=seaTexture(T), u=environment(T,scene,noise,low,reduced);
 const hull=buildLaunch(T);scene.add(hull);
 const skyLight=new T.HemisphereLight(0xc1dcf1,0x839ba3,1.64);
 const key=new T.DirectionalLight(0xffdeb0,2.38);key.position.set(-4,5,-7);key.castShadow=true;
 key.shadow.mapSize.set(512,512);key.shadow.bias=-.0004;key.shadow.normalBias=.01;
 Object.assign(key.shadow.camera,{left:-3.3,right:3.3,bottom:-3.3,top:3.3,near:.5,far:17});
 key.shadow.camera.updateProjectionMatrix();scene.add(skyLight,key,key.target);
 const fill=new T.DirectionalLight(0xb7cbd3,.375);
 fill.position.set(3,4,5);scene.add(fill);
 hull.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true});
 scene.fog=new T.FogExp2(0x9ba9af,.0135);
 const flame=new T.PointLight(0xff9b36,1.58,2.48);
 flame.position.copy(hull.userData.lamp);flame.position.z+=.13;hull.add(flame);
 function radial(stops,dim=128){
  let cv=document.createElement('canvas');cv.width=cv.height=dim;let c=cv.getContext('2d'),k=dim/2,g=c.createRadialGradient(k,k,0,k,k,k);
  for(const [p,a] of stops)g.addColorStop(p,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,dim,dim);return new T.CanvasTexture(cv)
 }
 const glowMap=radial([[0,1],[.065,.99],[.12,.6],[.2,.35],[.4,.146],[.75,.036],[1,0]]);
 function glow(group,x,y,z,c,r){
  const m=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:c,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,fog:false}));
  m.position.set(x,y,z);m.scale.setScalar(r);group.add(m);return m
 }
 const candle=glow(hull,0,flame.position.y,flame.position.z,0xffb04b,1.37);
 const beam=0x8fff3c;
 function cyl(g,x,y,z,a,b,h,col,on=false,n=18){
  const m=new T.Mesh(new T.CylinderGeometry(a,b,h,n),on?new T.MeshBasicMaterial({color:col,toneMapped:false}):new T.MeshStandardMaterial({color:col,roughness:.46,metalness:.28}));
  m.position.set(x,y,z);g.add(m);return m
 }
 const buoy=new T.Group(); scene.add(buoy);
 const green=0x448d2c;
 cyl(buoy,0,.08,0,.57,.39,.55,0x234333);
 cyl(buoy,0,.35,0,.5,.59,.12,green);
 cyl(buoy,0,.41,0,.4,.47,.039,0x172924);
 cyl(buoy,0,.66,0,.17,.27,.48,green);
 cyl(buoy,0,.68,0,.222,.247,.12,0xe1ebbd);
 cyl(buoy,0,.97,0,.056,.079,.95,0x273829);
 for(let i=0;i<3;i++){
   let a=i*2.0944;const m=cyl(buoy,.274*Math.sin(a),.94,.274*Math.cos(a),.021,.028,1.19,0x345b2c,false,6);
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.23*Math.sin(a),1,-.23*Math.cos(a)).normalize());
 }
 cyl(buoy,0,1.49,0,.21,.2,.08,0x304431);
 cyl(buoy,0,1.645,0,.093,.101,.25,0xe5ffc5,true);
 cyl(buoy,0,1.78,0,.093,.127,.048,green);
 const lime=glow(buoy,0,1.65,.08,beam,3.6),core=glow(buoy,0,1.65,.09,beam,1.33);
 const beacon=new T.Vector3();
 // Low intensity diffusion in sea spray keeps a steering reference behind an occasional breaking crest.
 const aura=glow(buoy,0,1.72,.08,beam,2.25);
 aura.material.depthTest=false;aura.material.opacity=.32;aura.renderOrder=5;
 const rocks=new T.Group();scene.add(rocks);
 // Fractured basalt, wet at the waterline, with veins and seams of exposed rock.
 const rockMat=new T.ShaderMaterial({uniforms:u,vertexShader:`
 varying vec3 P;varying float c;
 attribute float mineral;
 void main(){P=(modelMatrix*vec4(position,1.)).xyz;c=mineral;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 fragmentShader:`
 varying vec3 P;varying float c;uniform sampler2D noiseMap;uniform float flash;
 void main(){
  vec3 n=normalize(cross(dFdx(P),dFdy(P)));
  vec2 s=vec2(P.x+P.z*.46,P.y+.35*P.x-P.z*.32);
  vec4 tex=texture2D(noiseMap,s*.41);
  vec4 grain=texture2D(noiseMap,s*1.8);
  float strata=abs(fract(s.y*1.14+.58*tex.b)-.5);
  float shelf=smoothstep(.24,.45,texture2D(noiseMap,s*vec2(.075,.24)).b+.13*tex.a);
  n=normalize(n+vec3(tex.rg-.5,grain.r-.5)*.98);
  float light=max(.0,dot(n,normalize(vec3(-.57,.58,-.32))));
  float wet=1.-smoothstep(.45,2.8,P.y);
  float cracks=smoothstep(.0,.047,strata);
  vec3 co=mix(vec3(.032,.054,.063),vec3(.267,.256,.226),.12+.72*light+.39*tex.b);
  co*=mix(.59,1.,smoothstep(-.15,.95,P.y+tex.b*.4));co*=c*(.41+.47*grain.a+.5*tex.b)*(.59+.41*cracks)*(.52+.72*shelf);
  co+=vec3(.32,.29,.245)*max(0.,n.y)*smoothstep(.33,.78,tex.b)*.7;
  co+=vec3(.26,.31,.32)*pow(max(.0,n.y),5.)*(.35+wet*.87)*tex.a;
  float dis=length(cameraPosition-P);
  float fog=dis*(.0053+.000093*dis)*(.79+.45*exp(-.16*max(P.y,0.))+.15*tex.b);
  co=mix(co,vec3(.165,.226,.229)+vec3(.11,.093,.059)*shelf+.055*tex.b,smoothstep(51.,85.,dis)*.55);
  co=mix(co,vec3(.626,.692,.706),1.-exp(-fog*.92));
  gl_FragColor=vec4(co+flash*.24,1.);
 }`});
 function cliffGeom(phase,detail){
  let g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,shade=[];
  for(let i=0;i<p.count;i++){
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   let f=1+.16*Math.sin(x*4-z*2+phase)*Math.cos(6*y+z*2)+.075*Math.cos(x*6+y*7)*Math.sin(y*11+phase+z*7)+.038*Math.cos(x*22+y*17+z*6);
   p.setXYZ(i,(x*f+.15*y)*(.85-.13*y),y*f+.23*x,z*f*.79);
   shade.push(.82+.17*Math.sin(phase+8*x-5*y)+.09*Math.cos(z*13-11*x))
  }
  g.setAttribute('mineral',new T.Float32BufferAttribute(shade,1));return g
 }
 const basalt=[0,1,2,3].map(n=>cliffGeom(n*1.33,low?5:9));
 basalt.forEach((geo,j)=>{
   const a=geo.attributes.position;
   for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    const split=.056*Math.sin(24*x+z*17+1.4*y)+.039*Math.sin(x*38+z*6)+.031*Math.cos(z*35+y*18);
    const cap=[.63-.23*x,.87+.32*x,.77+.29*z,.86-.27*z][j];
    a.setXYZ(i,x*(1.+split),Math.min(cap,y)+split*.57,z*(1.-split));
   }
 });
 const hazards=Array.from({length:10},(_,i)=>{const m=new T.Mesh(basalt[i%4],rockMat);rocks.add(m);return m});
 // Distant coast and a flashing lighthouse.
 const land=new T.Group();scene.add(land);
 const shore=cliffGeom(1.24,10);
 const coast=shore.attributes.position;
 for(let i=0;i<coast.count;i++){
   let x=coast.getX(i),z=coast.getZ(i),y=coast.getY(i);
   let fracture=1.+.04*Math.sin(x*32-z*22)+.03*Math.cos(z*33+.9*y-3*x);
   coast.setXYZ(i,x*fracture,y*fracture*.62+.038*Math.sin(31*y+z)+.065*Math.sin(13*x+3*z),z*fracture);
 }

 for(let side of [-1,1])for(let i=0;i<13;i++){
  const m=new T.Mesh(shore,rockMat);let x=(side>0?27:19)+i*3.95;
  m.scale.set(4+rand()*11,(4+rand()*9+3*Math.sin(i*.51))*(i===0?.64:1),5+rand()*7);
  m.position.set(side*(x+rand()*2),-2.4,-60-38*rand());m.rotation.y=rand()*5;
  land.add(m)
 }
 const tower=new T.Group();land.add(tower);tower.position.set(15.4,0,-68);
 const base=new T.Mesh(shore,rockMat);base.scale.set(6.4,8.6,6.7);tower.add(base);
 cyl(tower,0,7.35,0,.56,1.05,6.35,0xaca090);
 cyl(tower,0,9.29,0,.667,.717,.89,0x773626);
 cyl(tower,0,10.64,0,1.,.72,.47,0x293333);
 cyl(tower,0,11.21,0,.58,.62,.72,0xffe6a8,true);
 cyl(tower,0,11.88,0,.057,.9,.67,0x243437);
 cyl(tower,0,12.48,0,.04,.044,.77,0x293333);
 for(let i=0;i<5;i++){
  let part=cyl(tower,.3*Math.sin(i*1.256),11.22,.48*Math.cos(i*1.256),.045,.045,.81,0x3f4646,false,6);
 }
 const lighthouse=glow(tower,0,11.24,.62,0xffbc6d,6.);
 const spray=makeSpray(T,scene,radial,rand,low);
 const rain=makeRain(T,scene,rand,low);
 const textureMaps=new Set([noise,glowMap]);
 let floatY=0,pitch=0,roll=0,lastVel=0,heave=0,surge=0,first=true;
 const vec=new T.Vector3();
 function draw(s,delta,w,h){
  const {x,z,t,v,wind,mode,buoys,index,course}=s;
  const moving=mode==='run'||mode==='demo';
  const b=buoys[Math.min(index,buoys.length-1)],aspect=w/h;
  const slalom=Math.atan2(-v,Math.max(9,s.speed))*.68;
  const H=(dx,dz)=>height(x+dx,dz-z,t);
  const bow=H(-2*Math.sin(slalom),-2*Math.cos(slalom)),stern=H(1.75*Math.sin(slalom),1.75*Math.cos(slalom));
  let y=.32*H(0,0)+.37*bow+.31*stern+.057;
  const a=first?1:1-Math.exp(-delta*10.6);
  let vertical=(y-floatY)*8;
  surge=first?0:Math.max(0,surge-2.1*delta,Math.min(1.45,(vertical-lastVel)*1.45));
  lastVel=vertical;
  floatY+=(y-floatY)*a;
  pitch+=(Math.atan2(bow-stern,3.75)*.86+.043-pitch)*a;
  roll+=(Math.max(-.39,Math.min(.39,(H(.75,0)-H(-.75,0))*.51+v*.027+wind*.035))-roll)*a;
  hull.position.set(x,floatY,0);hull.rotation.set(pitch,slalom,roll,'YXZ');
  hull.userData.skipper.rotation.set(.044*Math.cos(t*2)-pitch*.38,0,-roll*.56+.021*Math.sin(t*3)-.010*v);
  key.position.set(x-4,5+floatY,-7);key.target.position.set(x,floatY,0);
  candle.material.opacity=.723+.15*Math.cos(t*14);
  const bz=z-b.z,by=height(b.x,-b.z,t);
  buoy.visible=bz<2;buoy.position.set(b.x,by-.048,bz);buoy.rotation.z=(height(b.x+.5,-b.z,t)-height(b.x-.5,-b.z,t))*.57;
  buoy.rotation.x=.11*Math.cos(1.75*t+.08*b.z);buoy.getWorldPosition(beacon);beacon.y+=1.63;
  lime.material.opacity=.91+.085*Math.sin(t*5);lime.scale.setScalar(Math.max(2.72,2.12-.082*bz+.37*Math.sin(4.7*t)));
  lighthouse.material.opacity=.18+.82*Math.pow(Math.max(0,Math.cos(t*1.52)),7);
  land.position.x=x*.81+Math.sin(z*.006)*2.5;
  let used=0;
  for(const r of course){
    const dz=z-r.z;
    if(dz>6||dz< -83||used===hazards.length)continue;
    const m=hazards[used];m.visible=true;m.position.set(r.x,-.39,dz);
    const pattern=Math.abs(Math.round(r.z*3.221))%4;
    m.geometry=basalt[pattern];m.scale.set(r.r*1.15,r.h*[.86,1.02,.66,.94][pattern],r.r);
    m.rotation.set(.13*Math.cos(r.z),r.z,.19*Math.sin(r.z));
    if(used<7)u.stones.value[used].set(r.x,dz,r.r);used++;
  }
  for(let j=used;j<hazards.length;j++){hazards[j].visible=false;if(j<7)u.stones.value[j].set(0,500,1)}
  u.skiff.value.set(x,slalom,floatY,Math.tan(pitch));u.power.value=moving?.85+surge*.16:.075;
  u.pixels.value=renderer.domElement.height;u.distanceRun.value=z;u.seaTime.value=t;u.target.value.copy(buoy.position);
  let phase=t%18.6;
  let flash=reduced?0:Math.exp(-Math.pow((phase-8.45)*9,2))*.48+Math.exp(-Math.pow((phase-8.71)*15,2))*.23;
  u.flash.value=flash;skyLight.intensity=1.76+flash*2.7;
  const R=reduced?.23:1;
  heave=first?y:heave+(y-heave)*(1-Math.exp(-delta*2.3));
  first=false;
  let camZ=7.88+Math.max(0,.51-aspect)*9;
  let camY=camZ*.514+.18;
  let cx=x*.886-v*.021;
  camera.position.set(cx,camY+heave*.16+floatY*.76+R*Math.sin(t*1.35)*.048,camZ);
  camera.rotation.set(-.236+(floatY-heave)*.008*R-Math.max(0,pitch)*.218,-v*.005,-roll*.087*R,'YXZ');
  camera.updateMatrixWorld();vec.copy(beacon).project(camera);
  if(!reduced){spray(s,hull,delta,surge,h);rain(x,t,wind)}
  renderer.render(scene,camera);
  return {target:(vec.x*.5+.5),boat:(vec.copy(hull.position).project(camera).x*.5+.5)}
 }
 return {draw,dispose(){
   key.shadow.dispose();
   const resources=new Set([...basalt,spray.texture]);
   scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material){resources.add(o.material);for(const v of Object.values(o.material))if(v?.isTexture)textureMaps.add(v)}});
   for(const m of [...resources,...textureMaps])m.dispose();
 }}
}
function makeSpray(T,scene,radial,rand,low){
 const n=low?680:1870,g=new T.BufferGeometry(),p=new Float32Array(n*3),a=new Float32Array(n*2),pool=[];
 const data=new T.BufferAttribute(p,3),meta=new T.BufferAttribute(a,2);g.setAttribute('position',data);g.setAttribute('info',meta);
 const m=new T.ShaderMaterial({uniforms:{heightPx:{value:720},mist:{value:radial([[0,1],[.42,.62],[1,0]],32)}},transparent:true,depthWrite:false,
 vertexShader:`attribute vec2 info;uniform float heightPx;varying float bright;
 void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(heightPx*info.x/(-mv.z),1.,110.);bright=info.y;}`,
 fragmentShader:`uniform sampler2D mist;varying float bright;void main(){gl_FragColor=vec4(.84,.92,.93,texture2D(mist,gl_PointCoord).a*bright);}`});
 const spray=new T.Points(g,m);spray.frustumCulled=false;scene.add(spray);
 for(let i=0;i<n;i++)pool.push({life:-1});
 const step=(s,hull,d,surge,h)=>{
  let live=s.mode==='run'||s.mode==='demo';
  m.uniforms.heightPx.value=h*Math.min(1.85,devicePixelRatio);
  for(let i=0;i<n;i++){
   let o=pool[i];o.life-=d;
   if(o.life<=0){
     let dir=rand()>.5?1:-1, z=rand()*2.4-1.52, f=live?.885+surge*.48:.33;
     o.x=s.x+dir*(.79+.12*z)+z*hull.rotation.y;o.y=hull.position.y-.12-z*hull.rotation.x;o.z=z;
     o.life=o.start=rand()*.48+.21;o.dx=dir*(1.7+rand()*3.07)*f+s.v*.43;o.dy=(.89+rand()*5.4)*f;o.dz=(2.5+rand()*6.3)*f;
     let mist=rand()>.72;
     o.r=mist?.09+.23*rand():.007+.028*rand();o.alpha=mist?.18:.87;
     if(i%4===0){
       let start=rand()-.5;
       o.x=s.x+2.39*Math.sin(hull.rotation.y)+start*1.04;
       o.z=2.34+rand()*.36;o.y=hull.position.y-2.4*Math.sin(hull.rotation.x)+.03;
       o.dy=(1.06+rand()*2.54)*f;o.dx=start*4.75*f;o.dz=(3.+rand()*5.)*f;
       o.alpha*=1.32;o.life=o.start=.14+rand()*.29;
     }
     if(d===0){const age=rand()*o.start;o.life-=age;o.x+=age*o.dx;o.z+=age*o.dz;o.y+=age*o.dy-6*age*age;o.dy-=12*age}
   }
   o.x+=o.dx*d;o.z+=o.dz*d;o.y+=o.dy*d;o.dy-=12*d;
   p[i*3]=o.x;p[i*3+1]=o.y;p[i*3+2]=o.z;
   a[i*2]=o.r;a[i*2+1]=o.alpha*Math.min(1,o.life*4)
  }
  data.needsUpdate=meta.needsUpdate=true;
 }
 step.texture=m.uniforms.mist.value;return step
}
function makeRain(T,scene,rand,low){
 const n=low?490:1130,g=new T.BufferGeometry(),p=new Float32Array(n*6);
 for(let j=0;j<n;j++)p.set([rand()*34,rand()*18,rand()*33],6*j);
 const data=new T.BufferAttribute(p,3);g.setAttribute('position',data);
 const rain=new T.LineSegments(g,new T.LineBasicMaterial({color:0xbcd4db,transparent:true,opacity:.178,depthWrite:false,toneMapped:false}));rain.frustumCulled=false;scene.add(rain);
 let last=0;return (x,t,wind)=>{
  let d=Math.min(.12,t-last);last=t;rain.position.x=x;
  for(let j=0;j<n;j++){let i=6*j;
   p[i]=(p[i]+(3.4+wind*3)*d+51)%34-17;p[i+1]=(p[i+1]-d*22+20)%18-2;p[i+2]=(p[i+2]+d*8+60)%33-27;
   p[i+3]=p[i]-.062-.055*wind;p[i+4]=p[i+1]+.404;p[i+5]=p[i+2]-.133;
  }data.needsUpdate=true;
 }
}
