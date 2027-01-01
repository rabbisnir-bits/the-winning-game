/* 30 — sliding cars in a courtyard: staring at the red car won't move it, moving the others will. */
vista(30, 'jam.js?v=1', 'Parking the cars…', (st, win, app) => {
  st.say('Get the red car out', tx('Staring at it won’t help. What can you move?', 'Don’t stare at it. What can you move?'));
  const cars = JAMS[Math.random() * JAMS.length | 0].map(c => ({...c})); let moves = 0, done = 0, hints = 0, view = null;
  const range = i => { const c = cars[i], occ = (x, y) => cars.some(o => o !== c && (o.v ? x === o.x && y >= o.y && y < o.y + o.l : y === o.y && x >= o.x && x < o.x + o.l)), p = c.v ? c.y : c.x; let a = p, z = p; while (a > 0 && !occ(c.v ? c.x : a - 1, c.v ? a - 1 : c.y)) a--; while (z + c.l < 6 && !occ(c.v ? c.x : z + c.l, c.v ? z + c.l : c.y)) z++; return [a, z]; };
  const place = (i, p) => { const c = cars[i]; if (done || p === (c.v ? c.y : c.x)) return; c.v ? c.y = p : c.x = p; moves++; snd.tap(); if (cars[0].x + cars[0].l >= 6) { done = 1; view.leave(); snd.win(); st.say('Out', `${moves} moves. You never pushed the red car through anything.`); later(() => app.open() && st.go('Drive on', () => win('You worked on what could move, and the way opened.')), 900); } else if (moves === 4) st.say('That’s it', 'Each one you move gives you more room.'); };
  const game = mountJam(st.play, {...app.opts, cars, range, ready: v => { view = v; }, on(name, i, p) { if (!app.open()) return; if (name === 'stuck') snd.bump(); if (name === 'place') place(i, p); }});
  st.foot.replaceChildren(h('button', {class: 'btn ghost', onclick: () => { if (done) return; const s = jamSolve(cars); if (!s || !s.length) return; hints++; miss(hints > 1 ? 2 : 1); const [i, p] = s[0]; view.hint(i); st.say('Try this one', 'One move at a time.'); later(() => { if (!done && app.open()) { view.set(i, p); place(i, p); } }, 700); }}, 'Show me one move'));
  return game;
});
