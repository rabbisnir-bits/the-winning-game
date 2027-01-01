// Joins the rules, the picture, the finger and the sound. Returns {dispose, state}.
function mountRoad(root,opts){
 const {THREE}=KIT,abort=new AbortController(),canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label','Steer by keeping your finger on the clear road. The left and right keys also work.');
 canvas.style.cssText='display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline:none';
 const on=(el,t,f)=>el.addEventListener(t,f,{signal:abort.signal});
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,1,.2,3000),s=journey(opts.level||1);
 s.dist=opts.from||0;                           // lets a test open the road part-way along
 let renderer,world,raf,last=0,gone=false,ratio=1,w=1,h=1,n=0,sum=0,input={held:0,keys:0,x:null},px=0,ro;
 function dispose(){if(gone)return;gone=true;cancelAnimationFrame(raf);abort.abort();ro?.disconnect();snd.close();world?.dispose();renderer?.dispose();renderer?.forceContextLoss();canvas.remove()}
 const fit=()=>{renderer.setSize(Math.floor(w*ratio),Math.floor(h*ratio),false);world.size(w,h,ratio)};
 const size=()=>{w=Math.max(1,root.clientWidth);h=Math.max(1,root.clientHeight);fit()};
 const snd=roadSound(opts.kid);
 root.append(canvas);
 try{
  if(!canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'}))throw Error('WebGL2 is unavailable');
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  world=roadWorld(renderer,scene,camera,!!opts.kid,matchMedia('(prefers-reduced-motion:reduce)').matches);
  w=Math.max(1,root.clientWidth);h=Math.max(1,root.clientHeight);ratio=Math.min(devicePixelRatio||1,1.8,Math.sqrt(1300000/(w*h)));fit();world.draw(s,0);
 }catch(e){dispose();throw e}
 const point=e=>{const r=canvas.getBoundingClientRect();px=(e.clientX-r.left)/r.width};
 on(canvas,'pointerdown',e=>{if(opts.blocked?.())return;snd.open();input.held=1;point(e);try{canvas.setPointerCapture(e.pointerId)}catch{}});
 on(canvas,'pointermove',e=>{if(input.held)point(e)});
 for(const t of ['pointerup','pointercancel'])on(canvas,t,()=>{input.held=0});
 on(window,'keydown',e=>{if(opts.blocked?.()||e.target.matches?.('input,textarea'))return;const k={ArrowLeft:-1,ArrowRight:1}[e.key];if(k){input.keys=k;snd.open()}});
 on(window,'keyup',()=>{input.keys=0});on(window,'blur',()=>{input.keys=input.held=0});
 on(canvas,'webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf)});
 ro=new ResizeObserver(size);ro.observe(root);
 function tick(t){
  if(gone)return;raf=requestAnimationFrame(tick);const raw=last?(t-last)/1000:0;last=t;
  if(opts.blocked?.()||document.hidden){snd.update(0,s);return}
  const dt=Math.min(.07,raw);
  if(input.held){const [a,b]=world.across(s);input.x=.14+.72*Math.max(0,Math.min(1,(px-a)/Math.max(.02,b-a)))}
  for(let q=dt;q>1e-6;q-=1/60)travel(s,Math.min(q,1/60),input,(name,r)=>{if(name==='bump'){world.bump(r);snd.hit();opts.onBump?.(s.bumps)}else opts.onArrive?.(s.bumps)});
  if(gone)return;world.draw(s,dt);snd.update(opts.muted?.()?0:1,s);
  // keep it smooth: step the resolution down whenever a second of play runs slow
  if(raw>0&&raw<.3){sum+=raw;if(++n>=45){if(sum/n>.0225&&ratio>.7){ratio=Math.max(.7,ratio*.84);fit()}n=0;sum=0}}
 }
 raf=requestAnimationFrame(tick);
 return {dispose,state:()=>({dist:s.dist,LEN:s.LEN,look:s.look,car:s.car,pace:s.pace,bumps:s.bumps,done:s.done,next:s.rocks.find(r=>r.y>s.dist-.1)?.x??null})}
}
function roadSound(kid){
 let c,out,air,eng,eg,birds=2;const R=Math.random;
 return {open(){try{if(c){if(c.state==='suspended')c.resume();return}c=new (window.AudioContext||window.webkitAudioContext)();out=c.createGain();out.gain.value=0;out.connect(c.destination);
   const b=c.createBuffer(1,c.sampleRate*3,c.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.96+(R()*2-1)*.2;d[i]=l}
   const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;s.loop=true;f.type='lowpass';f.frequency.value=500;s.connect(f).connect(g).connect(out);s.start();air={f,g};
   eng=c.createOscillator();eng.type=kid?'triangle':'sawtooth';const lf=c.createBiquadFilter();lf.type='lowpass';lf.frequency.value=170;eg=c.createGain();eg.gain.value=0;eng.connect(lf).connect(eg).connect(out);eng.start()}catch{}},
  update(on,s){if(!eg)return;const t=c.currentTime,v=s.done?0:s.pace;out.gain.setTargetAtTime(on?.5:0,t,.1);air.g.gain.setTargetAtTime(.1+v*.28,t,.2);air.f.frequency.setTargetAtTime(260+v*330,t,.2);eng.frequency.setTargetAtTime(34+v*26,t,.15);eg.gain.setTargetAtTime(kid?0:.05+v*.045,t,.2);
   if(on&&(birds-=1/60)<0){birds=1.5+R()*4;const f=2300+R()*1500,n=2+R()*3|0;for(let i=0;i<n;i++){const o=c.createOscillator(),g=c.createGain(),a=t+i*.13;o.frequency.setValueAtTime(f,a);o.frequency.exponentialRampToValueAtTime(f*(1.25+R()*.3),a+.05);o.frequency.exponentialRampToValueAtTime(f*.9,a+.1);g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.02,a+.02);g.gain.linearRampToValueAtTime(0,a+.11);o.connect(g).connect(out);o.start(a);o.stop(a+.13)}}},
  hit(){if(!eg)return;const t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(34,t+.25);g.gain.setValueAtTime(.8,t);g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g).connect(out);o.start(t);o.stop(t+.4)},
  close(){if(c)c.close().catch(()=>{})}}
}
window.mountRoad=mountRoad;
