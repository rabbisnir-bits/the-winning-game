function mountStorm(root,opts={}){
 const demo=!!opts.demo,level=opts.level||1,embedded=!!opts.onFinish;
 const ui=helm(root,embedded,level),canvas=ui.canvas,screen=ui.sea;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const audio=seaAudio(),abort=new AbortController();
 let renderer,world;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.1,3000);
 let paused=false,disposed=false,raf,attempt=0,muted=!!opts.muted?.(),width=0,heightPx=0,ratio=1,frames=0,times=0,last=0;
 let s=crossing(level,attempt,demo?'demo':'ready'),input={keys:0,pointer:0},pointerID=null,px=null,pointerKind='',stateTag='',label='';
 let resizeObserver;
 function listen(el,type,fn){el.addEventListener(type,fn,{signal:abort.signal})}
 function dispose(){
  if(disposed)return;disposed=true;cancelAnimationFrame(raf);abort.abort();resizeObserver?.disconnect();audio.close();
  world?.dispose();renderer?.dispose();renderer?.forceContextLoss();ui.host.remove()
 }
 function size(){
  width=Math.max(1,screen.clientWidth);heightPx=Math.max(1,screen.clientHeight);
  ratio=Math.min(devicePixelRatio,1.85,Math.sqrt(1450000/(width*heightPx)));
  renderer.setSize(Math.floor(width*ratio),Math.floor(heightPx*ratio),false);
  if(paused)stateTag='';world?.size(width,heightPx,ratio)
 }
 try{
  if(!canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'}))throw Error('WebGL2 is unavailable');
  renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  world=createWorld(renderer,scene,camera,reduced);size();
  world.onThunder=delay=>audio.thunder(delay);
 }catch(e){dispose();throw e}
 function quiet(){return paused||muted||opts.muted?.()||document.hidden||opts.blocked?.()||s.mode==='ready'||s.mode==='finish'||(s.mode==='crash'&&s.timer<0)}
 function soundIcon(){
  ui.sound.innerHTML=svg(muted||opts.muted?.()?'quiet':'sound');
  ui.sound.setAttribute('aria-label',muted?'Turn on sea sounds':'Mute sea sounds')
 }
 soundIcon();
 function notify(name,idx){
  switch(name){
   case 'gust':
    label=opts.windNames?.[idx%opts.windNames.length]||'';
    if(!demo&&label)opts.onWind?.(label);break;
   case 'hit':audio.cue(true);opts.onHit?.();release();break;
   case 'miss':ui.marks[s.index-1].className='lost';opts.onMiss?.();break;
   case 'pass':ui.marks[s.index-1].className='hit';audio.cue(false);opts.onPass?.();break;
   case 'finish':release();if(!demo)opts.onFinish?.(s.got,16,s.hits);break;
  }
 }
 function reset(mode){
  release();s=crossing(level,++attempt,mode);stateTag='';paused=false;label='';
  for(const m of ui.marks)m.className='';
 }
 function modal(title,desc,action){
  ui.title.textContent=title;ui.desc.textContent=desc;ui.action.textContent=action;ui.modal.hidden=false
 }
 function hud(target){
  const mode=s.mode,tag=paused?'pause':mode,run=mode==='run'||mode==='demo';
  if(tag!==stateTag){
   ui.intro.hidden=ui.guide.hidden=tag!=='ready';ui.status.hidden=tag!=='demo';
   ui.modal.hidden=true;ui.pause.hidden=!(run||mode==='ready');
   ui.pause.innerHTML=svg(paused||mode==='ready'?'play':'pause');
   ui.pause.setAttribute('aria-label',paused?'Resume':mode==='ready'?'Start':'Pause');
   if(paused)modal('Paused','Follow the green lights and avoid the rocks.','Resume');
   else if(mode==='crash')modal('Hit a rock',s.got+' of 16 buoys reached.','Try again');
   else if(mode==='finish'&&!embedded&&!demo)modal('Made it through',s.got+' of 16 buoys reached.','Sail again');
   stateTag=tag;
  }
  const speed=String(Math.max(0,Math.round(run?s.speed*1.944:0)));
  if(ui.speed.textContent!==speed)ui.speed.textContent=speed;
  if(ui.score.textContent!==String(s.got))ui.score.textContent=s.got;
  ui.wind.hidden=paused||!run||Math.abs(s.wind)<.2;
  if(!ui.wind.hidden){
   const wind=s.wind<0?'← '+(label||'Left'):(label||'Right')+' →';
   if(ui.push.textContent!==wind)ui.push.textContent=wind
  }
  ui.signal.hidden=paused||!run||s.timer<=0||!s.event;
  if(!ui.signal.hidden){
   ui.signal.textContent=s.event==='pass'?'+1':'Missed buoy';
   ui.signal.style.color=s.event==='pass'?'#aeff74':'#ffe0b4';ui.signal.style.opacity=Math.min(1,3*s.timer);
  }
  ui.arrow.hidden=paused||!run||s.index>=16||(target>.041&&target<.959);
  if(!ui.arrow.hidden){
   ui.arrow.textContent=target<.5?'❮':'❯';ui.arrow.style.left=target<.5?'3%':'auto';ui.arrow.style.right=target<.5?'auto':'3%';
  }
 }
 function action(){
  if(disposed||opts.blocked?.())return;
  audio.open();release();
  if(paused)paused=false;
  else if(s.mode==='ready')s.mode='run';
  else if(s.mode==='crash'||(s.mode==='finish'&&!embedded))reset('run');
  else if(s.mode==='demo'||s.mode==='run')paused=true;
  audio.update(!quiet(),s);hud(.5)
 }
 function release(){pointerID=px=null;input.keys=input.pointer=0}
 function isButton(e){return e.composedPath().some(n=>n.tagName==='BUTTON')}
 function steer(e){const r=screen.getBoundingClientRect();px=(e.clientX-r.left)/r.width;pointerKind=e.pointerType}
 listen(screen,'pointerdown',e=>{
   if(!e.isPrimary||isButton(e)||opts.blocked?.())return;
   if(paused||s.mode==='crash'||s.mode==='finish'){action();return}
   audio.open();
   if(s.mode==='demo')return;
   if(s.mode==='ready')action();
   pointerID=e.pointerId;screen.setPointerCapture(pointerID);steer(e);
   canvas.focus({preventScroll:true});
 });
 listen(screen,'pointermove',e=>{
  if(s.mode!=='run'||paused||isButton(e)||opts.blocked?.())return;
  if(e.pointerId===pointerID||e.pointerType==='mouse')steer(e);
 });
 listen(screen,'pointerleave',()=>{if(pointerID==null)release()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(screen,type,e=>{
   if(e.pointerId===pointerID){pointerID=null;if(pointerKind!=='mouse'||type==='pointercancel'){px=null;input.pointer=0}}
 });
 listen(ui.action,'click',action);listen(ui.pause,'click',action);
 listen(ui.sound,'click',()=>{audio.open();muted=!muted;soundIcon();audio.update(!quiet(),s)});
 listen(window,'keydown',e=>{
  if(opts.blocked?.()||e.ctrlKey||e.metaKey||e.altKey||e.target.matches?.('input,textarea,select')||s.mode==='finish'&&embedded)return;
  if(e.code==='Space'||e.key==='Enter'||e.key==='Escape'){
   if(isButton(e)||e.target.tagName==='BUTTON'&&e.target.getRootNode()!==ui.el)return;
   e.preventDefault();if(!e.repeat)action();return;
  }
  const k={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1}[e.code];if(!k||demo||paused)return;
  e.preventDefault();if(s.mode==='ready')action();input.keys=k;px=null;input.pointer=0;
 });
 listen(window,'keyup',e=>{if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code))input.keys=0});
 listen(window,'blur',release);
 listen(document,'visibilitychange',()=>{
  if(document.hidden){release();if(s.mode==='run')paused=true;audio.update(false,s)}last=0;
 });
 listen(canvas,'webglcontextlost',e=>{e.preventDefault();paused=true;release();audio.update(false,s)});
 listen(canvas,'webglcontextrestored',()=>{last=0;size();hud(.5)});
 resizeObserver=new ResizeObserver(size);resizeObserver.observe(screen);
 function render(dt){
  if(px!=null&&!paused){
   const dx=(px*2-1)*1.3;                      // the edge of the screen is full rudder
   input.pointer=Math.abs(dx)<.05?0:Math.max(-1,Math.min(1,dx))
  }
  if(!paused){
   let left=dt;
   while(left>1e-6){
    const step=Math.min(left,1/90);
    advance(s,step,input,notify);left-=step;
    if(disposed)return;
   }
   if(demo&&(s.mode==='finish'||s.mode==='crash'))reset('demo')
  }
  const projection=world.draw(s,paused?0:dt);
  hud(projection.target);audio.update(!quiet(),s)
 }
 function tick(ms){
  if(disposed)return;
  raf=requestAnimationFrame(tick);
  let dt=last?Math.min(.09,(ms-last)/1000):0;last=ms;
  let blocked=opts.blocked?.()||document.hidden;
  if(blocked){audio.update(false,s);release();return}
  if(paused&&stateTag==='pause'){audio.update(false,s);return}
  // hold the frame rate: lower the resolution a step whenever a second of play runs slow
  if(++frames>20){times+=dt;
   if(frames>=60){if(times>1&&ratio>.7){ratio=Math.max(.7,ratio*.82);renderer.setSize(Math.floor(width*ratio),Math.floor(heightPx*ratio),false);world.size(width,heightPx,ratio)}frames=times=0}
  }
  render(dt)
 }
 try{render(0);raf=requestAnimationFrame(tick)}catch(e){dispose();throw e}
 return {dispose,state:()=>({mode:s.mode,paused,x:s.x,z:s.z,got:s.got,hits:s.hits,END:s.END,sp:s.speed,gust:s.wind,heading:s.h,next:s.buoys[s.index]?.x??0,distance:s.buoys[s.index]?Math.hypot(s.buoys[s.index].x-s.x,s.buoys[s.index].z-s.z):0,over:['finish','crash'].includes(s.mode)})}
}
window.mountStorm=mountStorm;
const free=document.getElementById('free-sail');
if(free){
 try{
  const session=mountStorm(free,{demo:location.hash==='#demo'});window.__sail=session.state;
  window.addEventListener('hashchange',()=>location.reload());
 }catch(e){free.textContent='This crossing needs WebGL 2. Open it in Safari or Chrome with graphics acceleration enabled.';console.error(e)}
}
