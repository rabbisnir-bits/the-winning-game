/* 13 — hold on: a quiet hill at night, a tree that grows gold, and signs that shout that you're missing out. */
vista(13, 'tree.js?v=1', 'Waiting for the stars…', (st, win, app) => {
  const L0 = lvl(13); let view = null, tip = null;
  const ui = h('div', {class: 'vtag', style: 'bottom:calc(30px + env(safe-area-inset-bottom))'}, '0 of 20'), bar = h('div', {class: 'vbar'}, h('i', {})), gone = h('div', {class: 'vtip', style: 'top:33%;opacity:0;transition:opacity .35s'}, 'Gone. And you’re fine.');
  const start = () => {
    if (view) view.dispose(); slip = 0; st.foot.replaceChildren(); st.say('Press and hold the tree', 'It grows while you hold. Don’t let go until it’s full.'); tip?.remove(); tip = h('div', {class: 'vtip', style: 'top:83%'}, 'Press and hold here'); let off = 0;
    view = mountTree(st.play, {...app.opts, level: L0, lures: mix(LURES()), on(name, v, s) {
      if (!app.open()) return;
      if (name === 'hold') tip.remove();
      if (name === 'beat') snd.beat();
      if (name === 'lure') { tone([[880, 0, .09], [880, .13, .09], [1100, .26, .14]], 'square', .03); buzz([40, 40, 40]); speak([s.L.t], 0); }
      if (name === 'tick') tone([[700 + v * 140, 0, .08]], 'square', .028);
      if (name === 'gone') { tone([[300, 0, .2], [220, .12, .3]], 'triangle', .04); gone.style.opacity = 1; clearTimeout(off); off = later(() => { gone.style.opacity = 0; }, 900); }
      if (name === 'full') { shush(); clearTimeout(off); gone.remove(); slip = 0; snd.win(); setLvl(13, L0 + 1); const a = 'Full. You held on.', b = 'Every one of those felt like the last chance. None of them were.'; st.say(a, b, 0); speak([a, b]); st.go('Take all 20', () => win(b)); }
      if (name === 'end') { shush(); const n = treeN(s), p = s.p; slip = Math.max(1, Math.round(8 - p * 7)); snd.bump(); if (p < .5) setLvl(13, L0 - 1); const b = 'It said last chance. It wasn’t. Do you want to feel what holding on is like?'; st.say(`You let go with ${n}`, b, 0); speak(['You let go.', b]); st.foot.replaceChildren(h('button', {class: 'btn', onclick: () => { snd.tap(); start(); }}, 'Try again'), h('button', {class: 'link', style: 'width:100%;margin-top:8px;color:#fff', onclick: () => win('')}, `Keep my ${n}`)); }
    }}); st.play.append(tip, ui, bar, gone);
  };
  const treeN = s => Math.floor(s.p * 20 + 1e-6); start(); let was = '';
  frame(() => { if (!app.open()) return; const s = view.state(), m = `${s.coins} of 20`, done = !!s.over; if (m !== was) { was = m; ui.textContent = m; } bar.firstChild.style.width = s.p * 100 + '%'; ui.style.display = bar.style.display = done ? 'none' : ''; });
  return {dispose: () => view.dispose(), state: () => view.state()};
});
