import {chromium} from 'playwright';
import {serve} from '@abap-documents/tools/tools/app/serve.mjs';
import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';
// A saved revision the page can no longer read - here its message is not in the
// catalog any more - must not stand in the way of the order on screen.
const server=await serve(0),b=await chromium.launch(),p=await (await b.newContext()).newPage();
p.setDefaultTimeout(9500);
const errors=[];p.on('pageerror',e=>errors.push(e.message));
p.on('dialog',d=>d.accept());
const ready=async()=>{await p.waitForSelector('#lines input');await p.waitForSelector('#generate:not([disabled])')};
try{
 await p.goto('http://127.0.0.1:'+server.address().port+'/app-document-studio/projects.html');
 await ready();
 await p.click('#save');
 await p.getByText('Saved locally').waitFor();
 await p.evaluate(()=>{
  const all=JSON.parse(localStorage.getItem('adoc.orders.1'));
  all[0].message='withdrawn-template';
  localStorage.setItem('adoc.orders.1',JSON.stringify(all));
 });
 await p.reload();await ready();
 assert.equal(await p.locator('#versions option').count(),1);
 assert.match(await p.innerText('#diff'),/cannot be read: Invalid order/);
 assert.equal(await p.innerText('#status'),'');
 await p.fill('#buyer','South GmbH');
 await p.click('#generate');
 await p.waitForSelector('#bundle a');
 assert.match(await p.innerText('#status'),/Totals checked/);
 await p.click('#load');
 await p.getByText('Invalid order').first().waitFor();
 assert.equal(await p.inputValue('#buyer'),'South GmbH');
 await p.click('#remove');
 await p.waitForFunction(()=>!document.querySelector('#versions option'));
 await p.click('#load');
 await p.getByText('Select a saved revision',{exact:true}).waitFor();
 // A duplicate brings the attached files of the revision with it.
 await p.setInputFiles('#originals',{name:'terms.txt',mimeType:'text/plain',buffer:Buffer.from('Terms')});
 await p.click('#save');
 await p.getByText('Saved locally').waitFor();
 await p.click('#clearFiles');
 await p.click('#copy');
 await p.waitForFunction(()=>document.querySelector('#name').value.endsWith(' copy'));
 assert.deepEqual(await p.evaluate(()=>Array.from(document.getElementById('originals').files,f=>f.name)),['terms.txt']);
 // A design file that holds no profile is named as that.
 await p.setInputFiles('#brandFile',{name:'brand.json',mimeType:'application/json',buffer:Buffer.from('null')});
 await p.getByText('Invalid brand profile',{exact:true}).waitFor({timeout:5000});
 // A dialog closed without a choice changes nothing, also not the status line.
 await p.click('#save');
 await p.getByText('Saved locally').waitFor();
 for(const id of ['#brandFile','#import','#csv','#openZip'])await p.locator(id).evaluate(input=>{input.value='';input.dispatchEvent(new Event('change',{bubbles:true}))});
 await p.waitForTimeout(200);
 assert.match(await p.innerText('#status'),/Saved locally/);
 // A search narrows the cards and leaves the message of the order alone.
 const message=await p.inputValue('#message');
 await p.fill('#search','reminder');await p.fill('#search','');
 assert.equal(await p.inputValue('#message'),message);
 // A step back keeps the attached files.
 await p.fill('#buyer','East GmbH');await p.fill('#buyer','West GmbH');await p.click('#undo');
 assert.equal(await p.inputValue('#buyer'),'East GmbH');
 assert.deepEqual(await p.evaluate(()=>Array.from(document.getElementById('originals').files,f=>f.name)),['terms.txt']);
 // A CSV file in the code page of Windows keeps its umlauts, and the same file can be chosen again.
 const csv={name:'items.csv',mimeType:'text/csv',buffer:Buffer.from('D\xfcbel;4;1.50\n','latin1')};
 for(let i=0;i<2;i++){
  await p.fill('#rows','Pump;2;125.00');await p.setInputFiles('#csv',csv);
  await p.waitForFunction(()=>document.querySelector('#rows').value==='D\u00fcbel;4;1.50');
  assert.equal(await p.inputValue('#csv'),'');
 }
 // Excel in a country with a decimal comma: quoted cells, thousands points, empty last columns.
 const excel=text=>p.setInputFiles('#csv',{name:'excel.csv',mimeType:'text/csv',buffer:Buffer.from(text,'latin1')});
 await excel('item;quantity;price;VAT;unit\r\n"Pump 3/4"" steel";2,5;1.234,56;7,7;HUR\r\nBolt, long;1000;0,05;;\r\n');
 await p.waitForFunction(()=>document.querySelector('#rows').value==='Pump 3/4" steel;2.5;1234.56;7.7;HUR\nBolt, long;1000;0.05');
 await p.click('#generate');await p.waitForSelector('#bundle a');
 await excel('"Pump; steel";2;5\n');
 await p.waitForFunction(()=>document.querySelector('#status').textContent==='Line 1 of the CSV file: remove the semicolon from the item name');
 assert.ok((await p.inputValue('#rows')).startsWith('Pump 3/4'));
 await p.fill('#rows','D\u00fcbel;4;1.50');
 // The extracted copies arrive without the folder they have in the ZIP.
 await p.click('#generate');await p.waitForSelector('#bundle a');
 const zip=unzipSync(new Uint8Array(await p.evaluate(async()=>Array.from(new Uint8Array(await (await fetch(document.querySelector('#bundle a').href)).arrayBuffer())))));
 const copy=(name,data)=>({name,mimeType:'application/octet-stream',buffer:Buffer.from(data)});
 await p.setInputFiles('#checkCopies',[copy('document.docx',zip['native/document.docx']),copy('1-terms.txt',zip['originals/1-terms.txt']),copy('manifest.json',zip['manifest.json']),copy('order.json','{}')]);
 await p.waitForFunction(()=>document.querySelector('#report').textContent);
 assert.equal(await p.textContent('#report'),'document.docx · OK\n1-terms.txt · OK\nmanifest.json · OK\norder.json · Changed or unknown');
 // Another tab adds a revision: Delete removes the one selected here, not the one now in its place.
 const save=async(page,name)=>{await page.fill('#name',name);await page.click('#save');await page.getByText('Saved locally').waitFor()};
 const names=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('adoc.orders.1')).map(x=>x.name));
 await p.click('#clearFiles');await save(p,'First');await save(p,'Second');
 const before=await names(),q=await p.context().newPage();
 await q.goto(p.url());await q.waitForSelector('#generate:not([disabled])');await save(q,'Third');await q.close();
 await p.waitForFunction(n=>document.querySelectorAll('#versions option').length===n,before.length+1);
 assert.match(await p.locator('#versions option:checked').innerText(),/^Second/);
 await p.click('#remove');
 await p.waitForFunction(n=>document.querySelectorAll('#versions option').length===n,before.length);
 assert.deepEqual(await names(),['Third',...before.slice(1)]);
 // Damaged or blocked storage: the page works, saving names the reason.
 await p.evaluate(()=>{localStorage.setItem('adoc.companies','{');localStorage.setItem('adoc.orders.1','{');sessionStorage.clear()});
 await p.reload();await ready();
 await p.click('#save');await p.getByText('cannot be read').first().waitFor();
 assert.equal(await p.evaluate(()=>localStorage.getItem('adoc.orders.1')),'{');
 await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}}));
 await p.reload();await ready();
 await p.click('#generate');await p.waitForSelector('#bundle a');
 // A link names the document: the payment demand has the same message as the reminder.
 const page=p.url().split('?')[0];
 for(const [query,kind,cover] of [['?template=payment-reminder&kind=DUNNING','DUNNING','payment-reminder'],['?kind=DUNNING','DUNNING','payment-reminder'],
  ['?template=payment-reminder','REMINDER','payment-reminder'],['?template=payment-reminder&kind=%3Cb%3E','REMINDER','payment-reminder'],['?kind=dunning','INVOICE','invoice-cover']]){
  await p.goto(page+query);await ready();
  assert.deepEqual([await p.inputValue('#kind'),await p.inputValue('#message'),await p.innerText('#warning')],[kind,cover,''],query);
 }
 assert.deepEqual(errors,[]);
 console.log('An unreadable saved revision is named and leaves the order usable');
}catch(e){console.error(await p.innerText('#status'),errors);throw e}finally{await b.close();server.close()}
