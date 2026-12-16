import {cp,readFile,writeFile,mkdir} from 'node:fs/promises';
const endpoint=new URL(process.env.SUPABASE_URL);
const key=process.env.SUPABASE_PUBLISHABLE_KEY;
if(endpoint.protocol!=='https:' || !key?.startsWith('sb_publishable_')) throw Error('Configure SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY na Vercel.');
await mkdir('public',{recursive:true});
await cp('dist','public',{recursive:true,filter:path=>!path.split('/').includes('server')&&!path.split('/').includes('.openai')});
await cp('migration/account.js','public/account.js');
// Login desligado por enquanto (pedido do dono). Para religar: variável TEX_LOGIN=on na Vercel (Production) e publicar de novo.
await writeFile('public/config.js','const supabaseConfig='+JSON.stringify({url:endpoint.origin,key,loginRequired:process.env.VERCEL_ENV==='production'&&process.env.TEX_LOGIN==='on'})+';');
const index=await readFile('public/index.html','utf8');
await writeFile('public/index.html',index.replace('<script src="planning.js">','<script src="config.js"></script><script src="account.js"></script><script src="planning.js">'));
const {gunzipSync}=await import('node:zlib');
await writeFile('public/world-data.js',gunzipSync(await readFile('migration/world-data.js.gz')));
const sw=await readFile('public/sw.js','utf8');
await writeFile('public/sw.js',sw.replace('__VERSION__',(process.env.VERCEL_GIT_COMMIT_SHA||String(Date.now())).slice(0,12)));
