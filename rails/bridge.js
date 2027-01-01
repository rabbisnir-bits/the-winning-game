/* 5 — trains of thought in a misty valley. Reva's guided practice keeps its own simple track. */
{
  const COUNT = 6;
  vista(5, 'rails.js?v=1', 'The mist is lifting…', (st, win, app) => {
    st.say('Don’t get on the trains', 'Swipe left or right to change tracks. Up to jump, down to slide.');
    const T = THOUGHTS(), ui = h('div', {class: 'h3d', html: '<div class="pb"><i></i></div><div class="cc"><b>0</b></div><div class="hp"></div>'}), [pb, cc, hp] = ['.pb i', '.cc b', '.hp'].map(q => ui.querySelector(q)); let hint = '', streak = 0, lastCoin = 0;
    const on = (name, a, s) => {
      if (!app.open()) return;
      if (name === 'side') snd.bump();
      if (name === 'move') tone([[420, 0, .07]], 'triangle', .04);
      if (name === 'jump') tone([[330, 0, .12], [494, .06, .14]], 'triangle', .05);
      if (name === 'duck') tone([[220, 0, .12]], 'triangle', .05);
      if (name === 'coin') { const now = Date.now(); streak = now - lastCoin < 600 ? Math.min(9, streak + 1) : 0; lastCoin = now; tone([[660 * Math.pow(1.06, streak), 0, .14], [990 * Math.pow(1.06, streak), .04, .16]], 'sine', .045); }
      if (name === 'hurt') { miss(s.hits > 2 ? 2 : 1); snd.bump(); a === 'low' ? st.say('Jump that one', 'Swipe up.') : a === 'high' ? st.say('Slide under that one', 'Swipe down.') : st.say(`You got on ${a}’s train`, 'It’s all right. Step off.'); }
      if (name === 'think') { const q = T[s.ti], first = !s.ti; thought(st, q, first).then(good => { if (!app.open()) return; if (!good) miss(2); game.act.answer(good, q[1]); }); }
      if (name === 'end') { snd.win(); st.say('You stayed here', `You noticed ${s.ok} of ${COUNT} thoughts, and picked up ${s.got} coins on the way.`); st.go('Step off the track', () => win('The trains will keep coming. You don’t have to get on.')); }
    };
    let acts = null; const game = {act: new Proxy({}, {get: (_, k) => (...a) => acts && acts[k](...a)})};
    const view = mountRails(st.play, {...app.opts, kid: kid(), mix, thoughts: COUNT, rate: () => st.rate ? st.rate() : 1, on, ready: a => { acts = a; }});
    st.play.append(ui);
    trackPad(st, d => acts.move(d), () => { const s = view.state(); return !!(s.over || s.think); });
    later(() => acts && acts.begin(), 2600);
    frame(() => { if (!app.open()) return; const s = view.state(); pb.style.width = Math.min(100, s.z / s.END * 100) + '%'; if (cc.textContent !== String(s.got)) cc.textContent = s.got; const m = s.over || s.think ? '' : s.live ? s.hint : 'Swipe to move'; if (m !== hint) { hint = m; if (m) hp.textContent = m; hp.classList.toggle('on', !!m); } });
    return view;
  });
}
