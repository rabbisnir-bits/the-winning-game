/* 71 — spinning plates on a theatre stage: each plate is a part of your life, and they all pull on each other. */
vista(71, 'plates.js?v=1', 'Curtain up…', (st, win, app) => {
  const Z = PARTS(), L0 = lvl(71), C = ['#7ed0ea','#8fd18a','#ffc45c','#ff9a7a','#e59ae0','#a9a3ff','#7ed0ea','#8fd18a','#ffc45c','#ff9a7a','#e59ae0','#a9a3ff'];
  st.say('Each plate is a part of your life', 'When one wobbles, tap it. If one falls, all the others get harder.');
  const tip = h('div', {class: 'vtip', style: 'top:47%;opacity:0;transition:opacity .3s;background:#ffc45c;color:#2b1503'}), bar = h('div', {class: 'vbar'}, h('i', {})), tag = h('div', {class: 'vtag'}, 'Level ' + L0); st.play.append(tip, bar, tag); let off = 0; const tell = m => { tip.textContent = m; tip.style.opacity = 1; clearTimeout(off); off = later(() => { tip.style.opacity = 0; }, 1300); };
  const game = mountPlates(st.play, {...app.opts, names: Z.slice(0, 6).map(x => x[0]), level: L0, on(name, i, s) {
    if (!app.open()) return;
    if (name === 'spin') { snd.tap(); buzz(15); }
    if (name === 'faster') tell('Faster');
    if (name === 'fall') { miss(s.drops > 3 ? 1 : 2); tell('Slower for a bit'); st.say(`${s.P[i].p} fell`, 'The others are wobbling faster now. Pick them up.'); }
    if (name === 'smash') { snd.bump(); tone([[1900, 0, .05], [2600, .03, .06], [1500, .07, .09]], 'triangle', .035); }
    if (name === 'end') { snd.win(); const drops = s.drops, n = L0 + (drops === 0 ? 2 : drops <= 2 ? 1 : drops <= 4 ? 0 : -1); setLvl(71, n); const T = 'Which parts of your life need some care today?', V = 'Pick as many as you like.'; later(() => { if (!app.open()) return; app.leave(); tip.remove(); bar.remove(); tag.remove(); st.play.className = 'play scroll';
      st.say(T, `${drops ? drops === 1 ? 'One plate fell' : drops + ' plates fell' : 'Not one fell'}. Next time: level ${lvl(71)}. ${V}`, 0); chooseMany(st, Z.map((x, k) => ({t: x[0], sub: x[1], c: C[k]})), [drops ? 'You kept it going' : 'Not one fell', T, V], L => { S.low = L.length === 1 ? L[0] : ''; S.lows = L; save(); win(L.length ? 'When one plate wobbles, you feel it in all of them. Start with one small thing.' : 'All steady today. That’s worth noticing.'); }); }, 1600); }
  }});
  frame(() => { if (app.open()) bar.firstChild.style.width = Math.min(100, game.state().t / 32 * 100) + '%'; });
  return game;
});
