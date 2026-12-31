// The December pilot shipped a separate Reva overlay via Vercel CLI. Restore
// that exact revision after unpacking so rebuilding from Git keeps all games,
// the guide, the walkthrough and the voice tracks. Keep raw assets out of Git.
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
const out=process.argv[2]||'public';
const snapshot='https://the-winning-game-kswyyqnm9-snir-bittons-projects.vercel.app/';
const manifest=JSON.parse(readFileSync('storm/reva-files.json','utf8'));
const version=readFileSync(out+'/ver.txt','utf8').trim();
const valid=(bytes,name)=>createHash('sha256').update(bytes).digest('hex')===manifest[name];
async function get(name){
  if(existsSync('reva/'+name)){
    const bytes=readFileSync('reva/'+name);
    if(valid(bytes,name))return bytes;
  }
  for(let i=0;i<3;i++){
    try{
      const response=await fetch(snapshot+name,{signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error(String(response.status));
      const bytes=Buffer.from(await response.arrayBuffer());
      if(valid(bytes,name))return bytes;
      throw Error('snapshot content changed');
    }catch(error){if(i===2)throw Error('Cannot verify '+name+' in pilot snapshot: '+error.message)}
  }
}
const remaining=Object.keys(manifest);
async function pull(){
 while(remaining.length){
  const name=remaining.shift();
  let bytes=await get(name);
  if(name==='index.html')bytes=bytes.toString().replaceAll('?v=1798469184442','?v='+version);
  writeFileSync(out+'/'+name,bytes);
 }
}
await Promise.all(Array.from({length:5},pull));
console.log('Verified pilot overlay',Object.keys(manifest).length,'files');
