// All amounts use minor units. Quantities use thousandths. Each stream has one currency.
export function replay(events){
 const docs=new Map(),edges=[];
 let advances=0;
 const get=id=>{if(!docs.has(id))throw Error('Unknown source '+id);return docs.get(id)};
 const check=(v,limit)=>{if(!Number.isSafeInteger(v)||v<=0||v>limit)throw Error('Invalid or excessive allocation')};
 for(const e of events){
  if(typeof e.id!=='string'||!/^[A-Za-z0-9._-]{1,48}$/.test(e.id)||docs.has(e.id))throw Error('Use a unique document ID');
  const doc={...e,lines:new Map(),due:0,credited:0,paid:0};
  const link=id=>{edges.push([id,e.id]);return get(id)};
  if(['ORDER','DELIVERY','INVOICE','FINAL','RETURN'].includes(e.kind)){
   if(!e.lines?.length)throw Error('Select at least one line');
   for(const line of e.lines){
    // an imported file may number its lines
    const {source,qty}=line,key=line.key==null?'':String(line.key);
    if(!key||doc.lines.has(key))throw Error('Use distinct line IDs');
    let value=line.value;
    if(e.kind==='ORDER'){
     check(qty,1e12);
     // an item free of charge has the value zero
     if(value!==0)check(value,1e13);
    }else{
     const parent=link(source),from=parent.lines.get(String(line.position));
     if(!from||parent.kind!==({DELIVERY:'ORDER',INVOICE:'DELIVERY',FINAL:'DELIVERY',RETURN:'DELIVERY'})[e.kind])throw Error('Wrong source line');
     const returned=e.kind==='RETURN';
     const used=returned?from.returned:from.used;
     check(qty,from.qty-used);
     const share=n=>Number((BigInt(n)*BigInt(from.value)+BigInt(Math.floor(from.qty/2)))/BigInt(from.qty));
     value=share(used+qty)-share(used);
     if(returned)from.returned+=qty;else from.used+=qty;
    }
    doc.lines.set(key,{...line,value,used:0,returned:0});
    if(['INVOICE','FINAL'].includes(e.kind))doc.due+=value;
   }
   if(e.kind==='FINAL'){
    const applied=Math.min(advances,doc.due);doc.due-=applied;advances-=applied;doc.applied=applied;
   }
  }else if(e.kind==='ADVANCE'){
   check(e.amount,1e13);advances+=e.amount;
  }else{
   const base=link(e.source);
   if(!['INVOICE','FINAL','DEBIT'].includes(base.kind))throw Error('Select an invoice');
   if(e.kind==='DEBIT'){check(e.amount,1e13);doc.due=e.amount}
   else if(['PAYMENT','CREDIT','CANCEL','CORRECTION'].includes(e.kind)){
    check(e.amount,base.due);
    base.due-=e.amount;
    if(e.kind==='PAYMENT')base.paid+=e.amount;else base.credited+=e.amount;
   }else if(!['REMINDER','STATEMENT'].includes(e.kind))throw Error('Unsupported transaction');
  }
  docs.set(e.id,doc);
 }
 const rows=[...docs.values()];
 return {rows,edges,advances,due:rows.reduce((s,d)=>s+d.due,0)};
}
