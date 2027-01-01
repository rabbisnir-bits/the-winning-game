/* 21 — tangled roads in a valley: from the start it's a guess, from the flag there is only one way. */
vista(21, 'roads.js?v=1', 'Drawing the map…', (st, win, app) => {
  let round = 0, n = 4, perm = [], flag = 0, right = 0, tries = 0, lock = 0, view = null;
  const game = mountRoads(st.play, {...app.opts, kid: kid(), ready: v => { view = v; }});
  const deal = () => { n = [4, 5, 6][round]; const K = [5, 7, 8][round]; perm = [[...Array(n).keys()]]; for (let k = 0; k < K; k++) { const a = perm[k].slice(); for (let i = k % 2; i < n - 1; i += 2) if (Math.random() < .78 || k < 2) [a[i], a[i + 1]] = [a[i + 1], a[i]]; perm.push(a); } flag = Math.random() * n | 0; right = perm[K][flag]; if (right === flag && round < 2 && Math.random() < .7) return deal(); tries = 0; lock = 0; 
    view.deal({perm, n, flag, seed: 3 + round}); st.say(['Which road gets to the flag?', 'Again. Faster this time.', 'Six roads'][round], round ? 'Tip: put your finger on the flag and follow the road back.' : 'Tap a number at the bottom.');
    st.foot.replaceChildren(h('div', {style: `display:grid;grid-template-columns:repeat(${n},1fr);gap:8px;margin:0 -12px`}, [...Array(n).keys()].map(r => h('button', {class: 'btn', style: 'padding:8px 0', 'aria-label': `Take road ${r + 1}`, onclick: () => go(r)}, r + 1)))); };
  const go = r => { if (lock) return; lock = 1; tries++; snd.tap(); view.walk(r, () => { if (!app.open()) return;
    if (r === right) { snd.good(); view.good(r); if (round < 2) { st.say('That’s the one', tries > 1 ? 'Next time, start at the flag.' : 'Did you start at the flag?'); later(() => { if (app.open()) { round++; deal(); } }, 1700); } else { snd.win(); st.say('You found all three', 'From the flag there’s only ever one way back.'); st.go('Start walking', () => win('Start at the end, and the way there shows itself.')); } }
    else { miss(2); snd.bump(); st.say('Dead end', 'Don’t guess. Put your finger on the flag and trace it back.'); later(() => { view.clear(); lock = 0; }, 1000); } }); };
  deal(); return game;
});
