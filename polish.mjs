// Polish step: runs after the site is unpacked. Same design; tidier shadows, fades, heights, focus and pop-ups.
import {readFileSync, writeFileSync} from 'node:fs';

const dir = process.argv[2] || 'public';

let css = readFileSync(`${dir}/app.css`, 'utf8');
const before = css.length;

const swap = (from, to) => {
  if (css.includes(from)) css = css.split(from).join(to);
  else console.log('polish: skipped', from.slice(0, 50));
};

// Shadows carry the navy of the game instead of plain black.
const navy = (_, digit) => {
  const alpha = Math.min(255, Math.round(parseInt(digit + digit, 16) * 1.15));
  return '#04203f' + alpha.toString(16).padStart(2, '0');
};
css = css.replace(/((?:box-shadow|drop-shadow)[^;}]*)/g, s => s.replace(/#000([2-8])\b/g, navy));

// Full screens use the height that is always visible on a phone.
css = css.replace(/\b(min-height|height):100dvh/g, '$1:100svh');

// Fades ease out instead of stopping at a hard edge.
swap('linear-gradient(#04203f00,#04203f 34%)', 'linear-gradient(#04203f00,#04203f1f 7%,#04203f66 15%,#04203fb8 23%,#04203feb 30%,#04203f 38%)');
swap('linear-gradient(#000 84%,transparent)', 'linear-gradient(#000 74%,#000000e0 81%,#00000094 88%,#0000003d 95%,transparent)');
swap('linear-gradient(#000 72%,transparent)', 'linear-gradient(#000 62%,#000000e0 72%,#00000094 83%,#0000003d 93%,transparent)');
swap('linear-gradient(#000 70%,transparent)', 'linear-gradient(#000 60%,#000000e0 70%,#00000094 82%,#0000003d 93%,transparent)');

// Never set overflow on html here: it stops body's scroll lock reaching the page,
// which jumps to the top and leaves the tour box off-screen.
css += `
/* polish */
.btn,.link{text-wrap:balance}
.quote,.case{hanging-punctuation:first last}
.purse,.pct,.cd,.hcount{font-variant-numeric:tabular-nums}
.hbar span.skipped{box-shadow:none;outline:2px dashed #ffffff55;outline-offset:-2px;color:#b7d5e6}
:is(summary,a,dialog button):focus-visible{outline:3px solid #1f6fb5;outline-offset:3px}
@media(prefers-reduced-motion:no-preference){
  dialog[open]:not(.zoom){animation:fxin .3s cubic-bezier(.2,.8,.2,1)}
  dialog[open]::backdrop{animation:fxbg .3s}
  @keyframes fxin{from{opacity:0;translate:0 16px;scale:.97}}
  @keyframes fxbg{from{opacity:0}}
  details{interpolate-size:allow-keywords}
  details::details-content{block-size:0;overflow:clip;transition:block-size .32s cubic-bezier(.2,.8,.2,1),content-visibility .32s allow-discrete}
  details[open]::details-content{block-size:auto}
  .pips i{transition:width .3s cubic-bezier(.2,.8,.2,1),background .3s}
  .lamp i,.dots i,.bcount i,.dcount i{transition:background .3s,box-shadow .3s}
}
`;
css += `
dialog.about .abt .role{margin:6px 0 5px}
dialog.about .abt h2{white-space:normal;text-wrap:balance;margin:0 0 18px}
`;
writeFileSync(`${dir}/app.css`, css);

// Link preview for WhatsApp and the like.
const about = 'A phone game that walks from where you are to who you want to become.';
const tags = [
  `<meta name="description" content="${about}">`,
  '<meta property="og:title" content="The Winning Game">',
  `<meta property="og:description" content="${about}">`,
  '<meta property="og:image" content="https://the-winning-game.vercel.app/icon.png">',
  '<meta name="twitter:card" content="summary">',
].join('');
let html = readFileSync(`${dir}/index.html`, 'utf8');
if (!html.includes('og:title')) html = html.replace('</title>', `</title>\n${tags}`);
const names = 'Dr. Gerard Meyer and Robert Lebovits';
writeFileSync(`${dir}/demo.mp4`, readFileSync('intro-final.mp4'));
const credit = 'Developed by two psychologists';
const map = readFileSync(`${dir}/map.js`, 'utf8')
  .replaceAll("'demo.mp4'", "'demo.mp4?v=joint-credit'")
  .replace("h('h2',{},'Abraham Gérard Meyer, Ph.D.'),h('p',{class:'role'},'Founder')",
           `h('p',{class:'role'},'${credit}'),h('h2',{},'${names}')`)
  .replace('I’m 10 to 13', 'I’m a kid')
  .replace('From the work of', credit)
  .replaceAll('Abraham Gérard Meyer, Ph.D.', names)
  .replaceAll('About Dr. Meyer', 'About the developers')
  .replace('his Mind EVOKE', 'their Mind EVOKE');
const results = readFileSync(`${dir}/results.js`, 'utf8')
  .replace('MindfulChoice, by Dr. Abraham Gérard Meyer', credit + ', ' + names);
if (!map.includes('I’m a kid') || map.includes('I’m 10 to 13') ||
    map.split(names).length < 3 || !results.includes(names) ||
    /About Dr\. Meyer|Abraham Gérard Meyer|his Mind EVOKE|'Founder'/.test(map + results)) {
  throw new Error('Check the game credits before publishing');
}
writeFileSync(`${dir}/map.js`, map + "\n;window.addEventListener('load',()=>{if(location.hash==='#credits')about()},{once:true});\n");
writeFileSync(`${dir}/results.js`, results);
const version = String(Date.now());
writeFileSync(`${dir}/ver.txt`, version);
html = html.replace(/"(app\.css|map\.js|results\.js)"/g, `"$1?v=${version}"`);
writeFileSync(`${dir}/index.html`, html);

console.log('polished', before, 'to', css.length);
