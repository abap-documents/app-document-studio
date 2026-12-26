import {Buffer} from "buffer";
import * as runtime from "@business/node_modules/@abaplint/runtime/build/src/index.js";
globalThis.Buffer=Buffer;
globalThis.abap=new runtime.ABAP();
await import("@business/node/output/init.mjs");
const text=v=>new abap.types.String().set(String(v));
export async function make(x){
 const api=abap.Classes.ZABAPDOC_CL_ADOC_BUSINESS;
 const inv=await abap.Classes.ZABAPDOC_CL_ADOC_EINV_DEMO.invoice(),d=inv.get();
 const adjustment=d.t_allowance_charge.array()[0].clone();
 d.t_allowance_charge.clear();
 d.seller.get().name.set(x.seller);
 d.buyer.get().name.set(x.buyer);
 d.number.set(x.number);
 d.payment.get().remittance.set(['REMINDER','DUNNING'].includes(x.kind)&&x.previousInvoice||x.number);
 for(const [field,value] of [['issue_date',x.issued],['due_date',x.due]])if(value)d[field].set(value.replaceAll('-',''));
 if(x.issued)d.delivery.get().date.set(x.issued.replaceAll('-',''));
 d.order_ref.set(x.buyerOrder??x.reference??'');
 d.sales_order_ref.set(x.salesOrder||'');
 d.despatch_advice_ref.set(x.shipment||'');
 d.t_preceding.clear();
 d.totals.get().rounding.set((x.rounding||0)/100);
 if(x.previousInvoice){
  const prev=d.t_preceding.getRowType().clone();
  prev.get().number.set(x.previousInvoice);
  d.t_preceding.append(prev);
 }
 if(x.address)d.buyer.get().address.get().line1.set(x.address);
 if(x.terms)d.payment.get().terms.set(x.terms);
 d.totals.get().paid.set((x.received||0)/100);
 d.currency.set(x.currency||'EUR');
 const row=d.t_line.array()[0].clone();d.t_line.clear();
 x.items.forEach(([name,quantity,price,vat=19,unit='C62'],i)=>{
   const r=row.clone(),v=r.get();
   v.id.set(String(i+1));v.name.set(name);v.description.clear();v.seller_item_id.set('P'+(i+1));
   v.quantity.set(quantity);v.net_price.set(price);v.unit.set(unit);
   v.vat_rate.set(vat);v.vat_category.set(vat?'S':'Z');
   d.t_line.append(r);
 });
 if(Number(x.adjustment)){
   const a=adjustment.get(),rate=x.items[0][3]??19;
   a.percent.clear();a.base_amount.clear();a.amount.set(Math.abs(Number(x.adjustment)));
   a.charge.set(Number(x.adjustment)>0?'X':'');a.reason.set(Number(x.adjustment)>0?'Freight':'Discount');
   a.reason_code.set(Number(x.adjustment)>0?'FC':'95');a.vat_rate.set(rate);a.vat_category.set(rate?'S':'Z');
   d.t_allowance_charge.append(adjustment);
 }
 const doc=await api.from_invoice({invoice:inv});
 doc.get().reference.set(x.reference||"");
 doc.get().kind.set(x.kind||'INVOICE');
 const args={doc,base:inv};
 if(x.brand){
   const b=await abap.Classes.ZABAPDOC_CL_ADOC_BRAND.theme({name:text(x.brand.name)});
   for(const k of ['primary','accent','font','header','footer','margin','size','table_style'])b.get()[k].set(x.brand[k]);
   args.brand=b;
 }
 const files=await api.compose(args),f=files.get();
 if(f.xml.get()){
   const issues=await api.verify({files});
   if(issues.array().some(r=>r.get().severity.get()==='E'))throw Error('XML reconciliation failed');
 }
 const output={};
 for(const [key,ext] of Object.entries({xml:'xml',pdf:'pdf',word:'docx',html:'html',svg:'svg',zpl:'zpl'})){
   const data=f[key].get();
   if(data)output[ext]=['xml','pdf','word'].includes(key)?Buffer.from(data,'hex'):data;
 }
 if(x.brand&&output.html){
   const b=x.brand,esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
   output.html='<style>body{font:'+b.size+'pt '+b.font+';margin:'+b.margin+'mm;border-top:5px solid '+b.primary+'}h2{color:'+b.accent+'}'+(b.table_style==='striped'?'tr:nth-child(even){background:#eff4f7}':'')+'</style>'+(b.logo?'<img alt="" style="max-width:180px" src="'+b.logo+'">':'')+'<h2>'+esc(b.header)+'</h2>'+output.html+'<footer>'+esc(b.footer)+'</footer>';
 }
 Object.defineProperty(output,'due',{value:f.invoice.get().totals.get().due.get()});
 return output;
}
