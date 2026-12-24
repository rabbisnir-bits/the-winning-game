// Game fixes, applied to the unpacked scripts at build time.
// Each edit must match exactly once; anything else is reported in the build log and left alone.
// When a fix is moved into the packed source (site.bin), delete it here.
import {readFileSync, writeFileSync} from 'node:fs';

const dir = process.argv[2] || 'public';

function edit(file, pairs) {
  const path = `${dir}/${file}`;
  let text = readFileSync(path, 'utf8');
  for (const [from, to] of pairs) {
    if (text.split(from).length === 2) text = text.replace(from, () => to);
    else console.log('FIX MISSED', file, from.slice(0, 60));
  }
  writeFileSync(path, text);
}

// MindPause: a skipped letter gets a dashed outline; only a finished one turns gold.
edit('mp.js', [
  ['let bar;const step=i=>', 'let bar;const did=new Set();const step=i=>'],
  [
    'for(let j=0;j<i;j++)bar.lit(j);bar.cur(i);const next',
    "for(let j=0;j<i;j++)did.has(j)?bar.lit(j):bar.children[j].classList.add('skipped');bar.cur(i);const next",
  ],
  ['s.f(st,()=>{bar.lit(i);snd.good()', 's.f(st,()=>{did.add(i);bar.lit(i);snd.good()'],
]);

// Train game: replace the last obstacle's tip while a thought is on screen.
edit('games.js', [
  [
    'st.play.append(box);speak([{t,gap:200}',
    "st.say('A thought just came','Is it here now, or can you let it pass?',0);st.play.append(box);speak([{t,gap:200}",
  ],
]);

// Menu: the main choices first, the rest behind a More button.
function tidyMenu(d) {
  const main = ['Coins and scoreboard', 'All games', 'See my road', 'Save my results', 'Send my progress to my coach'];
  const col = d.querySelector('.col');
  const all = [...col.children];
  const find = label => all.find(b => b.textContent === label);
  const top = main.map(find).filter(Boolean);
  const close = find('Close');
  const rest = all.filter(b => !top.includes(b) && b !== close);
  const showRest = () => {
    snd.tap();
    more.replaceWith(...rest);
    rest[0].focus();
  };
  const more = h('button', {class: 'btn ghost', 'aria-expanded': 'false', onclick: showRest}, 'More');
  col.replaceChildren(...top, more, close);
}
const menuEnd = "'Start over'),h('button',{class:'link',onclick:()=>d.close()},'Close')))";
edit('map.js', [[menuEnd + '}', `${menuEnd};tidyMenu(d)}\n${tidyMenu}`]]);
