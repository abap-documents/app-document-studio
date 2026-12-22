(async()=>{
const el=id=>document.getElementById(id);
const status=t=>el("status").textContent=window.projectText(t);
const action=fn=>async()=>{try{await fn()}catch(e){status(e.message)}};
const ids=["name","seller","buyer","number","rows","message"],key="adoc.orders.1";
const catalog=await (await fetch("catalog.json")).json();
const get=()=>Object.fromEntries(ids.map(k=>[k,el(k).value.trim()]));
function read(){
 const x=get();
 if(!ids.every(k=>x[k])||!/^[-A-Za-z0-9._]{1,32}$/.test(x.number))throw Error("Complete all fields and use a simple order ID.");
 x.items=x.rows.split(/\r?\n/).map(line=>{
   const [label,q,p,extra]=line.split(";").map(t=>t.trim());
   if(extra!=null||!label||label.length>60||!/^\d{1,4}$/.test(q)||!Number(q)||!/^\d{1,6}(\.\d{1,2})?$/.test(p))throw Error("Use item;quantity;price with a positive whole quantity and decimal point.");
   return [label,Number(q),Number(p)];
 });
 if(x.items.length>30)throw Error("Maximum 30 rows.");
 return x;
}
function gallery(id){
 el("message").replaceChildren(...catalog.filter(t=>(!el("group").value||t.group===el("group").value)&&[t.name,t.source,t.group].join(" ").toLowerCase().includes(el("search").value.toLowerCase())).map(t=>new Option(t.name,t.id)));
 if(catalog.some(t=>t.id===id))el("message").value=id;
 el("cards").replaceChildren(...Array.from(el("message").options,option=>{
   const t=catalog.find(t=>t.id===option.value);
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
 const total=x.items.reduce((s,[,q,p])=>s+q*Math.round(100*p),0);
 const v={...t.values,NAME:x.buyer,REF:x.number,ITEM:x.items[0][0],QTY:String(x.items[0][1]),AMOUNT:(Math.round(total*119/100)/100).toFixed(2)+" EUR"};
 const source=t.source.replace("Example AG",()=>x.seller);
 return {source,values:Object.entries(v).map(([k,val])=>k+"="+val).join("\n"),preview:source.replace(/&(\w+)&/g,(s,k)=>v[k]??s)};
}
let urls=[],generation=0;
function link(name,data){
 const a=document.createElement("a");
 a.download=name;a.textContent=name;a.href=URL.createObjectURL(new Blob([data]));urls.push(a.href);return a;
}
const frame=document.querySelector("iframe");
function refresh(){
 for(const btn of el("cards").children)btn.setAttribute("aria-pressed",String(btn.dataset.id===el("message").value));
 generation++;urls.forEach(u=>URL.revokeObjectURL(u));urls=[];frame.hidden=true;
 el("files").replaceChildren();status("");
 try{el("preview").textContent=message(read()).preview}catch(e){el("preview").textContent=window.projectText(e.message)}
 diff();
}
async function generate(x){
 const {make}=await import("./business.js");return make(x);
}
el("generate").onclick=action(async()=>{
 refresh();const n=generation,x=read();status("Generating…");
 const files=await generate(x);
 if(n!==generation)return;
 for(const [ext,data] of Object.entries(files))el("files").append(link(x.number+"."+ext,data));
 frame.srcdoc=files.html;frame.hidden=false;status("6 files ready · PDF summary, XML, Word, HTML, SVG and ZPL");
});
for(const [label,path,app] of [["HTML","html-editor","html_editor"],["Text","textblock-editor","text_editor"],["Word","docx-template-editor","docx_editor"],["Label","label-editor","label_editor"],["Chart","chart-editor","chart_editor"],["Invoice","einvoice-viewer","einv_viewer"]]){
 const b=document.createElement("button");b.textContent=label;el("editors").append(b);
 b.onclick=action(async()=>{
  const x=read(),m=message(x),v={title:x.number,buyer:x.buyer,number:x.number};
  if(label==="Invoice")v.xml=(await generate(x)).xml.toString("hex").toUpperCase();
  if(label==="Chart")v.rows=x.items.map(([t,q,p])=>t+";"+(q*p).toFixed(2)+";").join("\n");
  if(label==="Word"){v.seller=x.seller;v.note=m.preview;v.rows=x.items.map(([t,q,p],i)=>["P"+(i+1),t,q,(p*q).toFixed(2)].join(";")).join("\n")}
  if(["Text","HTML"].includes(label))Object.assign(v,m);
  sessionStorage.setItem("adoc.transfer.z2ui5_cl_"+app,JSON.stringify({...v,until:Date.now()+60000}));
  location.assign("/app-"+path+"/");
 });
}
const saved=()=>JSON.parse(localStorage.getItem(key)||"[]");
function list(){
 const data=saved();
 el("versions").replaceChildren(...data.flatMap((x,i)=>Object.values(x).join(" ").toLowerCase().includes(el("filter").value.toLowerCase())?[new Option(x.name+" · "+x.time,i)]:[]));
 el("versions").selectedIndex=0;diff();
}
function diff(){
 el("diff").textContent="";
 if(!el("versions").value)return;
 const x=saved()[el("versions").value],y=get();
 if(x)el("diff").textContent=ids.filter(k=>x[k]!==y[k]).map(k=>k+": "+x[k]+" → "+y[k]).join("\n")||"No changes";
}
function load(x){
 if(!ids.every(k=>typeof x?.[k]==="string"&&x[k].length<5000))throw Error("Invalid order");
 el("search").value=el("group").value="";gallery();
 for(const k of ids)el(k).value=x[k];refresh();read();
}
el("load").onclick=action(()=>load(saved()[el("versions").value]));
el("copy").onclick=action(()=>{load(saved()[el("versions").value]);el("name").value+=" copy";refresh()});
el("save").onclick=action(()=>{read();localStorage.setItem(key,JSON.stringify([{...get(),time:new Date().toISOString()},...saved()]));list();status("Saved locally")});
el("remove").onclick=action(()=>{const a=saved(),i=el("versions").value;if(i&&confirm(window.projectText("Delete selected revision?"))){a.splice(Number(i),1);localStorage.setItem(key,JSON.stringify(a));list()}});
el("export").onclick=action(()=>{read();link("order.json",JSON.stringify(get(),null,2)).click()});
el("import").onchange=action(async()=>{const f=el("import").files[0];if(!f||f.size>30000)throw Error("Choose JSON under 30 KB");load(JSON.parse(await f.text()))});
for(const k of ids)el(k).oninput=refresh;
for(const k of ["search","group"])el(k).oninput=()=>{gallery();refresh()};
el("filter").oninput=action(list);el("versions").onchange=diff;
window.addEventListener("project-language",()=>{const s=el("status");s.textContent=window.projectText(s.textContent)});
refresh();action(list)();
for(const k of ["generate","save","export"])el(k).disabled=false;

})().catch(error=>document.getElementById("status").textContent=error.message);
