/* 32 — red light, green light: a city crossing after rain. Stopping keeps what you have; pushing on loses it. */
vista(32, 'street.js?v=1', 'Waiting for the light…', (st, win, app) => {
  st.say('Hold to walk', 'Let go when the light turns red.');
  const tip = h('div', {class: 'vtip'}, 'Press and hold'), bar = h('div', {class: 'vbar'}, h('i', {})); st.play.append(tip, bar);
  const game = mountStreet(st.play, {...app.opts, kid: kid(), onHold: () => tip.remove(), on(name, s) {
    if (!app.open()) return;
    if (name === 'amber') tone([[440, 0, .12]], 'square', .03);
    if (name === 'red') { tone([[196, 0, .3]], 'square', .04); st.say('Red', 'Stop.'); }
    if (name === 'green') { snd.tap(); st.say('Green', 'Go.'); }
    if (name === 'caught') { miss(2); snd.bump(); st.say('Back you go', s.caught > 2 ? 'Pushing on costs more than stopping.' : 'You kept going on red.'); }
    if (name === 'across') { bar.remove(); snd.win(); const c = s.caught; st.say('You’re across', c ? `${c} time${c > 1 ? 's' : ''} you pushed on, and lost ground. Every stop kept what you had.` : 'You stopped every single time.'); st.go('Keep going', () => win(c ? 'Pushing on cost you ground. Stopping never did.' : 'Stopping never cost you a step.')); }
  }});
  frame(() => { if (app.open()) bar.firstChild.style.width = game.state().x * 100 + '%'; });
  return game;
});
