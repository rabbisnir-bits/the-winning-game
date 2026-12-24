// unpacks the site into public/ using the SITE_KEY saved in Vercel
import {createDecipheriv} from 'node:crypto';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {execFileSync} from 'node:child_process';
if(!process.env.SITE_KEY)throw new Error('SITE_KEY is missing');
const f=readFileSync('site.bin'),d=createDecipheriv('aes-256-gcm',Buffer.from(process.env.SITE_KEY.trim(),'hex'),f.subarray(0,12));d.setAuthTag(f.subarray(12,28));
writeFileSync('/tmp/site.tgz',Buffer.concat([d.update(f.subarray(28)),d.final()]));mkdirSync('public',{recursive:true});execFileSync('tar',['xzf','/tmp/site.tgz','-C','public']);console.log('site unpacked');
