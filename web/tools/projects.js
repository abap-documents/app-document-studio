import {preset,validate,themes,code} from './profile.js';
import {form} from './forms.mjs';
import {zipSync,strToU8,unzipSync,strFromU8} from './archive.js';
(async()=>{
const el=id=>document.getElementById(id);
const status=t=>el("status").textContent=t;
// the browser names a full storage in its own words
const reason=e=>e?.name==="QuotaExceededError"?"The storage of this browser is full. Export JSON or generate the project ZIP to keep this order, then delete saved revisions.":
 e instanceof TypeError&&/dynamically imported module|module script/i.test(e.message)?"The generator could not be loaded. Check the connection and try again.":e?.message||"The browser refused to store the files.";
const action=fn=>async event=>{try{await fn(event)}catch(e){status(reason(e))}};
const ids=["name","seller","buyer","number","rows","message","kind","currency","issued","due","address","terms","reference","adjustment","apply","detailNote","tiers","paid","credits"],key="adoc.orders.1";
const catalog=await (await fetch("catalog.json")).json();
let trail=[],leaving=false,snapshots={},brand=preset("Modern");
const initial=Object.fromEntries(ids.map(k=>[k,el(k).value]));
for(const name of Object.keys(themes))el("design").add(new Option(name,name));
const get=()=>({pricing:el("pricing").value,...Object.fromEntries(ids.map(k=>[k,el(k).value.trim()])),snapshots,brand,trail,schema:2});
// The limits of an order count its data. The indented file this page writes can have twice that size and more.
const projectLimit=1000000;
const names={html_editor:"HTML",text_editor:"Text",docx_editor:"Word",chart_editor:"Chart",label_editor:"Label",einv_viewer:"Invoice"};
const viewSnapshot=()=>{el("detail").textContent=JSON.stringify(snapshots[el("snapshots").value],null,2)||""};
function display(){
 el("snapshots").replaceChildren(...Object.keys(snapshots).map(k=>new Option(names[k],k)));
 el("discard").disabled=el("restore").disabled=!el("snapshots").value;
 viewSnapshot();
}
el("snapshots").onchange=viewSnapshot;
el("discard").onclick=()=>{el("apply").value="none";refresh();delete snapshots[el("snapshots").value];display();diff()};
el("restore").onclick=()=>el("editors").querySelector('[data-app="'+el("snapshots").value+'"]')?.dispatchEvent(new CustomEvent("restore"));
// a reminder asks for the money of its invoice, under the reference of that invoice
const payRef=x=>['REMINDER','DUNNING'].includes(x.kind)&&x.previousInvoice||x.number;
function example(x){
 const str=v=>"'"+String(v).replace(/[\r\n]/g," ").replaceAll("'","''")+"'";
 const lines=[code(x.brand),"DATA(base) = zabapdoc_cl_adoc_einv_demo=>invoice( ).","DATA(doc) = zabapdoc_cl_adoc_business=>from_invoice( base ).","CLEAR: doc-items, doc-adjustments."];
 for(const [field,value] of Object.entries({number:x.number,kind:x.kind,currency:x.currency,issued:x.issued.replaceAll("-",""),due:x.due.replaceAll("-",""),reference:x.reference,buyer_order:x.buyerOrder,sales_order:x.salesOrder,shipment:x.shipment,rounding:(x.rounding/100).toFixed(2),"seller-name":x.seller,"buyer-name":x.buyer,"buyer-address-line1":x.address,"shipping-date":x.issued.replaceAll("-",""),"payment-terms":x.terms,"payment-remittance":payRef(x)})){
  lines.push("doc-"+field+" = "+str(value)+".");
 }
 x.items.forEach(([name,q,p,t,u],i)=>lines.push("APPEND VALUE #( id = '"+(i+1)+"' seller_item_id = 'P"+(i+1)+"' name = "+str(name)+"\n  quantity = "+str(q)+" unit = "+str(u)+" net_price = "+str(p)+" vat_category = '"+(t?"S":"Z")+"' vat_rate = "+str(t)+" ) TO doc-items."));
 if(Number(x.adjustment)){
  const rate=x.items[0][3],pos=Number(x.adjustment)>0;
  lines.push("APPEND VALUE #( charge = "+(pos?"abap_true":"abap_false")+" amount = "+str(Math.abs(Number(x.adjustment)))+"\n  vat_category = '"+(rate?"S":"Z")+"' vat_rate = "+str(rate)+" reason = '"+(pos?"Freight":"Discount")+"' reason_code = '"+(pos?"FC":"95")+"' ) TO doc-adjustments.");
 }
 if(x.previousInvoice)lines.push("APPEND VALUE #( number = "+str(x.previousInvoice)+" ) TO doc-preceding.");
 if(x.received)lines.push("base-totals-paid = "+str((x.received/100).toFixed(2))+".");
 lines.push("DATA(files) = zabapdoc_cl_adoc_business=>compose( doc = doc base = base brand = brand ).");
 return lines.join("\n");
}

function read(){
 const x=get();
 if(new Blob([JSON.stringify(x)]).size>240000)throw Error("Project too large. Remove a snapshot or logo.");
 if(!ids.every(k=>x[k])||!/^[-A-Za-z0-9._]{1,32}$/.test(x.number))throw Error("Complete all fields and use a simple order ID.");
 if(x.due<x.issued||!/^[-+]?\d{1,7}(\.\d{1,2})?$/.test(x.adjustment))throw Error("Check dates and adjustment");
 const tiers=x.tiers.split(',').map(s=>{
  if(!/^\s*\d{1,5}(\.\d{1,3})?=\d{1,3}(\.\d{1,2})?\s*$/.test(s))throw Error('Check volume tiers');
  return s.split('=').map(Number);
 }).sort((a,b)=>a[0]-b[0]);
 if(tiers.some(([q,v],i)=>v>100||(i&&tiers[i-1][0]===q)))throw Error('Check volume tiers');
 const groups=new Map();
 x.items=x.rows.split(/\r?\n/).map((line,i)=>{
   let [label,q,p,vat="19",unit="C62",discount="0",extra]=line.split(";").map(t=>t.trim());
   if(!/^\d{1,6}(\.\d{1,2})?$/.test(discount)||+discount>+p||extra!=null||!label||label.length>60||!/^\d{1,4}(\.\d{1,3})?$/.test(q)||!Number(q)||!/^\d{1,6}(\.\d{1,2})?$/.test(p)||!/^\d{1,2}(\.\d{1,2})?$/.test(vat)||!["C62","HUR","KGM","MTR","LTR"].includes(unit))throw Error("Check item"+" "+(i+1));
   const rebate=tiers.filter(([min])=>+q>=min).at(-1)?.[1]||0;
   p=(Math.floor(((Math.round(+p*100)-Math.round(+discount*100))*(10000-Math.round(rebate*100))+5000)/10000)/100).toFixed(2);
   const cents=Math.floor((Math.round(Number(q)*1000)*Math.round(Number(p)*100)+500)/1000);
   groups.set(+vat,(groups.get(+vat)||0)+cents);
   return [label,+q,+p,+vat,unit];
 });
 if(x.items.length>30)throw Error("Maximum 30 rows.");
 const rate=x.items[0][3];
 groups.set(rate,groups.get(rate)+Math.round(Number(x.adjustment)*100));
 if(groups.get(rate)<0)throw Error("Discount exceeds first tax group");
 x.net=0;x.gross=0;
 for(const [v,c] of groups){
   x.net+=c;
   x.gross+=c+Number((BigInt(c)*BigInt(Math.round(v*100))+5000n)/10000n);
 }
 if(![x.paid,x.credits].every(v=>/^\d{1,12}(\.\d{1,2})?$/.test(v)))throw Error('Check receipts');
 x.received=Math.round(100*x.paid)+Math.round(100*x.credits);
 if(x.received&&!['INVOICE','REMINDER','DUNNING'].includes(x.kind))throw Error('Payments require an invoice or reminder');
 const last=k=>trail.findLast(t=>t.kind===k);
 x.buyerOrder=last('PURCHASE')?.number??(trail.length?trail[0].buyerOrder||'':x.reference);
 x.salesOrder=last('ORDER')?.number||'';
 x.shipment=last('DELIVERY')?.number||'';
 x.previousInvoice=['REMINDER','DUNNING','CREDIT'].includes(x.kind)?last('INVOICE')?.number||'':'';
 const order=last('ORDER')||last('PURCHASE');
 x.billed=trail.reduce((s,t)=>s+(t.kind==='INVOICE'?t.total||0:0),0);
 x.rounding=0;
 if(x.kind==='INVOICE'&&trail.at(-1)?.kind==='DELIVERY'&&order?.locked){
  const shipment=trail.at(-1);
  if(x.rows!==shipment.rows||Number(x.adjustment)||x.currency!==order.currency||x.tiers!=='0=0')throw Error('Use the agreed delivery rows and currency');
  if(!shipment.available&&x.billed&&!trail.some((t,i)=>t.kind==='DELIVERY'&&trail[i+1]?.kind==='DELIVERY')){
   const delta=order.total-x.billed-x.gross;
   if(!Number.isSafeInteger(delta)||Math.abs(delta)>trail.length*x.items.length)throw Error('Review cumulative billing');
   x.rounding=delta;x.gross+=delta;
  }
 }
 x.dueCents=x.gross-x.received;
 remainder();
 x.detail=x.detailNote==='—'?(x.kind==='DUNNING'?'1':x.kind==='REMINDER'?x.reference:x.terms):x.detailNote;
 return x;
}

// A search narrows the choice and never changes it: the selected message stays in the list.
function gallery(id=el("message").value){
 const found=catalog.filter(t=>(!el("group").value||t.group===el("group").value)&&[t.name,t.source,t.group].join(" ").toLowerCase().includes(el("search").value.toLowerCase()));
 el("message").replaceChildren(...catalog.filter(t=>t.id===id||found.includes(t)).map(t=>new Option(t.name,t.id)));
 if(catalog.some(t=>t.id===id))el("message").value=id;
 el("cards").replaceChildren(...found.map(t=>{
   const button=document.createElement("button"),title=document.createElement("strong"),body=document.createElement("small");
   title.textContent=t.name;body.textContent=t.preview.split("\n").slice(1).join("\n");
   button.dataset.id=t.id;button.append(title,body);
   button.onclick=()=>{el("message").value=t.id;refresh()};
   return button;
 }));
}
for(const g of new Set(catalog.map(t=>t.group)))el("group").add(new Option(g,g));
gallery(new URLSearchParams(location.search).get("template"));
function message(x){
 const t=catalog.find(t=>t.id===x.message);
 const total=Math.max(0,x.dueCents);
 const v={...t.values,DATE:x.due,NAME:x.buyer,REF:x.number,ITEM:x.items[0][0],QTY:String(x.items[0][1]),AMOUNT:(total/100).toFixed(2)+" "+x.currency};
 const source=t.source.replace("Example AG",()=>x.seller);
 if(x.kind==='PROFORMA'&&x.message==='order-received'){
  const preview=['# Pro forma invoice',x.buyer,x.number,'For information only',v.AMOUNT,x.seller].join('\n');
  return {source:preview,preview,fields:v,values:''};
 }
 return {source,fields:v,values:Object.entries(v).map(([k,val])=>k+"="+val).join("\n"),preview:source.replace(/&(\w+)&/g,(s,k)=>v[k]??s)};
}
let urls=[],generation=0;
function link(name,data){
 const a=document.createElement("a");
 a.download=name;a.textContent=name;a.href=URL.createObjectURL(new Blob([data]));urls.push(a.href);return a;
}
const frame=document.querySelector("iframe");
let expectedFiles;
// a spreadsheet saves CSV in the code page of Windows unless it is told to use UTF-8
// A spreadsheet separates by semicolons where the comma is the decimal sign, quotes cells and fills up empty columns.
const csvRows=csv=>csv.trim().split(/\r?\n/).map((line,i)=>{
 const cells=Array.from((';'+line).matchAll(/;\s*(?:"((?:[^"]|"")*)"\s*(?=;|$)|([^;]*))/g),([,quoted,plain])=>(quoted?.replaceAll('""','"')??plain).trim());
 if(cells.some(c=>c.includes(';')))throw Error('Line '+(i+1)+' of the CSV file: remove the semicolon from the item name');
 while(cells.length>3&&!cells.at(-1))cells.pop();
 return cells.map((c,n)=>n&&/^(\d+|\d{1,3}(\.\d{3})+),\d+$/.test(c)?c.replaceAll('.','').replace(',','.'):c).join(';');
}).join('\n').replace(/^item;quantity;price[^\n]*\n/i,'');
const text=async file=>{
 const data=await file.arrayBuffer(),[a,b]=new Uint8Array(data);
 const mark=a===0xff&&b===0xfe?"utf-16le":a===0xfe&&b===0xff?"utf-16be":"";
 if(mark)return new TextDecoder(mark).decode(data);
 try{return new TextDecoder("utf-8",{fatal:true}).decode(data)}catch{return new TextDecoder("windows-1252").decode(data)}
};
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
el('checkCopies').onchange=action(async()=>{
 const baseline=expectedFiles;
 if(!baseline)throw Error('Generate a project first');
 const files=Array.from(el('checkCopies').files);
 if(files.length>64||files.reduce((sum,f)=>sum+f.size,0)>64000000)throw Error('Maximum 64 files / 64 MB');
 const rows=[];
 for(const file of files){
  // a chosen file has no folder: native/document.pdf arrives as document.pdf
  const sum=await digest(await file.arrayBuffer());
  const valid=Object.keys(baseline).some(name=>name.split('/').at(-1)===file.name&&baseline[name]===sum);
  rows.push(file.name+' · '+(valid?'OK':'Changed or unknown'));
 }
 if(expectedFiles!==baseline)return;
 el('report').textContent=rows.join('\n');
 el('reportFiles').replaceChildren(link('comparison.json',JSON.stringify(rows,null,2)));
});
el('printCheck').onclick=()=>window.print();

function remainder(){
 if(el('kind').value==='INVOICE'&&trail.at(-1)?.kind==='DELIVERY')return trail.at(-1).available||'';
 if(el('kind').value!=='DELIVERY')return '';
 const prev=trail.at(-1);
 if(!prev||!['ORDER','PURCHASE','DELIVERY','INVOICE'].includes(prev.kind))return '';
 const source=(prev.available||prev.rows).split('\n'),sent=el('rows').value.split('\n');
 if(source.length!==sent.length)throw Error('Delivery rows must match the order');
 return source.map((row,i)=>{
  const a=row.split(';'),b=sent[i].split(';');
  const left=Math.round(a[1]*1000)-Math.round(b[1]*1000);
  if((prev.locked&&a.slice(2).join(';')!==b.slice(2).join(';'))||a[0]!==b[0]||(a[4]||'C62')!==(b[4]||'C62')||!Number.isFinite(left)||left<0)throw Error('Check item, unit and delivery quantity');
  a[1]=String(left/1000);return left?a.join(';'):'';
 }).filter(Boolean).join('\n');
}
el('rest').onclick=action(async()=>{
 const x=read(),available=remainder(),number=el('nextNumber').value.trim();
 if(!available||!/^[-A-Za-z0-9._]{1,32}$/.test(number)||number===x.number||trail.some(t=>t.number===number)||trail.length>=30)throw Error('Use a new delivery ID');
 await revision();
 trail.push({kind:x.kind,number:x.number,rows:x.rows,available,paid:x.paid,credits:x.credits,total:x.gross,locked:trail.at(-1)?.locked});
 el('kind').value='DELIVERY';el('paid').value=el('credits').value='0';selectCover();
 el('rows').value=available;el('number').value=number;el('nextNumber').value='';
 el('apply').value='none';snapshots={};el('originals').value='';
 grid();display();list();refresh();remember();
});
el('originals').onchange=()=>{refresh();remember()};
const paths={QUOTE:['ORDER'],ORDER:['DELIVERY','INVOICE','PROFORMA'],PURCHASE:['DELIVERY','INVOICE'],DELIVERY:['INVOICE','RETURN'],INVOICE:['CREDIT','REMINDER'],REMINDER:['DUNNING'],PROFORMA:['INVOICE']};
const covers={QUOTE:'quotation-ready',ORDER:'order-confirmed',DELIVERY:'packing-slip',RETURN:'return-authorized',PURCHASE:'purchase-order',CREDIT:'credit-memo',INVOICE:'invoice-cover',REMINDER:'payment-reminder',DUNNING:'payment-reminder'};
const coverKind=id=>Object.keys(covers).find(k=>covers[k]===id);
const selectCover=()=>{
 el('search').value=el('group').value='';
 gallery(covers[el('kind').value]||'order-received');
};
el('kind').onchange=()=>{selectCover();refresh();remember()};
function pathView(){
 const kind=el('kind').value;
 const prior=el('nextKind').value,options=paths[kind]||[];
 el('nextKind').replaceChildren(...options.map(k=>new Option(el('kind').querySelector('[value="'+k+'"]').textContent,k)));
 if(options.includes(prior))el('nextKind').value=prior;
 el('follow').disabled=!options.length;
 el('nodes').replaceChildren(...trail.map(t=>{
  const button=document.createElement('button');button.textContent=t.kind+' · '+t.number;
  button.onclick=action(()=>{const revision=saved().find(v=>v.number===t.number&&v.name===el('name').value);if(!revision)throw Error('Revision unavailable locally');return openRevision(revision)});
  return button;
 }));
 el('filesTree').textContent=Array.from(el('originals').files,f=>f.name+' ('+f.size+' bytes)').join(' · ');
 el('chain').textContent=[...trail.map(t=>t.number),el('number').value].join(' → ');
 const chain=[...trail,{kind,number:el('number').value}];
 const open=chain.filter((t,i)=>t.kind==='DELIVERY'&&chain[i+1]?.kind!=='INVOICE');
 el('unbilled').textContent=open.length?' · Deliveries without invoice: '+open.map(t=>t.number).join(', '):'';
 const expected=coverKind(el('message').value);
 const mismatch=expected&&expected!==kind&&covers[kind]!==el('message').value;
 el('warning').textContent=mismatch?'Check message for this document type':'';
}
el('follow').onclick=action(async()=>{
 const x=read(),kind=el('nextKind').value,number=el('nextNumber').value.trim();
 if(trail.length>=30)throw Error('Start a new project after 30 links');
 if(!paths[x.kind]?.includes(kind)||!/^[-A-Za-z0-9._]{1,32}$/.test(number)||number===x.number||trail.some(t=>t.number===number))throw Error('Use a new document ID');
 const [a,b]=el('portion').value.split('/').map(Number);
 if(kind==='DELIVERY'&&(!Number.isInteger(a)||!Number.isInteger(b)||a<1||a>b||b>1000))throw Error('Check delivery fraction');
 const locked=kind==='DELIVERY'&&x.pricing==='locked';
 const baseRows=locked?x.items.map(item=>item.join(';')).join('\n'):x.rows;
 let rows=baseRows;
 if(kind==='DELIVERY'&&a<b){
  if(Number(x.adjustment))throw Error('Allocate header adjustment before splitting');
  rows=baseRows.split('\n').map(line=>{
   const fields=line.split(';'),n=Math.round(Number(fields[1])*1000)*a/b;
   if(!Number.isInteger(n)||n<=0)throw Error('Quantity needs more than three decimals');
   fields[1]=String(n/1000);return fields.join(';');
  }).join('\n');
 }
 await revision();
 const available=remainder();
 trail.push({kind:x.kind,number:x.number,rows:baseRows,available,paid:x.paid,credits:x.credits,buyerOrder:x.buyerOrder,total:x.gross,currency:x.currency,locked:locked||!!trail.at(-1)?.locked});
 if(locked)el('tiers').value='0=0';
 el('reference').value=x.number;el('number').value=number;el('kind').value=kind;el('rows').value=rows;
 el('originals').value='';if(!['REMINDER','DUNNING'].includes(kind))el('paid').value=el('credits').value='0';
 el('nextNumber').value='';el('portion').value='1/1';el('apply').value='none';snapshots={};
 selectCover();grid();display();list();refresh();remember();
});
const escapeXml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function fillDoc(bytes,x,values){
 const parts=unzipSync(bytes);
 for(const k of Object.keys(parts))if(/^word\/(document|footer\d+|header\d+)\.xml$/.test(k)){
  const xml=strFromU8(parts[k]).replace(/Example AG|\{(\w+)\}/g,(token,key)=>{
    if(key&&!Object.hasOwn(values,key))throw Error('Missing field '+key);
    return escapeXml(key?values[key]:x.seller);
  });
  parts[k]=strToU8(xml);
 }
 return zipSync(parts);
}
function editorText(x){
 if(x.apply==='none')return '';
 const snapshot=x.snapshots[x.apply];
 if(!snapshot)throw Error('Select an available revision');
 const raw=snapshot.source??snapshot.note??snapshot.rows??JSON.stringify(snapshot.elements||snapshot,null,2);
 const fields=Object.fromEntries(String(snapshot.values||'').split('\n').map(s=>[s.split('=')[0],s.slice(s.indexOf('=')+1)]));
 return String(raw).replace(/&(\w+)&/g,(s,key)=>Object.hasOwn(fields,key)?fields[key]:s);
}
el('apply').onchange=()=>{refresh();remember()};
el('printForm').onclick=action(()=>{
 const x=read();frame.hidden=false;frame.srcdoc=form(x);
});

function refresh(){
 expectedFiles=null;el('checkCopies').value='';el('report').textContent='';el('reportFiles').replaceChildren();
 pathView();
 for(const btn of el("cards").children)btn.setAttribute("aria-pressed",String(btn.dataset.id===el("message").value));
 el('outstanding').textContent='';el('rest').hidden=true;el('remainder').textContent='';
 try{
  const x=read(),left=remainder();
  el('rest').hidden=!left;
  if(x.billed)el('remainder').textContent='Previously invoiced '+(x.billed/100).toFixed(2)+' '+x.currency+' · Rounding '+(x.rounding/100).toFixed(2)+' ';
  if(left)el('remainder').textContent+='Remaining '+left.split('\n').map(s=>s.split(';').slice(0,2).join(' × ')).join(', ');
  el('outstanding').textContent=(x.dueCents<0?'Credit balance':'Outstanding')+' '+(Math.abs(x.dueCents)/100).toFixed(2)+' '+x.currency;
 }catch{}
 const messageId=el("message").value;
 for(const [id,type] of [["letter","docx"],["example","pdf"]]){
   el(id).hidden=!messageId;
   el(id).href="letters/"+encodeURIComponent(messageId)+"."+type;
 }
 generation++;urls.forEach(u=>URL.revokeObjectURL(u));urls=[];frame.hidden=true;
 el("files").replaceChildren();el("bundle").replaceChildren();el("pdfPreview").hidden=true;status("");
 el("design").value=brand.name;el("brandBar").style.borderColor=brand.primary;
 el("brandBar").textContent=brand.header+" · "+brand.name;
 if(brand.logo){const img=new Image();img.src=brand.logo;el("brandBar").prepend(img)}
 el("balance").textContent="";
 try{const x=read();el("balance").textContent="Net "+(x.net/100).toFixed(2)+" · VAT "+((x.gross-x.net-x.rounding)/100).toFixed(2)+(x.rounding?" · Rounding "+(x.rounding/100).toFixed(2):"")+" · Total "+(x.gross/100).toFixed(2)+" "+x.currency}catch(e){el("balance").textContent=e.message}
 try{el("preview").textContent=message(read()).preview}catch(e){el("preview").textContent=e.message}
 diff();
}
async function generate(x){
 const {make}=await import("./business.js");return make(x);
}
el("generate").onclick=action(async()=>{
 refresh();const n=generation,x=read();status("Generating…");
 if(x.dueCents<0||(!x.dueCents&&['REMINDER','DUNNING'].includes(x.kind)))throw Error('Review credit or settled balance before issue');
 const originals=Array.from(el('originals').files);
 if(originals.length>12||originals.reduce((sum,f)=>sum+f.size,0)>25000000)throw Error('Maximum 12 files / 25 MB');
 const appendix=editorText(x);
 const files=await generate(x);
 if(appendix&&files.html)files.html+='<pre style="white-space:pre-wrap">'+escapeXml(appendix)+'</pre>';
 if(n!==generation)return;
 if(Math.round(Number(files.due)*100)!==x.dueCents)throw Error("ABAP and preview totals differ. Check the amounts.");
 const archive={};
 for(const [ext,data] of Object.entries(files)){
   const name=x.number+"."+ext;
   const a=link(name,data);el("files").append(a);
   archive[name]=typeof data==="string"?strToU8(data):new Uint8Array(data);
   if(ext==="pdf"){
    const url=URL.createObjectURL(new Blob([data],{type:"application/pdf"}));urls.push(url);
    const preview=document.createElement("button");
    preview.textContent="Preview PDF";
    preview.onclick=()=>{el("pdfPreview").src=url;el("pdfPreview").hidden=false};
    el("bundle").append(preview);
   }
 }
 if(files.html){frame.srcdoc=files.html;frame.hidden=false}
 status((files.xml?"6 files":Object.keys(files).length+" files")+" · Totals checked");
 if(n!==generation)return;
 const project=get();
 archive["order.json"]=strToU8(JSON.stringify(project,null,2));
 archive["example.abap"]=strToU8(example(x));
 archive["checks.json"]=strToU8(JSON.stringify({kind:x.kind,currency:x.currency,positions:x.items.length,net:x.net/100,total:x.gross/100,paid:x.paid,credits:x.credits,outstanding:x.dueCents/100,billed:x.billed/100,rounding:x.rounding/100,xmlChecked:!!files.xml},null,2));
 archive["message.txt"]=strToU8(message(x).preview);
 const response=await fetch("letters/"+encodeURIComponent(x.message)+".docx");
 if(!response.ok)throw Error("Template unavailable");
 if(x.kind==='PROFORMA'&&x.message==='order-received')archive['letter.docx']=archive[x.number+'.docx'];
 else archive["letter.docx"]=fillDoc(new Uint8Array(await response.arrayBuffer()),x,message(x).fields);
 archive['form-en.html']=strToU8(form(x));
 if(appendix)archive['appendix.txt']=strToU8(appendix);
 for(const [i,f] of originals.entries()){
   if(!/\.(docx|html?|xml|svg|txt|zpl|pdf|json|png|csv|md|abap)$/i.test(f.name))throw Error('Unsupported original');
   archive['originals/'+(i+1)+'-'+f.name.replace(/[^A-Za-z0-9._-]/g,'_')]=new Uint8Array(await f.arrayBuffer());
 }

 const {render}=await import('./layout.js');
 const logistics=['DELIVERY','RETURN'].includes(x.kind);
 const blocks=[{kind:'heading',content:el('kind').selectedOptions[0].textContent+' '+x.number},
  {kind:'paragraph',content:x.seller+' / '+x.buyer+' / '+x.issued},
  {kind:'header',cells:logistics?['Item','Quantity']:['Item','Quantity','Unit price','Tax']},
  ...x.items.map(([name,q,price,tax,unit])=>({kind:'row',cells:[name,q+' '+unit,...(logistics?[]:[price.toFixed(2)+' '+x.currency,tax+'%'])]}))];
 if(!logistics)blocks.push({kind:'paragraph',content:'Amount due '+(x.dueCents/100).toFixed(2)+' '+x.currency});
 blocks.push({kind:'paragraph',content:x.brand.footer||x.terms});
 const logo=x.brand.logo.startsWith('data:image/png;')?Uint8Array.from(atob(x.brand.logo.split(',')[1]),c=>c.charCodeAt(0)):undefined;
 try{for(const [ext,data] of Object.entries(await render(blocks,{logo,color:x.brand.primary.slice(1),serif:x.brand.font==='Georgia'})))archive['native/document.'+ext]=data}
 catch(error){
  archive['native/warning.txt']=strToU8(error.message);
  el('warning').textContent='Native summary unavailable: '+error.message;
 }
 const {proof}=await import('./proof.js');
 Object.assign(archive,await proof(x));
 const manifest={number:x.number,revision:!originals.length&&serverRevision?.raw===JSON.stringify(project)?serverRevision.rev:null,state:!originals.length&&serverRevision?.raw===JSON.stringify(project)?serverRevision.status:'draft',files:{}};
 for(const [path,data] of Object.entries(archive)){
   manifest.files[path]=await digest(data);
 }
 archive['manifest.json']=strToU8(JSON.stringify(manifest,null,2));
 if(n===generation)expectedFiles={...manifest.files,'manifest.json':await digest(archive['manifest.json'])};
 if(Object.keys(archive).length>64||Object.values(archive).reduce((s,v)=>s+v.length,0)>64000000)throw Error('Package exceeds 64 MB');
 if(n===generation)el("bundle").append(link(x.number+"-project.zip",zipSync(archive)));
});

// HTML is the text block editor with its email frame: the same class under another address.
// The snapshot keeps its own key, so the two do not overwrite each other in a project.
const editorClass=app=>"z2ui5_cl_"+(app==="html_editor"?"text_editor":app);
for(const [label,path,app] of [["HTML","textblock-editor/?frame=1","html_editor"],["Text","textblock-editor/","text_editor"],["Word","docx-template-editor/","docx_editor"],["Label","label-editor/","label_editor"],["Chart","chart-editor/","chart_editor"],["Invoice","einvoice-viewer/","einv_viewer"]]){
 const b=document.createElement("button");b.textContent=label;el("editors").append(b);
 b.dataset.app=app;
 const open=action(async restore=>{

  const x=read(),m=message(x),v={title:x.number,buyer:x.buyer,number:x.number};
  if(label==="Invoice"){if(!["INVOICE","CREDIT"].includes(x.kind))throw Error("Choose Invoice or Credit note for XML");v.xml=(await generate(x)).xml.toString("hex").toUpperCase()}
  if(label==="Chart")v.rows=x.items.map(([t,q,p])=>t+";"+(q*p).toFixed(2)+";").join("\n");
  if(label==="Word"){v.seller=x.seller;v.note=m.preview;v.rows=x.items.map(([t,q,p],i)=>["P"+(i+1),t,q,(p*q).toFixed(2)].join(";")).join("\n")}
  if(["Text","HTML"].includes(label))Object.assign(v,m);
  if(restore?.type==="restore"){
   const prior=snapshots[app];
   if(label==="Chart")Object.assign(v,{title:prior.title,rows:prior.rows});
   if(label==="HTML"||label==="Text")Object.assign(v,{title:prior.name,source:prior.source,values:prior.values,lang:prior.language});
   if(label==="Word")Object.assign(v,{buyer:prior.customer,number:prior.number,seller:prior.company,rows:prior.rows,note:prior.note});
   if(label==="Label"&&Array.isArray(prior.elements))v.layout={items:prior.elements,w:prior.width,h:prior.height,dpi:prior.dpm};
   if(label==="Invoice")throw Error("Invoice snapshots contain review fields only. Use Invoice to regenerate XML.");
  }
  if(el('originals').files.length){
   const id=crypto.randomUUID();
   await storeFiles(id,Array.from(el('originals').files));
   sessionStorage.setItem('adoc.transfer.files',id);
  }else sessionStorage.removeItem('adoc.transfer.files');
  // The editor echoes the project back unread, so the button that opened it travels with it.
  const transfer=JSON.stringify({...v,project:{...get(),editor:app},until:Date.now()+60000});
  if(transfer.length>175000)throw Error("Export a copy and remove large snapshots before opening the editor.");
  sessionStorage.setItem("adoc.transfer."+editorClass(app),transfer);
  leaving=true;location.assign("/app-"+path);
 });
 b.onclick=open;b.addEventListener("restore",open);
}
function attach(files){
 if(files.length>12||files.reduce((s,f)=>s+f.size,0)>25000000)throw Error('Maximum 12 files / 25 MB');
 setFiles(files);remember();
}
function setFiles(files){
 const dt=new DataTransfer();
 for(const f of files)dt.items.add(f);
 el('originals').files=dt.files;refresh();
}
function storeFiles(id,files){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('adoc.local.files',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('files');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('files','readwrite'),store=tx.objectStore('files');
   const op=files===null?store.delete(id):files?store.put(files,id):store.get(id);
   tx.oncomplete=()=>{db.close();resolve(op.result)};
   tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
async function revision(){
 const value={...get(),time:new Date().toISOString()};
 if(el('originals').files.length){
  value.fileId=crypto.randomUUID();
  await storeFiles(value.fileId,Array.from(el('originals').files));
 }
 try{localStorage.setItem(key,JSON.stringify([value,...saved()]))}
 catch(e){
  // without the revision nothing leads to its files
  if(value.fileId)await storeFiles(value.fileId,null);
  throw e;
 }
}
async function openRevision(value){
 if(!value)throw Error('Select a saved revision');
 const files=value.fileId?await storeFiles(value.fileId):[];
 load(value);attach(files||[]);
}
el('pricing').onchange=refresh;
el('clearFiles').onclick=()=>attach([]);
el('openZip').onchange=action(async()=>{
 const file=el('openZip').files[0];
 if(!file)return;
 // without this, choosing the same file again fires no event and loads nothing
 el('openZip').value='';
 if(file.size>65000000)throw Error('Choose a project ZIP under 65 MB');
 const seen=new Set();let sum=0;
 const zip=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:e=>{
  sum+=e.originalSize;
  if(seen.has(e.name)||seen.size>=64||sum>64000000||!/^([\w.-]+\/)?[\w.-]+$/.test(e.name)||e.name.split('/').includes('..'))throw Error('Invalid archive entry');
  seen.add(e.name);return true;
 }});
 if(!zip['order.json']||zip['order.json'].length>projectLimit||!zip['manifest.json']||zip['manifest.json'].length>100000)throw Error('Missing project manifest');
 const manifest=JSON.parse(strFromU8(zip['manifest.json'])),project=migrate(JSON.parse(strFromU8(zip['order.json'])));
 delete zip['manifest.json'];
 if(project.number!==manifest.number||Object.keys(manifest.files).length!==Object.keys(zip).length)throw Error('Package mismatch');
 const files=[];
 for(const [name,data] of Object.entries(zip)){
  if(await digest(data)!==manifest.files[name])throw Error('Changed file: '+name);
  if(name.startsWith('originals/'))files.push(new File([data],name.replace(/^originals\/\d+-/,'')));
 }
 if(files.length>12||files.reduce((s,f)=>s+f.size,0)>25000000)throw Error('Attachment limit');
 const old=get(),prior=Array.from(el('originals').files);
 try{load(project);attach(files);remember();status('Project restored')}catch(e){load(old);attach(prior);throw e}
});

function saved(){
 const raw=localStorage.getItem(key);let data;
 try{data=JSON.parse(raw||"[]")}catch{}
 if(!Array.isArray(data)||data.some(x=>!x||typeof x!=="object"))throw Error("The saved orders in this browser cannot be read. Export JSON to keep this order.");
 return data;
}
// The revisions in the list. Another tab can add or delete one, so a position in the storage says nothing.
let shown=[];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const chosen=()=>shown[el("versions").value];
function list(){
 shown=[];el("versions").replaceChildren();
 shown=saved();
 el("versions").replaceChildren(...shown.flatMap((x,i)=>JSON.stringify(x).toLowerCase().includes(el("filter").value.toLowerCase())?[new Option(x.name+" · "+x.time,i)]:[]));
 el("versions").selectedIndex=0;diff();
}
function migrate(x){
 if(!x||typeof x!=="object"||![1,2].includes(x.schema??1)||!["seller","buyer","name","number","message","rows"].every(k=>typeof x[k]==="string"))throw Error("Invalid order");
 const y={...initial,...x};
 if(y.trail&&(!Array.isArray(y.trail)||y.trail.length>30||y.trail.some(t=>!t||typeof t.number!=='string')))throw Error('Invalid document flow');
 if(!ids.every(k=>typeof y[k]==="string"&&y[k].length<5000)||!catalog.some(t=>t.id===y.message))throw Error("Invalid order");
 if(Object.keys(y.snapshots||{}).some(k=>!Object.hasOwn(names,k))||JSON.stringify(y.snapshots||{}).length>180000)throw Error("Invalid snapshots");
 return {...y,brand:validate(y.brand||preset("Modern")),snapshots:y.snapshots||{}};
}
function diff(){
 const root=el("diff");root.replaceChildren();
 const old=chosen();if(!old)return;
 // A revision this page can no longer read is named here; the order on screen stays usable.
 let x;
 try{x=migrate(old)}catch(e){root.textContent="Saved revision cannot be read: "+e.message;return}
 const y=get();
 function change(k,a,b,restore){
  if(JSON.stringify(a)===JSON.stringify(b))return;
  const line=document.createElement("div"),mark=document.createElement("mark"),button=document.createElement("button");
  const short=v=>JSON.stringify(v??"").slice(0,160);
  let left=short(a),right=short(b);
  if(left===right){
   const oldText=JSON.stringify(a),newText=JSON.stringify(b);
   let pos=0;while(pos<oldText.length&&oldText[pos]===newText[pos])pos++;
   left="…"+oldText.slice(Math.max(0,pos-20),pos+100);right="…"+newText.slice(Math.max(0,pos-20),pos+100);
  }
  mark.textContent=k+" · "+left+" → "+right;
  button.textContent="Restore";
  button.onclick=()=>{restore();grid();display();refresh();remember()};
  line.append(mark,button);root.append(line);
 }
 for(const k of ids)if(k!=="rows")change(k,x[k],y[k],()=>el(k).value=x[k]);
 const before=x.rows.split("\n"),after=y.rows.split("\n");
 for(let i=0;i<Math.max(before.length,after.length);i++)change("#"+(i+1),before[i],after[i],()=>{
  if(i>=before.length)after.splice(i,1);else after[i]=before[i];
  el("rows").value=after.filter(Boolean).join("\n");
 });
 for(const k of Object.keys(names))change(names[k],x.snapshots[k],y.snapshots[k],()=>{
  if(x.snapshots[k])snapshots[k]=x.snapshots[k];else delete snapshots[k];
 });
 change("Design",x.brand,y.brand,()=>brand=x.brand);
 if(!root.childNodes.length)root.textContent="No changes";
}
function load(input){
 const x=migrate(input);el("pricing").value=x.pricing==="volume"?"volume":"locked";el("originals").value="";
 serverRevision=null;
 el("search").value=el("group").value="";gallery();
 for(const k of ids)el(k).value=x[k];
 trail=x.trail||[];snapshots=x.snapshots;brand=x.brand;grid();display();refresh();read();
}

el("load").onclick=action(()=>openRevision(chosen()));
el("copy").onclick=action(async()=>{await openRevision(chosen());el("name").value+=" copy";refresh();remember()});
el('save').onclick=action(async()=>{read();await revision();list();status("Saved locally")});
el('remove').onclick=action(async()=>{
 const x=chosen();
 if(!x||!confirm("Delete selected revision?"))return;
 if(x.fileId)await storeFiles(x.fileId,null);
 const all=saved(),at=all.findIndex(v=>same(v,x));
 if(at>=0){all.splice(at,1);localStorage.setItem(key,JSON.stringify(all))}
 list();
});
window.addEventListener("storage",event=>{
 if(event.key===companies)profiles();
 if(event.key!==key&&event.key!==null)return;
 const x=chosen();
 try{list()}catch(e){status(e.message)}
 const at=shown.findIndex(v=>same(v,x));
 if(at>=0){el("versions").value=String(at);diff()}
});
el("export").onclick=action(()=>{read();link("order.json",JSON.stringify(get(),null,2)).click()});
el("import").onchange=action(async()=>{const f=el("import").files[0];if(!f)return;el("import").value="";if(f.size>projectLimit)throw Error("Choose JSON under 1 MB");load(JSON.parse(await f.text()));remember()});
for(const k of ids)el(k).oninput=()=>{if(k==="rows")grid();refresh()};
const draftKey="adoc.project.draft.2";
// One step holds the order as text and the attached files with it.
let past=[],future=[],current=null;
const moment=()=>({order:JSON.stringify(get()),files:Array.from(el("originals").files)});
function remember(){
 const next=moment(),now=next.order;
 if(now===current?.order){current=next;return}
 if(current)past.push(current);
 if(past.length>30)past.shift();
 current=next;future=[];
 try{sessionStorage.setItem(draftKey,now)}catch{status("Draft storage unavailable")}
}
function step(from,to){
 if(!from.length)return;
 to.push(current);current=from.pop();
 try{load(JSON.parse(current.order));setFiles(current.files)}catch(e){status(e.message)}
 try{sessionStorage.setItem(draftKey,current.order)}catch{status("Draft storage unavailable")}
}
el('designPDF').onclick=action(async()=>{
 const x=read(),id=crypto.randomUUID();
 await storeFiles(id,Array.from(el('originals').files));
 sessionStorage.setItem('adoc.design.input',JSON.stringify({id,expires:Date.now()+3600000,project:get(),color:x.brand.primary,logo:x.brand.logo,
  data:{number:x.number,buyer:x.buyer,seller:x.seller,terms:x.terms,amount:(x.dueCents/100).toFixed(2)+' '+x.currency,items:x.items.map(([name,qty,price,tax,unit])=>({name,qty,price,tax,unit}))}}));
 leaving=true;location.assign('/app-pdf-form-editor/dynamic.html?studio=1');
});
async function designerReturn(){
 const id=new URLSearchParams(location.search).get('design');
 if(!id)return;
 const info=JSON.parse(sessionStorage.getItem('adoc.design.input')||'null');
 if(info?.id!==id||info.expires<Date.now())throw Error('Designer session expired');
 const db=await new Promise((ok,fail)=>{const r=indexedDB.open('adoc.designer',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)});
 const file=await new Promise((ok,fail)=>{const tx=db.transaction('files','readonly'),req=tx.objectStore('files').get(id);req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)});
 if(!file)throw Error('Missing PDF');
 load(info.project);attach([...(await storeFiles(id)||[]),file]);remember();
 db.transaction('files','readwrite').objectStore('files').delete(id);db.close();
 await storeFiles(id,null);sessionStorage.removeItem('adoc.design.input');history.replaceState(null,'','projects.html');
 status('Designer PDF attached');
}
el('ledger').onclick=action(async()=>{
 const x=read(),chain=[...trail,{...x,total:x.gross,rows:x.items.map(a=>a.join(';')).join('\n')}];
 const start=chain.findIndex(t=>['ORDER','PURCHASE'].includes(t.kind));
 if(start<0)throw Error('Start from an order or purchase order');
 const order=chain[start],events=[];
 if(!order.total||order.currency!==x.currency)throw Error('Select a priced order in the original currency');
 const lines=order.rows.split('\n').map((row,i)=>{
  const [name,q,price,vat='19']=row.split(';');
  return {key:String(i+1),name,qty:Math.round(Number(q)*1000),value:Math.round(Number(price)*Number(q)*(100+Number(vat)))};
 });
 if(new Set(lines.map(l=>l.name)).size!==lines.length)throw Error('Use distinct item names for flow import');
 const delta=order.total-lines.reduce((s,l)=>s+l.value,0);
 if(!Number.isSafeInteger(delta)||Math.abs(delta)>lines.length)throw Error('Allocate adjustments and lock unit prices before import');
 (lines.findLast(l=>l.value)||lines.at(-1)).value+=delta;events.push({kind:'ORDER',id:order.number,lines});
 for(const t of chain.slice(start+1)){
  if(!['DELIVERY','INVOICE'].includes(t.kind))continue;
  const source=t.kind==='DELIVERY'?order.number:events.at(-1).id;
  if(t.kind==='INVOICE'&&events.at(-1).kind!=='DELIVERY')throw Error('Flow import requires a delivery before invoicing');
  events.push({kind:t.kind,id:t.number,lines:t.rows.split('\n').map(row=>{
   const [name,q]=row.split(';'),item=lines.find(l=>l.name===name);
   if(!item)throw Error('Changed item');
   return {source,key:item.key,position:item.key,name,qty:Math.round(Number(q)*1000)};
  })});
  if(t.kind==='INVOICE'){
   if(Number(t.credits))events.push({kind:'CREDIT',source:t.number,id:t.number+'-CR',amount:Math.round(t.credits*100)});
   if(Number(t.paid))events.push({kind:'PAYMENT',source:t.number,id:t.number+'-PM',amount:Math.round(t.paid*100)});
  }
 }
 const {replay}=await import('./flow-engine.js');
 const ledger=replay(events);
 for(const d of ledger.rows.filter(t=>t.kind==='INVOICE')){
  if(d.due+d.paid+d.credited!==chain.find(t=>t.number===d.id).total)throw Error('Invoice allocation differs. Review before posting.');
 }
 await revision();
 sessionStorage.setItem('adoc.flow.input',JSON.stringify({name:x.name+' / '+order.number,currency:x.currency,events}));
 leaving=true;location.assign('flow.html');
});
el('archiveZip').onclick=action(async()=>{
 const a=el('bundle').querySelector('a');
 if(!a)throw Error('Generate a project first');
 const {archive}=await import('./vault.js');
 const file=new File([await (await fetch(a.href)).blob()],a.download);
 if(a!==el('bundle').querySelector('a'))throw Error('Project changed');
 const x=read();
 const rev=await archive(file,x.number,'Studio',x.name+' · '+x.buyer+' · '+x.kind);
 status('Stored archive revision '+rev);
});
const companies='adoc.companies';
function profiles(){
 // a browser that keeps no data, or damaged data, leaves the page usable without the saved profiles
 let stored;try{stored=JSON.parse(localStorage.getItem(companies))}catch{}
 el('company').replaceChildren(new Option('Choose company',''),...Object.keys(stored||{}).map(k=>new Option(k,k)));
}
el('storeBrand').onclick=action(()=>{
 const x=read(),data=JSON.parse(localStorage.getItem(companies)||'{}');
 localStorage.setItem(companies,JSON.stringify({...data,[x.seller]:x.brand}));profiles();
});
el('company').onchange=action(()=>{
 const name=el('company').value;if(!name)return;
 brand=validate(JSON.parse(localStorage.getItem(companies))[name]);el('seller').value=name;refresh();remember();
});
el('originals').addEventListener('drop',event=>{
 event.preventDefault();
 try{attach([...el('originals').files,...event.dataTransfer.files])}catch(e){status(e.message)}
});
profiles();

function startHistory(){
 let checkpoint=JSON.stringify(get());
 el("save").addEventListener("click",()=>{if(el("status").textContent==="Saved locally")checkpoint=JSON.stringify(get())});
 window.addEventListener("beforeunload",event=>{
   if(checkpoint!==JSON.stringify(get())&&!leaving){event.preventDefault();event.returnValue=""}
 });
 current=moment();
 document.addEventListener("input",e=>{if(e.target.type!=="file"&&!["filter","search"].includes(e.target.id))remember()});
 document.addEventListener("click",e=>{if(["load","copy","discard","add"].includes(e.target.id)||e.target.closest("#cards"))remember()});
 document.addEventListener("keydown",e=>{
  if(!(e.ctrlKey||e.metaKey))return;
  const k=e.key.toLowerCase();
  if(k==="s"){e.preventDefault();el("save").click()}
  if(k==="z"&&!e.target.matches("input,textarea")){e.preventDefault();el(e.shiftKey?"redo":"undo").click()}
 });
}
el("undo").onclick=()=>step(past,future);
el("redo").onclick=()=>step(future,past);
el("draft").onclick=action(()=>{const v=sessionStorage.getItem(draftKey);if(!v)throw Error("No draft");load(JSON.parse(v));remember()});
el("design").onchange=()=>{brand=preset(el("design").value);refresh();remember()};
el("brandFile").onchange=action(async()=>{const f=el("brandFile").files[0];if(!f)return;el("brandFile").value="";if(f.size>160000)throw Error("Choose a brand JSON up to 160 KB");brand=validate(JSON.parse(await f.text()));refresh();remember()});
el("csv").onchange=action(async()=>{const f=el("csv").files[0];if(!f)return;el("csv").value="";if(f.size>5000)throw Error("Choose a CSV file up to 5 KB");el("rows").value=csvRows(await text(f));grid();refresh();remember();read()});
el("add").onclick=()=>{if(el("rows").value.split("\n").length<30){el("rows").value+="\nItem;1;0;19;C62";grid();refresh()}};
function grid(){
 const values=el("rows").value.split("\n");
 el("lines").replaceChildren(...values.slice(0,30).map((value,i)=>{
  const div=document.createElement("div");div.className="line";
  const v=value.split(";").map(t=>t.trim());v[3]??="19";v[4]??="C62";v[5]??="0";
  for(const [j,key] of ["Item","Quantity","Price","VAT %","Unit","Discount / unit"].entries()){
   const label=document.createElement("label"),field=document.createElement(j===4?"select":"input");
   label.textContent=key;
   if(j===4)for(const u of ["C62","HUR","KGM","MTR","LTR"])field.add(new Option(u,u));
   field.value=v[j]??"";field.setAttribute("aria-label",key+" "+(i+1));label.append(field);div.append(label);
   field.oninput=()=>{v[j]=field.value.replaceAll(";","");values[i]=v.join(";");el("rows").value=values.join("\n");refresh()};
  }
  const remove=document.createElement("button");remove.textContent="×";remove.setAttribute("aria-label","Remove "+(i+1));remove.disabled=values.length===1;
  remove.onclick=()=>{values.splice(i,1);el("rows").value=values.join("\n");grid();refresh();remember()};
  div.append(remove);return div;
 }));
}
window.addEventListener("pageshow",()=>{leaving=false});

for(const k of ["search","group"])el(k).oninput=()=>{gallery();refresh()};
el("filter").oninput=action(list);el("versions").onchange=diff;
let serverRevision=null;
const server=document.getElementById("team");
if(location.hostname!=="abap-documents.github.io"){
 server.hidden=false;
 const request=async body=>{
   const response=await fetch("./team-api",body?{method:"POST",headers:{"Content-Type":"application/json","X-Adoc":"studio"},body:JSON.stringify(body)}:{cache:"no-store"});
   if(!response.ok)throw Error(response.status===409?"Revision conflict. Reload the server copy before saving.":"Team workspace HTTP "+response.status);
   return response.json();
 };
 const run=fn=>async()=>{
   try{await fn()}catch(e){el("teamStatus").textContent=e.message}
 };
 let user;
 const update=async()=>{
   user=await request();
   el("teamStatus").textContent=user.user+" · "+user.role;
   el("history").replaceChildren(...user.history.map((row,index)=>new Option([row.name,"#"+row.rev,row.status,row.actor,row.recorded].join(" · "),index)));
   el("actions").hidden=false;
   for(const id of ["submit","saveTeam"])el(id).disabled=user.role!=="editor";
   for(const id of ["approve","reject"])el(id).disabled=user.role!=="reviewer";
 };
 el("connect").onclick=run(update);
 el("fetch").onclick=run(async()=>{
   const value=user.history[el("history").value];
   if(!value)throw Error("Select a saved revision");
   const project=await request({...value,action:"get"});
   load(project);
   serverRevision={...value,raw:JSON.stringify(get())};
   el("teamStatus").textContent=value.name+" #"+value.rev+" · "+value.status;
 });
 for(const k of ["saveTeam","submit","approve","reject"])el(k).onclick=run(async()=>{
   read();
   const project=get(),name=project.name;
   const action=k==="saveTeam"?"save":k;
   if(action!=="save"&&serverRevision?.raw!==JSON.stringify(project))throw Error("Load the exact stored revision first.");
   const rev=serverRevision?.name===name?serverRevision.rev:0;
   const row=await request({action,rev,name,project});
   serverRevision={...row,raw:JSON.stringify(project)};refresh();
   await update();
   el("teamStatus").textContent=name+" #"+row.rev+" · "+row.status;
 });
}

// A link may name the document as well: reminder and demand share one message.
const asked=new URLSearchParams(location.search).get('kind'),known=Array.from(el('kind').options).some(o=>o.value===asked);
if(known)el('kind').value=asked;
if(location.search.includes('template=')){
 const k=coverKind(el('message').value);if(k&&!known)el('kind').value=k;
}else selectCover();
grid();display();refresh();action(list)();
try{
 const raw=sessionStorage.getItem("adoc.return");
 const native=sessionStorage.getItem("adoc.native");
 sessionStorage.removeItem("adoc.native");
 if(raw){
  sessionStorage.removeItem("adoc.return");
  const x=JSON.parse(raw),opened=x.project?.editor;
  const kind=typeof opened==="string"&&Object.hasOwn(names,opened)&&editorClass(opened)===x.app?opened:x.app.replace(/^z2ui5_cl_/,"");
  if(x.project&&typeof x.project==="object")delete x.project.editor;
  if(Number.isFinite(x.until)&&Date.now()<=x.until&&Object.hasOwn(names,kind)){
    load(x.project);snapshots[kind]=x.snapshot;refresh();display();diff();el("snapshots").value=kind;viewSnapshot();
    status("Editor snapshot received. Save a revision to keep it.");
    const transferId=sessionStorage.getItem('adoc.transfer.files');
    if(transferId){
     attach(await storeFiles(transferId)||[]);
     await storeFiles(transferId,null);sessionStorage.removeItem('adoc.transfer.files');
    }
    if(native){
     const f=JSON.parse(native);
     const allowed={docx_editor:'document.docx',einv_viewer:'invoice.xml',chart_editor:'chart.svg',label_editor:'label.zpl',html_editor:'message.html',text_editor:'text.html'};
     // the text block editor names its file text.html in either state
     const sent=x.app==="z2ui5_cl_text_editor"?allowed.text_editor:allowed[kind];
     if(f.app!==x.app||sent!==f.name||!Number.isFinite(f.until)||f.until<Date.now()||typeof f.body!=='string'||!f.body.length||f.body.length>3000000)throw Error('Invalid editor output');
     const hex=kind==='docx_editor'||kind==='einv_viewer';
     if(hex&&(f.body.length%2||/[^0-9a-f]/i.test(f.body)))throw Error('Invalid binary output');
     const bytes=hex?Uint8Array.from(f.body.match(/../g),b=>parseInt(b,16)):strToU8(f.body);
     attach([...el('originals').files,new File([bytes],allowed[kind],{type:'application/octet-stream'})]);
     refresh();
     status('Generate to include '+allowed[kind]+' in originals. Download before leaving this page.');
    }
  }
 }
}catch(error){status(error.message)}
startHistory();
await action(designerReturn)();
const revisionTime=new URLSearchParams(location.search).get('revision');
if(revisionTime)await action(async()=>{const v=saved().find(x=>x.time===revisionTime);if(!v)throw Error('Revision unavailable');await openRevision(v);remember()})();
for(const k of ["generate","save","export"])el(k).disabled=false;

})().catch(error=>document.getElementById("status").textContent=error.message);
