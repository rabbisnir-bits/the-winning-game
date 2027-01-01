/* 90 — the monkey and the jar, in a jungle clearing: what you won't let go of is what holds you. */
vista(90, 'jar.js?v=1', 'Someone is hungry…', (st, win, app) => {
  st.say('Grab the banana', 'Press and hold it.'); const tip = h('div', {class: 'vtip', style: 'top:86%'}, 'Press and hold');
  const L = ['Got it. Now pull your hand out.', 'It won’t fit through the neck.', 'Pull harder.', 'You’re holding it. It’s holding you.'];
  const game = mountJar(st.play, {...app.opts, on(name, k) {
    if (!app.open()) return;
    if (name === 'grab') { tip.remove(); snd.tap(); }
    if (name === 'stage') { st.say(L[k], k === 3 ? 'Let go whenever you’re ready.' : ''); if (k) buzz(40); }
    if (name === 'early') st.say('Try holding on a little longer', 'See how it feels.');
    if (name === 'free') { snd.good(); st.say('Your hand is free', 'The jar was never locked.'); st.go('Move on', win); }
  }}); st.play.append(tip); return game;
});
