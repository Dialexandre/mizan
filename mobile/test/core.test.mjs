import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, searchCost, productKey } from '../core.mjs';
import { trend } from '../../docs/mobile/trend.mjs';
import { readEvents } from '../engine.mjs';

test('quota is isolated, atomic, and a failed request is refunded only once', () => {
  const db=new Store(), a=db.createProfile(),b=db.createProfile();
  assert.equal(db.auth(a.token).id,a.id);assert.equal(db.auth('wrong'),undefined);
  db.reserve(a.id,'request_123','mouse + teclado');assert.equal(db.wallet(a.id).available,3);assert.equal(db.wallet(b.id).available,5);
  assert.throws(()=>db.reserve(a.id,'request_123','mouse + teclado'),/already_used/);assert.equal(db.wallet(a.id).available,3);
  db.settle(a.id,'request_123',false);db.settle(a.id,'request_123',false);assert.equal(db.wallet(a.id).available,5);
  db.reserve(a.id,'request_456','a,b,c,d,e');assert.throws(()=>db.reserve(a.id,'request_789','mouse'),/insufficient_credits/);
  assert.equal(searchCost(' a + b, c '),3);
});
test('refund across midnight applies to the day of the reservation',()=>{
  let now=Date.parse('2026-12-10T23:59:00Z');const db=new Store(':memory:',()=>now),p=db.createProfile();
  db.reserve(p.id,'request_old','mouse');now+=120000;db.reserve(p.id,'request_new','mouse');db.settle(p.id,'request_old',false);
  assert.equal(db.wallet(p.id).available,4);db.recoverReservations();assert.equal(db.wallet(p.id).available,5);
});
test('watch targets, schedules and profile ownership are enforced',()=>{
  const db=new Store(),a=db.createProfile(),b=db.createProfile();
  assert.throws(()=>db.addWatch(a.id,{query:'fone',target:-1}),/invalid_target/);
  assert.throws(()=>db.addWatch(a.id,{query:'fone',hours:1}),/invalid_schedule/);
  const w=db.addWatch(a.id,{query:'JBL Tune 780NC',target:600});
  assert.throws(()=>db.addWatch(a.id,{query:'jbl tune 780nc'}),/watch_exists/);
  assert.throws(()=>db.removeWatch(b.id,w.id),/not_found/);assert.equal(db.watches(a.id).length,1);
});
test('alerts compare exact variants, respect targets and suppress notification floods',()=>{
  let now=Date.parse('2026-12-10T12:00:00Z');const db=new Store(':memory:',()=>now),p=db.createProfile();
  const w=db.addWatch(p.id,{query:'cafeteira',target:300});
  const offer=(nome,preco)=>({nome,preco,loja:'Loja de teste',url:'https://example.com/product'});
  assert.equal(db.observe(w,offer('Cafeteira 127V',500)),null);now+=864e5;
  assert.equal(db.observe(w,offer('Cafeteira 220V',350)),null);now+=864e5;
  const alert=db.observe(w,offer('Cafeteira 220V',290));assert.equal(alert.price,290);now+=1000;
  assert.equal(db.observe(w,offer('Cafeteira 220V',250)),null);
  assert.notEqual(productKey(offer('Fone 128GB',100)),productKey(offer('Fone 256GB',100)));
  assert.equal(db.alerts(p.id).length,1);db.purge(p.id);assert.equal(db.auth(p.token),undefined);assert.equal(db.alerts(p.id).length,0);
});
test('trends require history across days, reject stale/volatile data, and label uncertainty',()=>{
  const start=Date.parse('2026-11-01'),now=start+15*864e5;
  const points=Array.from({length:8},(_,i)=>({at:start+i*2*864e5,price:500-i*4,currency:'BRL'}));
  const result=trend(points,now);assert.equal(result.status,'indicative');assert.equal(result.forecast.length,7);assert.equal(result.direction,'down');assert.equal(result.calibrated,false);
  assert.ok(result.forecast.every((p)=>p.low<p.estimate&&p.estimate<p.high));
  assert.equal(trend(points.slice(0,3),now).status,'insufficient_history');
  assert.equal(trend(Array.from({length:40},(_,i)=>({...points[0],at:start+i*1000})),now).status,'insufficient_history');
  assert.equal(trend(points,now+7*864e5).status,'stale_history');
  assert.equal(trend(points.map((p,i)=>({...p,price:i%2?20:900})),now).status,'unstable_history');
  assert.equal(trend(points.map((p)=>({...p,currency:'USD'})),now).status,'insufficient_history');
});
test('SSE parser handles UTF-8 and event separators split across arbitrary chunks',async()=>{
  const bytes=new TextEncoder().encode('event: loja\r\ndata: {"nome":"Época"}\r\n\r\nevent: fim\r\ndata: {"ofertas":1}\r\n\r\n');
  const body=(async function*(){for(let i=0;i<bytes.length;i++)yield bytes.slice(i,i+1);})();const events=[];
  await readEvents(body,(event,data)=>events.push({event,data}));assert.deepEqual(events,[{event:'loja',data:{nome:'Época'}},{event:'fim',data:{ofertas:1}}]);
});
