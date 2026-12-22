import {Buffer} from "buffer";
import * as runtime from "@business/node_modules/@abaplint/runtime/build/src/index.js";
globalThis.Buffer=Buffer;
globalThis.abap=new runtime.ABAP();
await import("@business/node/output/init.mjs");
export async function make(x){
 const inv=await abap.Classes.ZABAPDOC_CL_ADOC_EINV_DEMO.invoice(),d=inv.get();
 d.t_allowance_charge.clear();
 d.seller.get().name.set(x.seller);
 d.buyer.get().name.set(x.buyer);
 d.number.set(x.number);
 d.payment.get().remittance.set(x.number);
 const row=d.t_line.array()[0].clone();
 d.t_line.clear();
 x.items.forEach(([name,quantity,price],i)=>{
   const r=row.clone(),v=r.get();
   v.id.set(String(i+1));v.name.set(name);v.description.clear();v.seller_item_id.set('P'+(i+1));
   v.quantity.set(quantity);v.net_price.set(price);
   d.t_line.append(r);
 });
 const f=(await abap.Classes.ZABAPDOC_CL_ADOC_BUSINESS.render({invoice:inv})).get();
 const bytes=k=>Buffer.from(f[k].get(),"hex");
 return {xml:bytes("xml"),pdf:bytes("pdf"),docx:bytes("word"),html:f.html.get(),svg:f.svg.get(),zpl:f.zpl.get()};
}
