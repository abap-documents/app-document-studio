import {chromium} from 'playwright';
import {serve} from '@abap-documents/tools/tools/app/serve.mjs';
import {unzipSync,zipSync,strFromU8} from 'fflate';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const server=await serve(0),b=await chromium.launch(),p=await b.newPage();
p.setDefaultTimeout(9500);
async function next(type,number){
 await p.selectOption('#nextKind',type);await p.fill('#nextNumber',number);await p.click('#follow');
}
async function bundle(){
 await p.click('#generate');
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#bundle a')]);
 return unzipSync(fs.readFileSync(await file.path()));
}
try{
 await p.goto('http://127.0.0.1:'+server.address().port+'/app-document-studio/projects.html');
 await p.waitForSelector('#lines input');
 await p.fill('#rows','Motor;10;20;19;C62;1');
 await p.locator('details:has(#tiers) summary').click();
 await p.fill('#tiers','0=0,10=5');
 await p.selectOption('#kind','ORDER');await p.fill('#number','SO-8');
 await p.fill('#portion','1/2');await next('DELIVERY','D1');await next('INVOICE','I1');
 await p.setInputFiles('#originals',['one','two'].map(name=>({name:name+'.txt',mimeType:'text/plain',buffer:Buffer.from(name)})));
 const z=await bundle();
 assert.equal(JSON.parse(strFromU8(z['checks.json'])).total,107.4);
 const xml=strFromU8(z['I1.xml']);
 for(const id of ['D1','SO-8','PO-42'])assert(xml.includes('>'+id+'<'),id);
 assert(z['native/document.pdf']&&z['native/document.docx']);
 const open=()=>p.setInputFiles('#openZip',{name:'sample.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync(z))});
 await p.click('#clearFiles');await open();await p.waitForFunction(()=>document.querySelector('#originals').files.length===2);
 z['originals/1-one.txt'][0]=0;await open();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Changed file'));
 await p.fill('#nextNumber','D2');await p.click('#rest');await next('INVOICE','I2');
 const final=JSON.parse(strFromU8((await bundle())['checks.json']));
 assert.equal(final.total+final.billed,214.8);
 await next('CREDIT','C1');assert(strFromU8((await bundle())['C1.xml']).includes('>I2<'));
 await p.reload();await p.waitForSelector('#lines input');
 await p.selectOption('#kind','ORDER');await p.fill('#rows','Bolt;2;0.03;19');
 await p.fill('#portion','1/2');await next('DELIVERY','D3');await next('INVOICE','I3');
 await p.fill('#nextNumber','D4');await p.click('#rest');await next('INVOICE','I4');
 const rounded=JSON.parse(strFromU8((await bundle())['checks.json']));
 assert.equal(rounded.rounding,-0.01);assert.equal(rounded.total,0.03);
 // A reminder is paid under the reference of its invoice.
 await next('REMINDER','M1');
 assert.match(strFromU8((await bundle())['example.abap']),/doc-payment-remittance = 'I4'\./);
 const legacy=JSON.parse(strFromU8(z['order.json']));
 legacy.schema=1;delete legacy.pricing;delete legacy.trail;delete legacy.brand;delete legacy.snapshots;
 legacy.buyer='Łódź 東京';legacy.number='MIG-1';
 await p.setInputFiles('#import',{name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))});
 await p.waitForFunction(()=>document.querySelector('#number').value==='MIG-1');
 const migrated=await bundle();
 assert(migrated['native/document.pdf']);
 assert.equal(JSON.parse(strFromU8(migrated['order.json'])).schema,2);
 assert.equal(JSON.parse(strFromU8(migrated['checks.json'])).total,107.4);
 console.log('Round trip and partial invoices passed');
}catch(e){console.error(await p.innerText('#status'));throw e}finally{await b.close();server.close()}
