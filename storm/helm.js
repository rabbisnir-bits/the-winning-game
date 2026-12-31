const art={
 sound:'<path d="M3 9h4l6-5v16l-6-5H3zM16.5 8.5q3.5 3.5 0 7M19.5 5.5q6 6.5 0 13"/>',
 quiet:'<path d="M3 9h4l6-5v16l-6-5H3zM17 9l5 6m0-6-5 6"/>',
 pause:'<path stroke-width="3.4" d="M8 5v14M16 5v14"/>',
 play:'<path fill="currentColor" stroke="none" d="M6 4v16l14-8z"/>',
 light:'<path d="m7 15 4-8h2l4 8m-13 0h16l-2.3 4H6.3zM2 22q2-2 5 0 3-2 5 0 3-2 5 0 3-2 5 0M12 2v2M6 4l1.5 1.5M18 4l-1.5 1.5"/>'};
const svg=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+art[id]+'</svg>';
const cssStorm=`
 :host{position:absolute;inset:0;display:block;container-type:size;overflow:hidden;touch-action:none;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none;background:#0b202c}
 *{box-sizing:border-box} [hidden]{display:none!important}
 .sea{position:absolute;inset:0;font:500 15px/1.25 system-ui,sans-serif;color:white;font-variant-numeric:tabular-nums;cursor:crosshair;touch-action:none;--g:#aaff69;--p:clamp(14px,3.8cqw,34px);--top:max(var(--p),env(safe-area-inset-top));--left:max(var(--p),env(safe-area-inset-left));--right:max(var(--p),env(safe-area-inset-right));text-shadow:0 1px 7px #03151ede;-webkit-tap-highlight-color:transparent}
 .hosted{--top:var(--p);--bottom:var(--p)}
 canvas{display:block;position:absolute;inset:0;width:100%;height:100%;outline:none}
 .shade{position:absolute;inset:0;background:linear-gradient(180deg,#061522bc,transparent 23%,transparent 75%,#00131b14 80%,#00131ba3 100%),radial-gradient(ellipse at center,transparent 55%,#08181e29 100%);pointer-events:none}
 header,footer,.wind,.intro,.signal,.guide,.status{position:absolute;pointer-events:none}
 header,footer{display:flex;align-items:center;justify-content:space-between;left:var(--left);right:var(--right);gap:8px}
 header{top:var(--top);height:40px}footer{bottom:max(var(--bottom,var(--p)),env(safe-area-inset-bottom));align-items:flex-end}
 .readout{display:flex;align-items:center;gap:9px}
 .readout svg{width:27px;color:var(--g)}
 .score{font-size:24px;letter-spacing:-1px;font-weight:780;line-height:1}
 .score span{font-size:16px;font-weight:500;opacity:.79;letter-spacing:0}
 .marks{display:flex;gap:2px;margin-top:6px}.marks i{background:#fff6;height:3px;width:5px;transform:skew(-18deg)}.marks .hit{background:var(--g)}.marks .lost{background:#ffb484}
 button{border:0;color:inherit;font:inherit;background:none;pointer-events:auto;cursor:pointer;outline-offset:2px;-webkit-tap-highlight-color:transparent}
 .buttons{display:flex;gap:5px}
 .buttons button{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#0517214a;border:1px solid #e2f8ff52}
 button:focus-visible{outline:2px solid var(--g)}.buttons button:hover{background:#04131991}
 .buttons svg{height:20px;width:20px}
 .meter{font-size:22px;font-weight:730;line-height:1.05;letter-spacing:-.6px}
 .unit,.wind,.small,.status{font:bold 11px/1.2 system-ui,sans-serif;letter-spacing:1.55px;text-transform:uppercase}
 .unit{margin-left:4px;font-size:10px;opacity:.91}
 .small{font-size:10px;letter-spacing:2px;color:var(--g)}
 .wind,.signal,.guide,.intro,.status{left:50%;transform:translateX(-50%);text-align:center}
 .wind{top:calc(var(--top) + 6px);min-width:130px}
 .wind .push{display:block;font-size:17px;letter-spacing:0;font-weight:660;text-transform:none;margin-top:2px}
 .guide{bottom:max(var(--p),env(safe-area-inset-bottom));white-space:nowrap;font-size:16px;font-weight:700;text-shadow:0 2px 5px #021319}
 .guide b{display:inline-block;width:34px;font-size:21px;line-height:.9;color:var(--g)}
 .intro{top:calc(var(--top) + 6px);width:46%;font-weight:725;font-size:clamp(24px,3.2cqw,44px);letter-spacing:-.045em;line-height:1.08}
 .intro em{display:block;font:550 clamp(14px,1.4cqw,17px)/1.26 system-ui,sans-serif;letter-spacing:0;margin-top:6px}
 .intro:empty{display:none}
 .signal{top:20%;width:max-content;max-width:85%;font-weight:760;font-size:19px;filter:drop-shadow(0 1px 3px #000)}
 .arrow{position:absolute;top:41%;color:var(--g);font-size:38px;line-height:1;text-shadow:0 2px 4px #051521;pointer-events:none}
 .status{bottom:max(var(--p),env(safe-area-inset-bottom));color:var(--g)}
 .modal{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;background:radial-gradient(ellipse,#00141fe0 0%,#00131b77 85%);text-align:center;padding:18px;pointer-events:none}
 .modal strong{font-size:clamp(34px,8cqw,62px);font-weight:800;letter-spacing:-.05em;line-height:1.03}
 .modal span{font-size:16px;max-width:300px}
 .modal button{margin-top:8px;border-radius:6px;background:var(--g);padding:14px 29px;color:#0c2517;font-size:16px;font-weight:780;text-shadow:none}
 @container (max-width:680px){.intro{top:calc(var(--top) + 61px);width:95%}.intro em{margin-top:4px;font-size:14px}.guide{font-size:14px}.guide b{width:22px}.wind{top:calc(var(--top) + 56px)}.signal{top:24%}.meter{font-size:18px}.unit{font-size:9px;letter-spacing:.7px}}
 @container (max-width:375px){.guide b{width:18px}.unit{display:block;margin:3px 0 0}.meter{font-size:16px}.guide{font-size:13px}}
 @container (max-height:500px){.sea{--p:11px}.intro,.wind{top:var(--top)}.intro{font-size:21px;width:48%}.intro em{font-size:13px;margin-top:2px}.guide{font-size:14px}.buttons button{width:40px;height:40px}.meter{font-size:18px}.status{font-size:10px}.signal{top:21%}}
 @container (max-width:550px) and (max-height:500px){.intro,.wind{top:calc(var(--top) + 45px);width:95%}.intro em{font-size:13px}.signal{top:34%}.wind .push{font-size:14px}}
`;
function helm(root,embedded,level){
 const host=document.createElement('div');root.append(host);
 const el=host.attachShadow({mode:'open'});
 el.innerHTML=`<style>${cssStorm}</style><div class="sea ${embedded?'hosted':''}">
 <canvas tabindex="0" aria-label="Steer toward green buoys and avoid rocks. Drag, move the mouse or use the left and right keys. Space pauses the game."></canvas>
 <div class="shade"></div>
 <header><div class="readout">${svg('light')}<div><div class="score"><b>0</b><span> / 16</span></div><div class="marks">${'<i></i>'.repeat(16)}</div></div></div>
 <div class="buttons"><button aria-label="Mute sea sounds" class="sound">${svg('sound')}</button><button aria-label="Pause" class="pause">${svg('pause')}</button></div></header>
 <div class="intro">${embedded?'':'Sail the storm'}<em>Follow the green buoys. Avoid the rocks.</em></div>
 <div class="wind" hidden><span class="small">Crosswind</span><span class="push"></span></div>
 <div class="signal" hidden role="status"></div>
 <div class="arrow" hidden></div>
 <footer><div class="meter"><span class="speed">0</span><span class="unit">kn</span></div><div class="meter"><span class="unit">LVL</span> ${level}</div></footer>
 <div class="guide"><b>‹</b> Drag to steer <b>›</b></div>
 <div class="status" hidden>Autopilot</div>
 <div class="modal" hidden><div class="small">Sail the storm</div><strong></strong><span></span><button></button></div>
 </div>`;
 let get=q=>el.querySelector(q),ui={host,el,sea:get('.sea'),canvas:get('canvas'),score:get('.score b'),marks:get('.marks').children,title:get('.modal strong'),desc:get('.modal span'),action:get('.modal button')};
 for(const c of ['signal','speed','guide','wind','push','intro','status','arrow','modal','sound','pause'])ui[c]=get('.'+c);
 return ui
}
function seaAudio(){
 let ac,volume,wind,engine,filter;
 function open(){
  try{
   if(ac){if(ac.state==='suspended')ac.resume();return}
   ac=new (window.AudioContext||window.webkitAudioContext)();
   volume=ac.createGain();volume.gain.value=0;volume.connect(ac.destination);
   const b=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate),a=b.getChannelData(0);
   for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
   wind=ac.createBufferSource();wind.buffer=b;wind.loop=true;
   filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=520;wind.connect(filter).connect(volume);wind.start();
   engine=ac.createOscillator();engine.type='triangle';
   let gain=ac.createGain();gain.gain.value=.135;engine.connect(gain).connect(volume);engine.start()
  }catch{}
 }
 return {open,update(enabled,s){
  if(!volume||!filter||!engine)return;
  volume.gain.setTargetAtTime(enabled?.36:0,ac.currentTime,.08);
  engine.frequency.setTargetAtTime(32+s.speed*2.5+1.3*Math.sin(s.t*9),ac.currentTime,.077);
  filter.frequency.setTargetAtTime(580+190*Math.sin(s.t*3.5)+Math.abs(s.wind)*245,ac.currentTime,.19)
 },cue(hit){
  if(!volume)return;
  const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=hit?'sawtooth':'sine';
  o.frequency.setValueAtTime(hit?131:1120,t);o.frequency.exponentialRampToValueAtTime(hit?24:998,t+.24);
  g.gain.setValueAtTime(.39,t);g.gain.exponentialRampToValueAtTime(.001,t+.47);
  o.connect(g).connect(volume);o.start();o.stop(t+.53)
 },close(){if(ac)ac.close().catch(()=>{})}}
}
