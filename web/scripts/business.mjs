import path from 'node:path';
import fs from 'node:fs';
import {build} from 'esbuild';
import {execFileSync as run} from 'node:child_process';
function source(name,sha){
  if(process.env.LOCAL_TEST==='1')return '../../'+name;
  const dir='../.deps/studio-'+name;
  fs.mkdirSync(dir,{recursive:true});
  const git=(...args)=>run('git',args,{cwd:dir});
  git('init','-q');
  git('fetch','-q','--depth=1','https://github.com/abap-documents/'+name+'.git',sha);
  git('checkout','-q','--detach',sha);
  return dir;
}
const biz=source('abap-business-documents','7a618ace1f98b8d403f7037e68d4f251d3ec7dfc');
const tpl=source('templates','0167fd48bbab747eac9b7d5f0080c60f2927f058');
if(process.env.LOCAL_TEST!=='1')for(const args of [['ci'],['run','auto_transpile']])run('npm',args,{cwd:biz,stdio:'inherit'});
fs.mkdirSync('build',{recursive:true});
fs.copyFileSync(tpl+'/forms.mjs','build/forms.mjs');
fs.cpSync(tpl+'/letters','build/letters',{recursive:true});
fs.copyFileSync(tpl+'/messages/catalog.json','build/catalog.json');
const forms=fs.readFileSync('build/forms.mjs','utf8');
if(!forms.includes('money(x.gross)'))throw Error('Check form payment field');
fs.writeFileSync('build/forms.mjs',forms.replace('money(x.gross)','money(x.dueCents??x.gross)'));
const dir=biz+'/node/output';
const init = fs.readFileSync(dir+'/init.mjs','utf8');
const start = init.indexOf('await import("./open-abap-core/_ddic.mjs")');
if (start < 0) throw new Error('Review generated imports');
const lines = init.slice(start).split('\n').filter(line => !line.includes('testclasses'));
const native = /^(http|https|net|tls|crypto|util|url|path|fs)$/;
await build({
  logLevel:'error',stdin:{resolveDir:process.cwd(),contents:fs.readFileSync('scripts/render.mjs','utf8').replaceAll('@business/',biz+'/')},bundle:true,format:'esm',platform:'browser',minify:true,keepNames:true,
  outfile:'build/business.js',
  plugins:[{name:'browser-runtime',setup(b){
    b.onLoad({filter:/\/output\/init\.mjs$/},args=>({
      contents:lines.map(line=>line.replaceAll('%23','#')).join('\n'),resolveDir:args.path.slice(0,-9)
    }));
    b.onResolve({filter:/^zlib$/},()=>({path:process.cwd()+'/browser-zip.mjs'}));
    b.onResolve({filter:/%23/},args=>({path:path.resolve(args.resolveDir,decodeURIComponent(args.path))}));
    b.onResolve({filter:native},args=>({path:args.path,namespace:'unavailable'}));
    b.onLoad({filter:/.*/,namespace:'unavailable'},args=>({contents:'throw new Error("Unavailable: '+args.path+'");'}));
  }}]
});

const profile=source('app-branding-editor','4d25ad1621af8a668fb794f94e43a265bc9393df');
fs.copyFileSync(profile+'/web/profile.mjs','build/profile.js');
await build({stdin:{contents:'export {zipSync,strToU8,unzipSync,strFromU8} from "fflate"',resolveDir:process.cwd()},bundle:true,format:'esm',outfile:'build/archive.js'});
const licenses=[profile+'/LICENSE',biz+'/LICENSE',tpl+'/LICENSE',biz+'/node_modules/@abaplint/runtime/LICENSE'];
for(const name of ['core','abap-pdf','abap-chart','abap-label','abap-docx','abap-einvoice','abap-html']){
  const base=biz+'/deps/'+name+'/';
  for(const file of fs.readdirSync(base).filter(f=>f.startsWith('LICENSE')))licenses.push(base+file);
}
for(const name of ['buffer','base64-js','ieee754','fflate']) licenses.push('node_modules/'+name+'/LICENSE');
fs.writeFileSync('build/business-notices.txt',licenses.map(f=>f+'\n'+fs.readFileSync(f,'utf8')).join('\n\n'));

const layout=source('abap-layout','373e545718f4f8ab07c8d346079aa39d8322e535');
if(process.env.LOCAL_TEST!=='1')run('npm',['ci'],{cwd:layout,stdio:'inherit'});
await build({entryPoints:[layout+'/layout.mjs'],bundle:true,format:'esm',outfile:'build/layout.js',minify:true});
for(const dir of [layout,...fs.readdirSync(layout+'/node_modules').filter(n=>!n.startsWith('.')).map(n=>layout+'/node_modules/'+n)]){
 for(const f of fs.readdirSync(dir).filter(n=>/^license/i.test(n)))fs.appendFileSync('build/business-notices.txt','\n'+dir+'\n'+fs.readFileSync(dir+'/'+f,'utf8'));
}

fs.cpSync(layout+'/fonts','build/fonts',{recursive:true});
const vault=source('app-document-archive','761af06193ec480dfe9ca6a61c09a9fa6878525b');
fs.copyFileSync('flow/flow.mjs','build/flow-engine.js');
fs.copyFileSync(vault+'/web/vault.mjs','build/vault.js');
for(const dep of [vault])fs.appendFileSync('build/business-notices.txt',fs.readFileSync(dep+'/LICENSE'));
