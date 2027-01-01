/* 31 — drive by looking, at sunrise. Adults drive; ages 10 to 13 ride a bike. */
vista(31, 'road.js?v=1', 'Sunrise in a moment…', (st, win, app) => {
  const level = lvl(31);
  st.say(tx('The car goes where you look', 'The bike goes where you look'), 'Keep your finger on the clear road. The rocks will pull at your eyes.');
  return mountRoad(st.play, {
    level, kid: kid(), muted: app.muted, blocked: app.blocked,
    onBump(bumps) { if (!app.open()) return; miss(bumps > 4 ? 1 : 2); snd.bump(); st.say('Bump', 'You looked at the rock. Look at the gap.'); },
    onArrive(bumps) {
      if (!app.open()) return;
      snd.good(); setLvl(31, level + (bumps === 0 ? 2 : bumps <= 2 ? 1 : bumps <= 5 ? 0 : -1));
      st.say(bumps ? `You made it, with ${bumps} bump${bumps > 1 ? 's' : ''}` : 'A clean run', bumps ? 'Each one started with where you looked.' : 'You never gave the rocks your eyes.');
      st.go('Arrive', win);
    }
  });
});
