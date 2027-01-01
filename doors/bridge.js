/* 22 — two doors: a path over the heath at sunset. Every gate is a do or a don't. */
vista(22, 'doors.js?v=1', 'Finding the path…', (st, win, app) => {
  const Q = tx([['Your phone buzzes at dinner','Look','Leave it'],['You promised to call','Call','Skip it'],['They start gossiping','Join in','Walk on'],['You were wrong','Say sorry','Say nothing'],['It’s midnight','One more','Sleep']],[['Your phone buzzes during homework','Look','Leave it'],['Practice is today. You’re tired.','Go','Skip it'],['They’re making fun of someone','Join in','Walk away'],['You broke it by accident','Tell','Hide it'],['It’s bedtime','One more','Sleep']]);
  st.say('Two doors, one second', 'Tap the left or right side to change lanes.');
  const ask = picks => {
    snd.win(); app.leave(); st.play.className = 'play scroll'; const near = Q.map(() => 0);
    st.say('Five doors, picked fast', `Which ones brought you closer to “${dest()}”? Only you know.`);
    st.play.replaceChildren(h('div', {class: 'col fade'}, Q.map((q, k) => h('button', {class: 'opt', 'aria-pressed': 'false', onclick: e => { near[k] ^= 1; const x = e.currentTarget; x.classList.toggle('sel', !!near[k]); x.setAttribute('aria-pressed', !!near[k]); near[k] ? snd.good() : snd.tap(); }}, h('span', {style: 'display:block;font-size:15.5px;opacity:.8'}, q[0]), h('b', {}, q[1 + picks[k]])))));
    st.go('That’s my run', () => { const n = near.reduce((a, c) => a + c, 0); win(n === 5 ? 'Five steps closer. Each one was a small yes or a small no.' : `${n} closer, ${5 - n} not. Seeing it is what lets you turn.`); });
  };
  return mountDoors(st.play, {...app.opts, doors: Q, kid: kid(), onMove: () => snd.tap(), on(name, v, s) {
    if (!app.open()) return;
    if (name === 'gate') { const q = Q[v]; st.say(q[0], 'Which door?', 0); speak([`${q[0].replace(/\.$/, '')}. ${q[1]}, or ${q[2].toLowerCase()}?`]); }
    if (name === 'through') tone([[523, 0, .2], [659, .07, .3]]);
    if (name === 'trip') { miss(1); snd.bump(); }
    if (name === 'coin') snd.lamp();
    if (name === 'end') later(() => app.open() && ask(s.picks), 900);
  }});
});
