import {replay} from './flow.mjs';
import assert from 'node:assert/strict';
const line=(source,qty,key='1')=>({key,position:'1',source,qty});
const log=[{id:'O',kind:'ORDER',lines:[{key:'1',qty:3000,value:100}]},
 {id:'A',kind:'DELIVERY',lines:[line('O',2000)]},{id:'B',kind:'DELIVERY',lines:[line('O',1000)]},
 {id:'I',kind:'INVOICE',lines:[line('A',1000)]},
 {id:'P',kind:'ADVANCE',amount:10},
 {id:'F',kind:'FINAL',lines:[line('A',1000),line('B',1000,'2')]},
 {id:'R',kind:'RETURN',lines:[line('B',1000)]},
 {id:'C',kind:'CREDIT',source:'F',amount:22},
 {id:'M',kind:'PAYMENT',source:'I',amount:10}];
assert.equal(replay(log).due,58);
assert.throws(()=>replay([...log,log[0]]));
// The pattern of a document ID also matches the words undefined and null.
for(const id of [undefined,null])assert.throws(()=>replay([{...log[0],id}]),/unique document ID/);
assert.throws(()=>replay([...log,{id:'X',kind:'INVOICE',lines:[line('B',1)]}]));
assert.throws(()=>replay([...log,{id:'X',kind:'PAYMENT',source:'I',amount:999}]));
// An item free of charge is delivered and billed with the others.
const free=replay([{id:'O',kind:'ORDER',lines:[{key:'1',qty:3000,value:100},{key:'2',qty:1000,value:0}]},
 {id:'D',kind:'DELIVERY',lines:[line('O',3000),{...line('O',1000,'2'),position:'2'}]},
 {id:'I',kind:'INVOICE',lines:[line('D',3000),{...line('D',1000,'2'),position:'2'}]}]);
assert.equal(free.due,100);assert.equal(free.rows[2].lines.get('2').value,0);
assert.throws(()=>replay([{id:'O',kind:'ORDER',lines:[{key:'1',qty:1000,value:-1}]}]));
// an imported file may number its lines
assert.equal(replay([{id:'O',kind:'ORDER',lines:[{key:1,qty:1000,value:100}]},{id:'D',kind:'DELIVERY',lines:[{source:'O',key:1,position:1,qty:1000}]}]).rows[1].lines.get('1').value,100);
