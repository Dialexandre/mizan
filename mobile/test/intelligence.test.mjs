import test from 'node:test';import assert from 'node:assert/strict';import {saveComparisonFeedback,readComparisonFeedback,clearComparisonFeedback} from '../../docs/mobile/comparison-feedback.mjs';import {evaluatePairs} from '../intelligence/evaluate.mjs';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
test('explicit feedback is local, bounded, excludes seller and postal data and is not training truth',()=>{const s=memory(),a={nome:'Phone 256GB',marca:'A',postal:'12345678',sellerId:'secret-like-id',reviews:[{text:'comment'}]};for(let i=0;i<205;i++)saveComparisonFeedback(a,a,'comparable',s);const data=readComparisonFeedback(s);assert.equal(data.length,200);assert.equal(data[0].reviewed,false);assert.equal(data[0].a.postal,undefined);assert.equal(data[0].a.sellerId,undefined);assert.equal(data[0].a.reviews,undefined);clearComparisonFeedback(s);assert.equal(readComparisonFeedback(s).length,0);});
test('offline evaluation refuses unreviewed data and never represents a trained model',()=>{const a={nome:'Celular Samsung Galaxy S24 256GB',marca:'Samsung'},b={nome:'Celular Motorola 256GB',marca:'Motorola'};assert.throws(()=>evaluatePairs([{a,b,expectedComparable:true}]),/reviewed/);const metrics=evaluatePairs([{a,b,expectedComparable:true,reviewed:true},{a,b:{nome:'Capa Galaxy S24'},expectedComparable:false,reviewed:true}]);assert.equal(metrics.modelTrained,false);assert.equal(metrics.candidatePrecision,1);assert.equal(metrics.falsePositiveCandidates,0);assert.equal(metrics.performanceEquivalenceClaimed,false);});

import {pairFeatures,trainPairModel,FEATURES} from '../intelligence/train.mjs';
test('training rejects insufficient, unreviewed and leaking examples; output never activates itself',()=>{
 assert.throws(()=>trainPairModel([]),/500/);
 const rows=Array.from({length:500},(_,i)=>{const group='family-'+Math.floor(i/20),a={nome:`Celular Família${group} Modelo${i} 256GB`},b={nome:(i%2?'Capa ':'Celular ')+`Outra${group} Modelo${i} 256GB`};return {a,b,group,reviewed:true,expectedComparable:i%2===0};});
 const model=trainPairModel(rows);assert.equal(model.modelTrained,true);assert.equal(model.productionEnabled,false);assert.equal(model.performanceEquivalenceClaimed,false);assert.equal(model.weights.length,FEATURES.length);assert.ok(model.weights.every(Number.isFinite));assert.equal(model.counts.records,500);
 assert.throws(()=>trainPairModel(rows.map((r,i)=>i? r:{...r,reviewed:false})),/reviewed/);
 assert.throws(()=>trainPairModel(rows.map((r,i)=>i===22?{...r,a:rows[0].a}:r)),/crosses_family/);
 const x=pairFeatures({nome:'Celular Samsung 256GB'},{nome:'Celular Motorola 256GB'});assert.equal(x[3],1);assert.ok(x[5]>0);
});
