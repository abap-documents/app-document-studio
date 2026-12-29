if(new URLSearchParams(location.search).has("template"))location.replace("projects.html"+location.search);
const el = id => document.getElementById(id);
function say(message) { el("status").textContent=message }
function download(name,data) {
 const a=document.createElement("a");
 a.download=name; a.href=URL.createObjectURL(new Blob([data]));
 a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
const key="adoc.studio.v1";
let state={versions:[],stars:[],recent:[]}, snapshot;
try {
 snapshot=localStorage.getItem(key);
 if(snapshot) {
  const saved=JSON.parse(snapshot);
  if(!Object.keys(state).every(k=>Array.isArray(saved[k]))||saved.versions.some(v=>!v||typeof v!=="object"))throw Error();
  state=saved;
 }
} catch {say("Local storage unavailable or invalid. Export each version before leaving.");}
const ids=["name","start","end","en","translation"];
// Versions saved before the second text was renamed keep their text.
const modern=v=>v&&v.translation===undefined&&typeof v.de==="string"?{...v,translation:v.de}:v;
const current=()=>Object.fromEntries(ids.map(k=>[k,el(k).value]));
function persist(){
 try {
  if(localStorage.getItem(key)!==snapshot){say("Another tab changed Studio. Export the current text and reload.");return false}
  const next=JSON.stringify(state);
  localStorage.setItem(key,next);snapshot=next;
 }
 catch {say("Storage unavailable. Export JSON before leaving.");return false}
 return true;
}
const templates=["word/quotation.docx","word/order-confirmation.docx","word/pro-forma.docx","reports/letter.pdf","shipping/sscc-203.zpl"];
function shelf(){
 el("shelf").replaceChildren();
 for(const path of [...templates].sort((a,b)=>Number(state.stars.includes(b))-Number(state.stars.includes(a)))){
  const a=document.createElement("a"),star=document.createElement("button");
  a.href="https://github.com/abap-documents/templates/blob/main/"+path;
  a.textContent=path.split("/")[1];
  star.textContent=state.stars.includes(path)?"★":"☆";
  star.setAttribute("aria-label","Toggle favorite "+a.textContent);
  star.onclick=()=>{state.stars=state.stars.includes(path)?state.stars.filter(x=>x!==path):[...state.stars,path];persist();shelf()};
  el("shelf").append(star," ",a,"   ");
 }
}
shelf();
const links=[...document.querySelectorAll("nav a")];
el("recent").append("Recently opened ");
for(const i of state.recent){
 const link=links[i]?.cloneNode(true);
 if(link){link.className="";link.querySelector("small")?.remove();el("recent").append(link,"  ")}
}
document.querySelectorAll("nav a,#recent a").forEach(a=>a.onclick=()=>{
 const i=links.findIndex(x=>x.href===a.href);
 state.recent=[i,...state.recent.filter(x=>x!==i)].slice(0,4);persist();
});
function check(){
 const x=current(),fields=s=>[...new Set(s.toUpperCase().match(/&[A-Z0-9_]+&/g)||[])].sort().join(", ");
 const translated=x.translation.trim();
 const match=!translated||fields(x.en)===fields(x.translation);
 const valid=x.name.trim()&&x.en.trim()&&(!x.start||!x.end||x.start<=x.end);
 el("fields").textContent=(match?"":"Placeholder mismatch · ")+"English "+fields(x.en)+(translated?"  /  Translation "+fields(x.translation):"");
 const latest=modern(state.versions.find(v=>v.name===x.name));
 const same=latest&&ids.every(k=>latest[k]===x[k]);
 el("save").disabled=!valid;
 el("review").disabled=!valid||!match||!same||latest.stage!=="Draft";
 el("approve").disabled=!valid||!match||!same||latest.stage!=="Review";
}
function historyList(){
 el("history").replaceChildren();
 const now=new Date();
 const today=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
 state.versions.forEach((v,i)=>{
  const validity=v.start>today?"Future":v.end&&v.end<today?"Expired":"Current dates";
  el("history").add(new Option(v.name+" · v"+(state.versions.length-i)+" · "+v.stage+" · "+validity,i));
 });
 check();
}
for(const [id,stage] of Object.entries({save:"Draft",review:"Review",approve:"Approved"})){
 el(id).onclick=()=>{

  state.versions.unshift({...current(),stage});
  if(!persist())state.versions.shift();else say(stage+" saved");
  historyList();
 };
}
// an editor on Windows may save text in the code page of Windows or in UTF-16
function decode(data){
 const [a,b]=new Uint8Array(data),mark=a===0xff&&b===0xfe?"utf-16le":a===0xfe&&b===0xff?"utf-16be":"";
 if(mark)return new TextDecoder(mark).decode(data);
 try{return new TextDecoder("utf-8",{fatal:true}).decode(data)}catch{return new TextDecoder("windows-1252").decode(data)}
}
function load(v){
 v=modern(v);
 if(!v||!ids.every(k=>typeof v[k]==="string"))return say("Select a valid version.");
 ids.forEach(k=>el(k).value=v[k]);check();
}
el("restore").onclick=()=>load(state.versions[el("history").value]);
el("append").onclick=()=>{
 const v=modern(state.versions[el("history").value]);
 if(v)for(const k of ["en","translation"])if(typeof v[k]==="string"&&v[k])el(k).value+="\n"+v[k];
 check();
};
el("file").onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 // without this, choosing the same file again fires no event
 e.target.value="";
 if(file.size>500000)return say("Choose a file up to 500 KB.");
 try{const t=decode(await file.arrayBuffer());if(file.name.endsWith(".txt")){el("en").value=t;check()}else load(JSON.parse(t))}
 catch{return say("Invalid file")}
};
el("clear").onclick=()=>{if(confirm("Erase saved Studio versions, favorites and recent tools?")){localStorage.removeItem(key);location.reload()}};
el("json").onclick=()=>download("translation.json",JSON.stringify(current(),null,2));
el("english").onclick=()=>download("en.txt",el("en").value);
el("translated").onclick=()=>download("translation.txt",el("translation").value);
ids.forEach(k=>el(k).oninput=check);
historyList();
