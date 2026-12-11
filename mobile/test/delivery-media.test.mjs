import test from 'node:test';
import assert from 'node:assert/strict';
import {bestDelivery,sortByDeliveredPrice,quoteOffers} from '../../docs/mobile/delivery.mjs';
import {productPhotos,bindProductPhotos} from '../../docs/mobile/offer-media.mjs';
const postal='01310100';
const item=(id,price)=>({sku:id,sellerId:'seller',storeId:'store',preco:price});
const quoted=(i,price,estimate='2bd')=>({...i,shippingEvidence:{postal,sku:i.sku,sellerId:i.sellerId,storeId:i.storeId,checkedAt:new Date().toISOString(),options:[{price,estimate}]}});
test('delivered total uses only fresh quotes bound to the exact offer and postal code',()=>{
 const cheap=quoted(item('a',90),40),good=quoted(item('b',110),5),missing=item('c',1);
 assert.equal(bestDelivery(good,postal).total,115);
 assert.deepEqual(sortByDeliveredPrice([cheap,missing,good],postal).map(i=>i.sku),['b','a','c']);
 assert.equal(bestDelivery(good,'22222222'),null);
 assert.equal(bestDelivery({...good,sellerId:'different'},postal),null);
 assert.equal(bestDelivery(quoted(item('d',50),-1),postal),null);
 assert.equal(bestDelivery(quoted(item('e',50),1,'unknown'),postal),null);
});
test('batch delivery limits traffic to three requests and does not store canceled responses',async()=>{
 let active=0,max=0,calls=0;const items=Array.from({length:20},(_,i)=>item(String(i),100));
 const result=await quoteOffers(items,postal,async()=>{calls++;max=Math.max(max,++active);await new Promise(r=>setTimeout(r,2));active--;return {checkedAt:new Date().toISOString(),options:[{price:5,estimate:'2bd'}]};});
 assert.equal(calls,12);assert.equal(result.done,12);assert.equal(max,3);assert.ok(bestDelivery(items[0],postal));assert.equal(items[12].shippingEvidence,undefined);
 let current=true;const canceled=[item('canceled',100)];await quoteOffers(canceled,postal,async()=>{current=false;return {options:[]};},{isCurrent:()=>current});assert.equal(canceled[0].shippingEvidence,undefined);
 await assert.rejects(quoteOffers([], 'bad',async()=>({})),/invalid_postal/);
});
test('batch failures do not turn into free shipping',async()=>{const items=[item('a',20)];const r=await quoteOffers(items,postal,async()=>{throw Error('offline');});assert.equal(r.failed,1);assert.equal(bestDelivery(items[0],postal),null);});
test('photo recovery only tries safe distinct photos supplied for that SKU',()=>{
 const i={imagem:'https://shop.test/a.jpg',imagens:['http://bad.test/x','https://user:secret@shop.test/b','https://shop.test/a.jpg','https://shop.test/b.jpg']};
 assert.deepEqual(productPhotos(i),['https://shop.test/a.jpg','https://shop.test/b.jpg']);
 const missing={hidden:true};const image={dataset:{photo:'0'},hidden:false,parentElement:{querySelector:()=>missing}};
 bindProductPhotos({querySelectorAll:()=>[image]},[i]);image.onerror();assert.equal(image.src,'https://shop.test/b.jpg');image.onerror();assert.equal(image.hidden,true);assert.equal(missing.hidden,false);
});

import {suggestions} from '../../docs/mobile/search.mjs';
test('autocomplete tolerates a one-letter typo without suggesting phones for a case request',()=>{assert.ok(suggestions('galxy s24').some(s=>s.includes('Galaxy S24')));assert.ok(suggestions('capinha galaxy s24').every(s=>/capinha|capa/i.test(s)));assert.ok(suggestions('davinis').some(s=>s.includes('Davines')));});
