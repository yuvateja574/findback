import {spawnSync} from 'node:child_process';
import {cpSync,existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=join(root,'.vercel','output'),fn=join(out,'functions','api.func');
const build=spawnSync(process.execPath,[join(root,'node_modules','vite','bin','vite.js'),'build'],{cwd:root,stdio:'inherit',env:{...process.env,VITE_REVIEW_LOGIN:'true'}});
if(build.status!==0)process.exit(build.status||1);
rmSync(out,{recursive:true,force:true});mkdirSync(fn,{recursive:true});
cpSync(join(root,'dist'),join(out,'static'),{recursive:true});
cpSync(join(root,'server'),join(fn,'server'),{recursive:true});
const lock=JSON.parse(readFileSync(join(root,'package-lock.json'),'utf8'));
for(const [rel,pkg] of Object.entries(lock.packages)){
  if(!rel.startsWith('node_modules/')||pkg.dev)continue;
  const from=join(root,rel),to=join(fn,rel);
  if(!existsSync(from)){if(pkg.optional)continue;throw Error('Missing production dependency: '+rel);}
  mkdirSync(dirname(to),{recursive:true});cpSync(from,to,{recursive:true});
}
writeFileSync(join(fn,'package.json'),JSON.stringify({type:'module'}));
writeFileSync(join(fn,'handler.js'),"export {default} from './server/vercel-entry.js';\n");
writeFileSync(join(fn,'.vc-config.json'),JSON.stringify({runtime:'nodejs22.x',handler:'handler.js',launcherType:'Nodejs',shouldAddHelpers:false,maxDuration:30},null,2));
writeFileSync(join(out,'config.json'),JSON.stringify({version:3,routes:[
  {src:'^/api/(.*)$',dest:'/api?__findback_route=$1'},
  {src:'^/$',dest:'/index.html'},
  {handle:'filesystem'}
]},null,2));
console.log('Vercel deployment output prepared.');
