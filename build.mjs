// unpacks the site into public/ using the SITE_KEY saved in Vercel
import {createDecipheriv,createHash} from 'node:crypto';import {readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync,rmSync} from 'node:fs';import {execFileSync} from 'node:child_process';
if(!process.env.SITE_KEY)throw new Error('SITE_KEY is missing');
const f=readFileSync('site.bin'),d=createDecipheriv('aes-256-gcm',Buffer.from(process.env.SITE_KEY.trim(),'hex'),f.subarray(0,12));d.setAuthTag(f.subarray(12,28));
writeFileSync('/tmp/site.tgz',Buffer.concat([d.update(f.subarray(28)),d.final()]));mkdirSync('public',{recursive:true});execFileSync('tar',['xzf','/tmp/site.tgz','-C','public']);console.log('site unpacked');
// the moving pictures are fetched from where they were rendered, and checked; without one the game shows its still
for(const m of JSON.parse(readFileSync('media.json'))){try{const r=await fetch(m.url);if(!r.ok)throw new Error(r.status);const b=Buffer.from(await r.arrayBuffer());if(createHash('sha256').update(b).digest('hex')!==m.sha256)throw new Error('not the file expected');if(m.to==='v'){writeFileSync('/tmp/v.tar',b);execFileSync('tar',['xf','/tmp/v.tar','-C','public'])}else{mkdirSync('public/v',{recursive:true});writeFileSync('public/'+m.to,b);}console.log('media ok',m.to,b.length)}catch(e){console.log('MEDIA MISSING',m.to,e.message)}}
// the recorded lines: each clip gets the name the game asks for
if(existsSync('public/vomap.json')&&existsSync('public/voc')){mkdirSync('public/vo',{recursive:true});let n=0,no=0;for(const [k,c] of Object.entries(JSON.parse(readFileSync('public/vomap.json')))){const f=`public/voc/${c}.mp3`;if(existsSync(f)){copyFileSync(f,`public/vo/${k}.mp3`);n++}else no++}copyFileSync('public/voc/_.mp3','public/vo/_.mp3');console.log('voice lines',n,'missing',no)}
rmSync('public/voc',{recursive:true,force:true});rmSync('public/vomap.json',{force:true});
execFileSync('node',['polish.mjs','public'],{stdio:'inherit'});
