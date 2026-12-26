import {chromium} from 'playwright';
import {serve} from '@abap-documents/tools/tools/app/serve.mjs';
import assert from 'node:assert/strict';
// A saved revision the page can no longer read - here its message is not in the
// catalog any more - must not stand in the way of the order on screen.
const server=await serve(0),b=await chromium.launch(),p=await b.newPage();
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
 assert.deepEqual(errors,[]);
 console.log('An unreadable saved revision is named and leaves the order usable');
}catch(e){console.error(await p.innerText('#status'),errors);throw e}finally{await b.close();server.close()}
