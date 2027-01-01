/* 28 — brick breaker: the bricks are old lines about yourself, and morning is on the other side. */
vista(28, 'wall.js?v=1', 'An old wall…', (st, win, app) => {
  st.say('Break the old lines', 'Slide to move. Keep the ball in play.');
  const T = tx(['I always mess up','I’m too old for this','It’s too late','I’m not the type','I never finish','That’s just me','I can’t change','They were right'],['I’m bad at math','I always lose','Nobody picks me','I’m too slow','I can’t do it','I’m not smart','I give up','That’s just me']);
  return mountWall(st.play, {...app.opts, lines: T, on(name, i, s) {
    if (!app.open()) return;
    if (name === 'paddle') tone([[300, 0, .08]], 'triangle', .05);
    if (name === 'break') { snd.lamp(); tone([[120, 0, .12], [70, .03, .16]], 'square', .03); buzz(25); const left = s.left; st.say(left ? `“${T[i]}”` : 'All broken', left ? ['Gone.', 'Not any more.', 'That was then.', 'Says who?'][left % 4] : 'They were only bricks.'); }
    if (name === 'drop') { miss(1); snd.bump(); st.say('Dropped it', 'Here comes another one. You’re allowed to start again.'); }
    if (name === 'end') { snd.win(); later(() => app.open() && st.go('Walk through', () => win('Eight old lines, and not one of them held.')), 1100); }
  }});
});
