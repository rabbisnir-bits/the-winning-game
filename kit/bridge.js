/* The realistic 3D games. Each loads only when it is opened, and the flat game stays as the fallback. */
const vistaCss = `
  #app.vista {max-width:none}
  #app.vista>.stage {height:100dvh;--bg:#15191d;--fg:#fff;--soft:#eef1ee;position:relative}
  #app.vista>.stage>.play {position:absolute;inset:0;overflow:hidden}
  #app.vista>.stage>.play::after {content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(#0a1016a8,#0a101666 14%,transparent 27%),radial-gradient(ellipse at 50% 55%,transparent 60%,#05080c66 120%)}
  #app.vista>.stage>.bar,#app.vista>.stage>.say,#app.vista>.stage>.foot {position:relative;z-index:2;text-shadow:0 1px 8px #000a}
  #app.vista>.stage>.say {pointer-events:none;max-width:560px}
  #app.vista>.stage>.foot {margin-top:auto;width:min(420px,100%);margin-inline:auto}
  #app.vista>.stage>.foot .btn {animation:none;opacity:1;text-shadow:none}
  #app.vista .vload {position:absolute;inset:0;display:grid;place-content:center;text-align:center;background:linear-gradient(#35465f,#c9896a 46%,#3a3a2b 48%,#1b1d17);color:#fff;font-size:18px}
  #app.vista .vtip {position:absolute;left:50%;top:56%;transform:translate(-50%,-50%);z-index:3;pointer-events:none;background:#0b1118c9;color:#fff;font-weight:800;font-size:23px;padding:10px 24px;border-radius:26px;white-space:nowrap}
  #app.vista .vbar {position:absolute;z-index:3;left:20px;right:20px;bottom:calc(14px + env(safe-area-inset-bottom));height:7px;border-radius:5px;background:#ffffff38;overflow:hidden;pointer-events:none}
  #app.vista .vbar i {display:block;height:100%;width:0;background:#ffc45c;border-radius:5px}
  #app.vista .stage>.foot:not(:empty)~.vbar {display:none}
  #app.vista .vtag {position:absolute;z-index:3;right:20px;bottom:calc(28px + env(safe-area-inset-bottom));font-weight:800;font-size:17px;color:#fff;text-shadow:0 1px 6px #000;pointer-events:none}
  #app.vista .foot .btn.ghost {color:#fff;background:#0b1118a6}
  #app.vista .foot .btn[disabled] {opacity:.62}
  #app.vista .h3d {z-index:3;inset:auto 0 calc(92px + env(safe-area-inset-bottom)) 0;height:34px}
  #app.vista .h3d .hp {top:-46vh}
  #app.vista .think {z-index:4}
  @media(max-height:520px){#app.vista>.stage>.say{max-width:46%}#app.vista>.stage>.say h2{font-size:22px}#app.vista>.stage>.say p{font-size:15px}}
`;
const fetched = {};
const pull = src => fetched[src] || (fetched[src] = new Promise((ok, no) => { const e = document.createElement('script'), fail = () => { delete fetched[src]; e.remove(); no(Error('Could not load ' + src)); }, t = setTimeout(fail, 15000); e.src = src; e.onload = () => { clearTimeout(t); ok(); }; e.onerror = () => { clearTimeout(t); fail(); }; document.head.append(e); }));
/* vista(card number, script, the screen's words while loading, start): start(mount area, helpers) returns {dispose, state} */
function vista(n, script, loading, start) {
  const flat = PLAY[n];
  PLAY[n] = (st, win) => {
    let game, closed = false; const style = h('style', {}, vistaCss), stage = st.play.parentElement, note = h('div', {class: 'vload', role: 'status'}, loading);
    const close = () => { if (closed) return; closed = true; $app.classList.remove('vista'); style.remove(); note.remove(); if (game) { game.dispose(); game = null; delete window.__vista; } };
    bin.push(close); $app.classList.add('vista'); stage.append(style); st.play.append(note);
    pull('kit.js?v=3').then(() => pull(script)).then(() => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)))).then(() => {
      if (closed) return;
      const app = {muted: () => !S.sound, blocked: () => closed || document.hidden || !!document.querySelector('dialog[open],.tour'), open: () => !closed && st.play.isConnected, leave: close};
      app.opts = {muted: app.muted, blocked: app.blocked};
      game = start(st, win, app);
      window.__vista = () => game.state(); note.remove();
    }).catch(err => { if (closed || !st.play.isConnected) return; console.warn('Using the flat game.', err); close(); clear2(st); flat(st, win); });
  };
}
