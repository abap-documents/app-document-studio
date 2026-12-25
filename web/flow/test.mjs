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
assert.throws(()=>replay([...log,{id:'X',kind:'INVOICE',lines:[line('B',1)]}]));
assert.throws(()=>replay([...log,{id:'X',kind:'PAYMENT',source:'I',amount:999}]));
