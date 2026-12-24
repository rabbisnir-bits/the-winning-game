// packs the site: SITE_KEY=... node lock.mjs site.tgz
import {createCipheriv,randomBytes} from 'node:crypto';import {readFileSync,writeFileSync} from 'node:fs';
const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',Buffer.from(process.env.SITE_KEY,'hex'),iv);
const b=Buffer.concat([c.update(readFileSync(process.argv[2])),c.final()]);writeFileSync('site.bin',Buffer.concat([iv,c.getAuthTag(),b]));
