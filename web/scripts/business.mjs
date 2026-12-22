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
const biz=source('abap-business-documents','ac79d40bce1af0c5b0f7dd63fc433e5e429f2629');
const tpl=source('templates','5cc300abf2dbfed80112ef65b72fd0e90bcd3149');
if(process.env.LOCAL_TEST!=='1')for(const args of [['ci'],['run','auto_transpile']])run('npm',args,{cwd:biz,stdio:'inherit'});
fs.mkdirSync('build',{recursive:true});
fs.cpSync(tpl+'/letters','build/letters',{recursive:true});
fs.copyFileSync(tpl+'/messages/catalog.json','build/catalog.json');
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

const licenses=[biz+'/LICENSE',tpl+'/LICENSE',biz+'/node_modules/@abaplint/runtime/LICENSE'];
for(const name of ['core','abap-pdf','abap-chart','abap-label','abap-docx','abap-einvoice','abap-html']){
  const base=biz+'/deps/'+name+'/';
  for(const file of fs.readdirSync(base).filter(f=>f.startsWith('LICENSE')))licenses.push(base+file);
}
for(const name of ['buffer','base64-js','ieee754','fflate']) licenses.push('node_modules/'+name+'/LICENSE');
fs.writeFileSync('build/business-notices.txt',licenses.map(f=>f+'\n'+fs.readFileSync(f,'utf8')).join('\n\n'));
