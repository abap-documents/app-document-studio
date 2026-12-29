import {replay} from './flow-engine.js';
const $=id=>document.getElementById(id);
const run=fn=>async()=>{try{$('status').textContent='';await fn()}catch(e){$('status').textContent=e.name==='QuotaExceededError'?'The storage of this browser is full. Export the ledger and delete data of this site before you record more.':e.message}};
const key='adoc.flows.1';
function all(){
 let data;try{data=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
 if(!Array.isArray(data)||data.some(v=>typeof v?.name!=='string'||!Array.isArray(v.events)))throw Error('The saved streams in this browser cannot be read.');
 return data;
}
let current,ledger;
const money=n=>(n/100).toFixed(2)+' '+current.currency;
function add(parent,tag,text){
 const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
}
function sources(){
 const el=$('sources'),kind=$('kind').value;el.replaceChildren();
 const parent=kind==='DELIVERY'?'ORDER':['RETURN','INVOICE','FINAL'].includes(kind)?'DELIVERY':'';
 if(parent){
  add(el,'p','Enter quantities for one or more source lines. Leave unused lines blank.');
  for(const d of ledger.rows.filter(d=>d.kind===parent))for(const [k,l] of d.lines){
   const remaining=l.qty-(kind==='RETURN'?l.returned:l.used);
   if(remaining<=0)continue;
   const label=add(el,'label',d.id+' / '+(l.name||k)+' · '+remaining/1000+' available ');
   const input=add(label,'input','');input.type='number';input.min='0.001';input.max=remaining/1000;input.step='0.001';
   input.dataset.source=d.id;input.dataset.position=k;input.dataset.name=l.name||k;
  }
 }else{
  if(kind!=='ADVANCE'){
   const select=add(add(el,'label','Source invoice '),'select','');select.id='source';
   for(const item of ledger.rows.filter(d=>['INVOICE','FINAL','DEBIT'].includes(d.kind)))select.add(new Option(item.id+' · '+money(item.due),item.id));
  }
  if(!['REMINDER','STATEMENT'].includes(kind)){
   const input=add(add(el,'label','Amount in '+current.currency+' '),'input','');input.id='amount';input.type='number';input.min='0.01';input.step='.01';
  }
 }
}
function draw(){
 ledger=replay(current.events);
 $('overview').textContent=current.name+' · Outstanding '+money(ledger.due)+' · Unapplied advances '+money(ledger.advances);
 $('path').textContent=ledger.edges.map(([a,b])=>a+' → '+b).filter((v,i,a)=>a.indexOf(v)===i).join('   /   ');
 $('events').replaceChildren();
 for(const d of ledger.rows){
  const card=add($('events'),'article','');
  add(card,'strong',d.kind+' · '+d.id);
  if(d.source)add(card,'p','From '+d.source);
  for(const [k,l] of d.lines){
   const left=d.kind==='DELIVERY'?' · Unbilled '+(l.qty-l.used)/1000+' · Returned '+l.returned/1000:d.kind==='ORDER'?' · Undelivered '+(l.qty-l.used)/1000:'';
   add(card,'p',(l.name||k)+' × '+l.qty/1000+' · '+money(l.value)+left);
  }
  if(d.amount)add(card,'p',money(d.amount));
  if(['INVOICE','DEBIT','FINAL'].includes(d.kind))add(card,'p','Due '+money(d.due)+' · Paid '+money(d.paid)+' · Credited '+money(d.credited));
 }
 sources();
}
function choose(index=0){
 const streams=all();$('orders').replaceChildren(...streams.map((v,i)=>new Option(v.name,i)));
 $('orders').value=String(index);current=streams[index];draw();
}
function create(stream){
 if(!stream?.name||!['EUR','GBP','CHF','USD'].includes(stream.currency)||stream.events?.[0]?.kind!=='ORDER'||stream.events.length>500)throw Error('Invalid stream');
 replay(stream.events);
 const streams=all();if(streams.some(v=>v.name===stream.name))throw Error('Order stream already exists');
 localStorage.setItem(key,JSON.stringify([stream,...streams]));choose();
}
function sample(){
 create({name:'Sample '+Date.now(),currency:'EUR',events:[
  {kind:'ORDER',id:'SO',lines:[{key:'1',name:'Motor',qty:10000,value:21480}]},
  ...['D1','D2'].map(id=>({kind:'DELIVERY',id,lines:[{source:'SO',position:'1',name:'Motor',key:'1',qty:5000}]}))
 ]});
}
$('sample').onclick=run(sample);
$('orders').onchange=run(()=>choose(+$('orders').value));$('kind').onchange=sources;
$('record').onclick=run(async()=>{
 const e={id:$('number').value.trim(),kind:$('kind').value,created:new Date().toISOString()};
 if($('source'))e.source=$('source').value;
 if($('amount')){
  if(!/^\d+(\.\d{1,2})?$/.test($('amount').value))throw Error('Enter a positive amount with up to two decimals');
  e.amount=Math.round(100*Number($('amount').value));
 }
 if(['DELIVERY','INVOICE','FINAL','RETURN'].includes(e.kind))e.lines=[...document.querySelectorAll('[data-source]')].filter(n=>n.value).map((n,i)=>{
  if(!n.checkValidity())throw Error('Check quantity');
  return {...n.dataset,key:String(i+1),qty:Math.round(n.value*1000)};
 });
 await navigator.locks.request(key,()=>{
  const streams=all(),index=streams.findIndex(v=>v.name===current.name),stream=streams[index];
  if(JSON.stringify(stream)!==JSON.stringify(current))throw Error('Stream changed. Reload first.');
  stream.events.push(e);replay(stream.events);
  localStorage.setItem(key,JSON.stringify(streams));choose(index);
 });
 $('number').value='';$('status').textContent='Recorded '+e.id;
});
$('print').onclick=()=>window.print();
$('export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)]));a.download='ledger.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('import').onchange=run(async()=>{const f=$('import').files[0];if(!f)return;
 // without this, choosing the same file again fires no event
 $('import').value='';
 if(f.size>1000000)throw Error('Maximum 1 MB');
 let stream;try{stream=JSON.parse(await f.text())}catch{throw Error('Invalid stream')}
 create(stream);});
run(()=>{
 const raw=sessionStorage.getItem('adoc.flow.input');sessionStorage.removeItem('adoc.flow.input');
 if(raw){
  const data=JSON.parse(raw),index=all().findIndex(s=>s.name===data.name);
  if(index>=0){choose(index);$('status').textContent='Opened saved stream. Existing events were preserved.'}else create(data);
 }else if(all().length)choose();else sample();
})();
