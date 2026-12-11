import {productFacts} from './comparison.mjs';
const KEY='mizan:comparison-feedback:v1';
const clean=item=>({nome:String(item.nome||'').slice(0,240),marca:String(item.marca||'').slice(0,80),gtin:String(item.gtin||'').slice(0,20),facts:Object.fromEntries(Object.entries(productFacts(item).facts).map(([key,fact])=>[key,fact.value]))});
export function readComparisonFeedback(storage=globalThis.localStorage){try{const data=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(data)?data.slice(-200):[];}catch{return [];}}
export function saveComparisonFeedback(a,b,label,storage=globalThis.localStorage){if(!['same_item','comparable','not_comparable'].includes(label))throw Error('invalid_feedback');const entry={version:1,at:new Date().toISOString(),a:clean(a),b:clean(b),label,reviewed:false,origin:'explicit_user_feedback'};storage.setItem(KEY,JSON.stringify([...readComparisonFeedback(storage),entry].slice(-200)));return entry;}
export function clearComparisonFeedback(storage=globalThis.localStorage){storage.removeItem(KEY);}
