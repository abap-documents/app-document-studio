import {chromium} from 'playwright';
import {serve} from '@abap-documents/tools/tools/app/serve.mjs';
import {unzipSync,strFromU8} from 'fflate';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Files this page writes come back, and a full storage is named and leaves nothing behind.
const server=await serve(0),b=await chromium.launch(),p=await b.newPage(),url='http://127.0.0.1:'+server.address().port+'/app-document-studio/';
p.setDefaultTimeout(9500);
const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
const open=async()=>{await p.goto(url+'projects.html');await p.waitForSelector('#generate:not([disabled])')};
const full=()=>p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException("Failed to execute 'setItem' on 'Storage'",'QuotaExceededError')}});
const download=async selector=>{const [file]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);return fs.readFileSync(await file.path())};
const stored=()=>p.evaluate(()=>new Promise((ok,fail)=>{const r=indexedDB.open('adoc.local.files',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onerror=()=>fail(r.error);r.onsuccess=()=>{const q=r.result.transaction('files').objectStore('files').getAllKeys();q.onsuccess=()=>{r.result.close();ok(q.result.length)}}}));
try{
 await open();
 // The generators are loaded when they are needed first: without a connection the page says so, and the next try works.
 await p.context().setOffline(true);await p.click('#generate');
 await p.waitForFunction(()=>/^The generator could not be loaded[.]/.test(document.querySelector('#status').textContent));
 await p.context().setOffline(false);await p.click('#generate');await p.waitForSelector('#bundle a');
 // A label with many elements: 130 KB of data, more than 250 KB once the file is indented.
 await p.fill('#buyer','South GmbH');
 const project=JSON.parse((await download('#export')).toString());
 project.snapshots={label_editor:{elements:Array.from({length:2600},(_,i)=>({x:i,y:i,text:'Label '+i,size:3}))}};
 await p.setInputFiles('#import',{name:'order.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
 await p.waitForFunction(()=>document.querySelector('#snapshots').value==='label_editor');
 const file=await download('#export');assert.ok(file.length>250000);
 await p.click('#generate');await p.waitForSelector('#bundle a');
 const zip=await download('#bundle a');
 for(const [id,name,buffer] of [['#import','order.json',file],['#openZip','project.zip',zip]]){
  await open();
  await p.fill('#buyer','North GmbH');
  await p.setInputFiles(id,{name,mimeType:'application/octet-stream',buffer});
  await p.waitForFunction(()=>document.querySelector('#buyer').value==='South GmbH');
  assert.equal(await p.inputValue('#snapshots'),'label_editor',id);
 }
 // The files of a revision that could not be saved are not kept.
 await p.setInputFiles('#originals',{name:'terms.txt',mimeType:'text/plain',buffer:Buffer.from('Terms')});
 await full();
 for(const id of ['#save','#storeBrand']){
  if(id==='#storeBrand')await p.locator('details:has(#storeBrand) > summary').click().catch(()=>{});
  await p.locator(id).evaluate(button=>button.click());
  await p.getByText('The storage of this browser is full. Export JSON',{exact:false}).waitFor();
 }
 assert.equal(await stored(),0);
 // The rounding of the final invoice is no tax: 3 x 0.07 in three parts is one cent short.
 await open();
 await p.fill('#rows','Pump;3;0.07;19');await p.selectOption('#kind','ORDER');
 const next=async(id,number,portion)=>{await p.fill('#nextNumber',number);if(portion)await p.fill('#portion',portion);await p.click(id);await p.waitForFunction(n=>document.querySelector('#number').value===n,number)};
 const total=async()=>(await p.innerText('#balance'));
 await p.selectOption('#nextKind','DELIVERY');await next('#follow','D-1','1/3');await next('#follow','I-1');
 assert.equal(await total(),'Net 0.07 · VAT 0.01 · Total 0.08 EUR');
 await next('#rest','D-2');await p.fill('#rows','Pump;1;0.07;19;C62');await next('#follow','I-2');
 await next('#rest','D-3');await next('#follow','I-3');
 assert.equal(await total(),'Net 0.07 · VAT 0.01 · Rounding 0.01 · Total 0.09 EUR');
 // The document flow: an imported ledger may number its lines, and the same file can be chosen again.
 const events=[{kind:'ORDER',id:'SO',lines:[{key:1,name:'Motor',qty:1000,value:100}]},{kind:'DELIVERY',id:'D1',lines:[{source:'SO',key:1,position:1,name:'Motor',qty:1000}]}];
 await p.goto(url+'flow.html');await p.locator('#orders option').first().waitFor({state:'attached'});
 const ledger=(name,data)=>p.setInputFiles('#import',{name:'ledger.json',mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify({name,currency:'EUR',events:data}))});
 await ledger('Numbered',events);await p.getByText('Numbered · Outstanding 0.00 EUR',{exact:false}).waitFor();
 await ledger('Numbered',events);await p.getByText('Order stream already exists',{exact:true}).waitFor();
 await ledger('','{');await p.getByText('Invalid stream',{exact:true}).waitFor();
 await full();await p.click('#sample');await p.getByText('The storage of this browser is full. Export the ledger',{exact:false}).waitFor();
 await p.goto(url+'flow.html');await p.evaluate(()=>localStorage.setItem('adoc.flows.1','{'));await p.reload();
 await p.getByText('The saved streams in this browser cannot be read.',{exact:true}).waitFor();
 // The text library reads a file in the code page of Windows, twice in a row.
 await p.goto(url);
 for(let i=0;i<2;i++){
  await p.fill('#en','');await p.setInputFiles('#file',{name:'greeting.txt',mimeType:'text/plain',buffer:Buffer.from('Gr\xfc\xdfe &NAME&','latin1')});
  await p.waitForFunction(()=>document.querySelector('#en').value==='Gr\u00fc\u00dfe &NAME&');
 }
 assert.deepEqual(errors,[]);
 console.log('Large snapshots, a full storage, rounding and imported files OK');
}catch(e){console.error(await p.innerText('#status').catch(()=>''),errors);throw e}finally{await b.close();server.close()}
