// Unpacks the site into public/ using the SITE_KEY saved in Vercel, then adds media, voice, fixes and polish.
import {createDecipheriv, createHash} from 'node:crypto';
import {copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

if (!process.env.SITE_KEY) throw new Error('SITE_KEY is missing');
const key = Buffer.from(process.env.SITE_KEY.trim(), 'hex');

// site.bin is: 12 bytes iv, 16 bytes tag, then the encrypted archive.
const packed = readFileSync('site.bin');
const decipher = createDecipheriv('aes-256-gcm', key, packed.subarray(0, 12));
decipher.setAuthTag(packed.subarray(12, 28));
writeFileSync('/tmp/site.tgz', Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]));
mkdirSync('public', {recursive: true});
execFileSync('tar', ['xzf', '/tmp/site.tgz', '-C', 'public']);
console.log('site unpacked');

// The moving pictures are fetched from where they were rendered, and checked; without one the game shows its still.
for (const m of JSON.parse(readFileSync('media.json'))) {
  try {
    const res = await fetch(m.url);
    if (!res.ok) throw new Error(res.status);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (createHash('sha256').update(bytes).digest('hex') !== m.sha256) throw new Error('not the file expected');
    if (m.to === 'v') {
      writeFileSync('/tmp/v.tar', bytes);
      execFileSync('tar', ['xf', '/tmp/v.tar', '-C', 'public']);
    } else {
      mkdirSync('public/v', {recursive: true});
      writeFileSync(`public/${m.to}`, bytes);
    }
    console.log('media ok', m.to, bytes.length);
  } catch (e) {
    console.log('MEDIA MISSING', m.to, e.message);
  }
}

// The recorded lines: each clip gets the name the game asks for.
if (existsSync('public/vomap.json') && existsSync('public/voc')) {
  mkdirSync('public/vo', {recursive: true});
  let found = 0, missing = 0;
  for (const [name, clip] of Object.entries(JSON.parse(readFileSync('public/vomap.json')))) {
    const src = `public/voc/${clip}.mp3`;
    if (existsSync(src)) {
      copyFileSync(src, `public/vo/${name}.mp3`);
      found++;
    } else missing++;
  }
  copyFileSync('public/voc/_.mp3', 'public/vo/_.mp3');
  console.log('voice lines', found, 'missing', missing);
}
rmSync('public/voc', {recursive: true, force: true});
rmSync('public/vomap.json', {force: true});

for (const step of ['fixes.mjs', 'polish.mjs', 'storm/restore.mjs', 'storm/install.mjs', 'kit/install.mjs']) execFileSync('node', [step, 'public'], {stdio: 'inherit'});
