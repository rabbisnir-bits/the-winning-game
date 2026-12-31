/* Card 87. Load the 3D renderer only after a player chooses the boat. */
(() => {
  let loading;
  const renderer = () => {
    if (window.mountStorm) return Promise.resolve(window.mountStorm);
    if (!loading) loading = new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      const done = () => {
        clearTimeout(timeout);
        tag.onload = tag.onerror = null;
        tag.remove();
        if (window.mountStorm) resolve(window.mountStorm);
        else { loading = null; reject(new Error('Storm renderer unavailable')); }
      };
      const timeout = setTimeout(done, 15000);
      tag.src = 'storm.js?v=2';
      tag.onload = tag.onerror = done;
      document.head.append(tag);
    });
    return loading;
  };

  // Keep the game's existing toolbar and voice controls, but use the whole viewport for steering.
  const css = `
    #app.voyage87 {max-width:none}
    #app.voyage87>.stage {height:100dvh;--bg:#0a1b24;--fg:#fff;--soft:#c6d9dd}
    #app.voyage87>.stage>.bar {padding:0 8px;min-height:44px;border-bottom:1px solid #ffffff14;
      padding-left:max(8px,env(safe-area-inset-left));padding-right:max(8px,env(safe-area-inset-right))}
    #app.voyage87>.stage>.bar>b {overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    #app.voyage87>.stage>.bar>.link {font-size:16px;color:#c6d9dd;text-decoration:none;font-weight:800}
    #app.voyage87>.stage:not(.inPort)>.say {position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%)}
    #app.voyage87>.inPort>.say {text-align:center;padding:12px 16px}
    #app.voyage87>.inPort>.foot {width:min(390px,100%);margin:auto}
    #app.voyage87>.inPort>.foot>.btn {animation:none;opacity:1;color:#0c2517;background:#aaff69;box-shadow:none}
    #app.voyage87>.stage>.bar>.vbtn svg{display:none}
    #app.voyage87>.stage>.bar>.vbtn::before {content:"Voice";font:700 15px system-ui;color:#d8e7ea}
    #app.voyage87>.stage>.bar>.vbtn.on::before {content:"Stop voice";font-size:12px;color:#aaff69}
    #app.voyage87>.stage>.bar>.vbtn{width:62px}
    #app.voyage87>.stage>.bar>.vbtn.mute::before {text-decoration:line-through}
    #app.voyage87 .loading87 {position:absolute;inset:0;display:grid;place-content:center;text-align:center;padding:20px;
      background:linear-gradient(#293e46,#36535c 34%,#12363f 36%,#05161e)}
    #app.voyage87 .loading87 p {color:#d6e6e9;margin-top:8px}
    @media(max-height:520px){
      #app.voyage87>.inPort>.say {padding:5px 16px}
      #app.voyage87>.inPort>.say h2 {font-size:22px;margin-bottom:2px}
      #app.voyage87>.inPort>.say p {font-size:16px}
      #app.voyage87>.inPort>.foot {padding:5px 16px 10px}
      #app.voyage87>.inPort>.foot>.btn {min-height:42px;padding:5px 12px}
    }
  `;

  const originalHint = HOW[87];
  PLAY[87] = (st, win) => {
    const stage = st.play.parentElement;
    const level = lvl(87);
    const demo = ARCADE && location.hash === '#demo';
    const windNames = mix(tx(
      ['Traffic','His mood','The weather','Her answer','The news','Yesterday'],
      ['The weather','The teacher’s mood','Who gets picked','What they say','The other team','Yesterday']
    ));
    let game, closed = false, complete = false;
    const active = () => !closed && !complete && st.play.isConnected;
    const style = h('style', {}, css);
    $app.classList.add('voyage87');
    stage.append(style);
    if (ARCADE) stage.querySelector('.bar button').setAttribute('aria-label', 'Back to all games');
    st.play.append(h('div', {class:'loading87',role:'status'},
      h('h2',{},'Sail the storm'), h('p',{},'Loading the crossing…')));
    const cleanup = () => {
      if (closed) return;
      closed = true;
      $app.classList.remove('voyage87');
      style.remove();
      if (game) { delete window.__sail; game.dispose(); game = null; }
    };
    bin.push(cleanup);
    renderer().then(mount => {
      if (!active()) return;
      st.play.replaceChildren();
      HOW[87] = 'Turn toward the next green light early. Leave room to steer around the rocks.';
      st.say('Follow the green buoys and avoid the rocks.', 'You can’t control the wind. You can steer the boat.');
      game = mount(st.play, {
        level, windNames, demo,
        muted: () => !S.sound,
        blocked: () => closed || document.hidden || !!document.querySelector('dialog[open],.tour'),
        onWind(name) { if (active() && !talking && !demo) speak([name],0); },
        onHit() { if (active() && !demo) buzz(60); },
        onMiss() {},
        onPass() {},
        onFinish(got,total) {
          if (!active() || demo) return;
          complete = true;
          // A collision ends the attempt. Only the completed run counts toward the road.
          const missed = total - got;
          miss(missed);
          setLvl(87, level + (missed===0 ? 2 : missed<=3 ? 1 : missed<=7 ? 0 : -1));
          const line = 'The wind did what it wanted. You did what you could.';
          stage.classList.add('inPort');
          st.say(missed ? `${got} of ${total} buoys` : `All ${total} buoys!`, `The wind never stopped. Neither did you. Next up, level ${lvl(87)}.`, 0);
          snd.win();
          speak([line]);
          st.go('Bring her in', () => win(line));
          st.foot.firstChild.focus({preventScroll:true});
        }
      });
      window.__sail = () => game.state();
    }).catch(err => {
      if (!active()) return;
      console.warn('Using the lighter sailing game.', err);
      cleanup();
      HOW[87] = originalHint;
      clear2(st);
      sailFallback(st,win);
      bin.push(() => { delete window.__sail; });
    });
  };

  // A direct playtest link always opens in the non-saving arcade.
  if (ARCADE && new URLSearchParams(location.search).has('storm')) {
    const openStorm = () => {
      if ($app.querySelector('.arc') || $app.classList.contains('voyage87')) play(CARDS.find(c => c.n===87));
    };
    document.addEventListener('DOMContentLoaded', openStorm, {once:true});
    window.addEventListener('hashchange', () => {
      if (!location.hash || location.hash === '#demo') openStorm();
    });
  }
})();
