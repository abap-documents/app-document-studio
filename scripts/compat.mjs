import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";

// Keep the installed source intact. The publishing job copies only checked files.
const pins=JSON.parse(fs.readFileSync(".github/702.json","utf8"));
const config=JSON.parse(fs.readFileSync("abaplint.jsonc","utf8"));
const dir=fs.mkdtempSync(".deps/compat-");
const lint=path.resolve("node_modules/.bin/abaplint");
fs.cpSync("src",dir+"/src",{recursive:true});
for (const version of ["Cloud","v702"]) {
  const spec=structuredClone(config);
  spec.syntax.version=version;
  for (const dep of spec.dependencies) {
    const key=path.basename(dep.folder);
    const target=dir+"/"+version+"-"+key;
    dep.folder="/"+version+"-"+key;
    if (version==="Cloud" || key==="sap") {
      fs.cpSync(".deps/"+key+"/src",target+"/src",{recursive:true});
    } else {
      const pin=pins[key];
      if (!/^[0-9a-f]{40}$/.test(pin)) throw Error("Missing 702 pin for "+key);
      const cache=".deps/702-"+key+"-"+pin;
      if (!fs.existsSync(cache+"/src")) {
        fs.mkdirSync(cache,{recursive:true});
        const git=(...args)=>execFileSync("git",args,{cwd:cache,stdio:"inherit"});
        git("init","-q");
        git("fetch","--depth=1",dep.url,pin);
        git("checkout","--detach",pin);
      }
      fs.cpSync(cache+"/src",target+"/src",{recursive:true});
    }
  }
  if(version==="v702")Object.assign(spec.rules,{
    mix_returning:true,parser_702_chaining:true,downport:{tableExpressionNotFound:"ASSERT 1 = 0."}
  });
  fs.writeFileSync(dir+"/lint.jsonc",JSON.stringify(spec));
  function run(...args){execFileSync(lint,[...args,"lint.jsonc"],{cwd:dir,stdio:"inherit"})}
  if(version==="v702"){
    run("--fix");
    for(const name of fs.readdirSync(dir+"/src").filter(x=>x.endsWith(".abap"))){
      const file=dir+"/src/"+name;
      fs.writeFileSync(file,fs.readFileSync(file,"utf8").replace(/[ \t]+$/gm,""));
    }
  }
  run();
}
if(process.argv.includes("--publish"))fs.cpSync(dir+"/src","src",{recursive:true});
fs.rmSync(dir,{recursive:true});
