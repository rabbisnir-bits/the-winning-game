// Polish step: runs after the site is unpacked. Same design; tidier shadows, fades, heights, focus and pop-ups.
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.argv[2]||'public';
let c=readFileSync(dir+'/app.css','utf8'),n0=c.length;
const swap=(a,b)=>{if(c.includes(a))c=c.split(a).join(b);else console.log('polish: skipped',a.slice(0,50))};
// shadows carry the navy of the game instead of plain black
c=c.replace(/((?:box-shadow|drop-shadow)[^;}]*)/g,s=>s.replace(/#000([2-8])\b/g,(m,a)=>'#04203f'+Math.min(255,Math.round(parseInt(a+a,16)*1.15)).toString(16).padStart(2,'0')));
// full screens use the height that is always visible on a phone
c=c.replace(/\b(min-height|height):100dvh/g,'$1:100svh');
// fades ease out instead of stopping at a hard edge
swap('linear-gradient(#04203f00,#04203f 34%)','linear-gradient(#04203f00,#04203f1f 7%,#04203f66 15%,#04203fb8 23%,#04203feb 30%,#04203f 38%)');
swap('linear-gradient(#000 84%,transparent)','linear-gradient(#000 74%,#000000e0 81%,#00000094 88%,#0000003d 95%,transparent)');
swap('linear-gradient(#000 72%,transparent)','linear-gradient(#000 62%,#000000e0 72%,#00000094 83%,#0000003d 93%,transparent)');
swap('linear-gradient(#000 70%,transparent)','linear-gradient(#000 60%,#000000e0 70%,#00000094 82%,#0000003d 93%,transparent)');
// no overflow rule on html: it stops body's scroll lock reaching the page, which jumps to the top and hides the tour box
c+=`
/* polish */
.btn,.link{text-wrap:balance}.quote,.case{hanging-punctuation:first last}.purse,.pct,.cd,.hcount{font-variant-numeric:tabular-nums}
:is(summary,a,dialog button):focus-visible{outline:3px solid #1f6fb5;outline-offset:3px}
@media(prefers-reduced-motion:no-preference){dialog[open]:not(.zoom){animation:fxin .3s cubic-bezier(.2,.8,.2,1)}dialog[open]::backdrop{animation:fxbg .3s}@keyframes fxin{from{opacity:0;translate:0 16px;scale:.97}}@keyframes fxbg{from{opacity:0}}
details{interpolate-size:allow-keywords}details::details-content{block-size:0;overflow:clip;transition:block-size .32s cubic-bezier(.2,.8,.2,1),content-visibility .32s allow-discrete}details[open]::details-content{block-size:auto}
.pips i{transition:width .3s cubic-bezier(.2,.8,.2,1),background .3s}.lamp i,.dots i,.bcount i,.dcount i{transition:background .3s,box-shadow .3s}}
`;
writeFileSync(dir+'/app.css',c);
let h=readFileSync(dir+'/index.html','utf8');
if(!h.includes('og:title'))h=h.replace('</title>','</title>\n<meta name="description" content="A phone game that walks from where you are to who you want to become."><meta property="og:title" content="The Winning Game"><meta property="og:description" content="A phone game that walks from where you are to who you want to become."><meta property="og:image" content="https://the-winning-game.vercel.app/icon.png"><meta name="twitter:card" content="summary">');
writeFileSync(dir+'/index.html',h);console.log('polished',n0,'to',c.length);
