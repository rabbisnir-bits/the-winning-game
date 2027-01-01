/* 18 — choose where you are going, then play a hole of golf: no flag, no aim. */
{
  PLAY[18] = hole18; // the two questions come first and stay as they are; only the hole itself is 3D
  vista(18, 'golf.js?v=1', 'Morning mist…', (st, win, app) => {
    st.say('Now take a shot', 'Pull back from the ball, then let go. Where’s the hole? Good question.');
    const tip = h('div', {class: 'vtip', style: 'top:38%;background:#33505ccc'}, 'Where is it?'); st.play.append(tip);
    let last = 0;
    return mountGolf(st.play, {...app.opts, dest: dest(), on(name, s, v) {
      if (!app.open()) return;
      if (name === 'hit') snd.tap();
      if (name === 'miss') miss(1);
      if (name === 'bounce' && v > 60 && Date.now() - last > 90) { last = Date.now(); tone([[240, 0, .05]], 'triangle', Math.min(.07, v / 9000)); }
      if (name === 'clear') { tip.remove(); snd.lamp(); st.say('There’s your flag', `It says “${dest()}”. Now you can aim. Bounce off the walls if you like.`); }
      if (name === 'bigger') st.say('The hole got bigger', 'You kept your eye on it.');
      if (name === 'in') { snd.win(); st.say('In the hole', `${s.n - 1} shot${s.n === 2 ? '' : 's'}, once you could see where you were going.`); st.go('Keep that flag in sight', () => win(`You can only aim at a flag you can see. Yours says “${dest()}”.`)); }
    }});
  });
  const hole3d = PLAY[18];
  PLAY[18] = (st, win) => pick18(st, () => { clear2(st); hole3d(st, win); });
}
