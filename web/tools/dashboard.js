(()=>{
 const input=document.getElementById('projectSearch'),root=document.getElementById('projects');
 function list(){
  root.replaceChildren();
  let stars,saved;
  try{
   stars=new Set(JSON.parse(localStorage.getItem('adoc.stars')||'[]'));
   saved=JSON.parse(localStorage.getItem('adoc.orders.1')||'[]');
   if(!Array.isArray(saved)||saved.some(x=>!x))throw Error();
  }catch{root.textContent='Saved projects cannot be read from this browser.';return}
  for(const x of saved.filter(x=>[x.name,x.number,x.buyer].join(' ').toLowerCase().includes(input.value.toLowerCase())).sort((a,b)=>Number(stars.has(b.time))-Number(stars.has(a.time))).slice(0,40)){
   const a=document.createElement('a'),b=document.createElement('button'),row=document.createElement('p');
   a.textContent=[x.name,x.number,x.buyer,x.time].join(' · ');a.href='projects.html?revision='+encodeURIComponent(x.time);
   b.textContent=stars.has(x.time)?'★':'☆';b.setAttribute('aria-label','Favorite '+x.number);b.setAttribute('aria-pressed',String(stars.has(x.time)));
   b.onclick=()=>{if(!stars.delete(x.time))stars.add(x.time);localStorage.setItem('adoc.stars',JSON.stringify([...stars]));list()};
   row.append(b,a);root.append(row);
  }
  if(!root.childElementCount)root.textContent='No matching revisions. Save a project to see it here.';
 }
 input.oninput=list;list();
})();
