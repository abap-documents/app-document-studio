import {chromium} from "playwright";
import {serve} from "@abap-documents/tools/tools/app/serve.mjs";
import {unzipSync} from "fflate";
import fs from 'node:fs';
import assert from "node:assert/strict";
const server=await serve(0);
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:420,height:880}});
p.setDefaultTimeout(8000);
p.on('pageerror',e=>console.log(e.message,e.stack?.slice(0,320)));
try{
 await p.goto('http://127.0.0.1:'+server.address().port+'/app-document-studio/projects.html?template=quotation-ready');
 await p.waitForSelector('#lines input');
 await p.fill('#rows','Pump;2;123.45\nTime;1.50;85;19;HUR');
 assert.match(await p.innerText('#balance'),/445.54/);
 await p.click('#save');
 for(const [kind,count] of Object.entries({INVOICE:6,CREDIT:6,DELIVERY:1,RETURN:1,ORDER:5,QUOTE:5,PURCHASE:5,DUNNING:5,REMINDER:5,PROFORMA:5})){
  await p.selectOption('#kind',kind);await p.click('#generate');
  await p.waitForSelector('#bundle a');
  assert.equal(await p.locator('#files a').count(),count);
  console.log(kind,await p.innerText('#status'));
  if(kind==='INVOICE'){
   const [file]=await Promise.all([p.waitForEvent('download',d=>d.suggestedFilename().endsWith('.zip')),p.click('#bundle a')]);
   const zip=unzipSync(fs.readFileSync(await file.path()));
   assert.equal(JSON.parse(new TextDecoder().decode(zip['checks.json'])).total,445.54);
   assert.ok(zip['letter.docx']&&zip['order.json']);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  }
 }
 await p.selectOption('#kind','INVOICE');await p.selectOption('#currency','USD');
 await p.fill('#adjustment','-2.50');await p.fill('#rows','Pump;1.5;2.50;7;KGM\nTime;2;4;19;HUR');
 await p.click('#generate');await p.waitForSelector('#bundle a');
 const order=await p.evaluate(()=>JSON.parse(localStorage.getItem('adoc.orders.1'))[0]);
 for(const title of ['Old','New']){
  order.snapshots={chart_editor:{title,rows:'Pump;12;'}};
  await p.setInputFiles('#import',{name:title+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(order))});
  await p.locator('#detail').filter({hasText:title}).waitFor();
  if(title==='Old')await p.click('#save');
 }
 assert.match(await p.innerText('#diff'),/Old.*New/);
 await p.locator('#diff button').first().click();assert.match(await p.innerText('#detail'),/Old/);
 await p.fill('#filter','Old');assert.equal(await p.locator('#versions option').count(),1);
} catch(e){console.error(await p.innerText('#status'),await p.innerText('#balance'));throw e}finally{await b.close();server.close()}
