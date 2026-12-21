import {QUERY_RULES as Q} from './query-rules.mjs';
import {PRODUCT_RULES as R} from './product-rules.mjs';
const patterns=new Map(),compiled=pattern=>{if(!patterns.has(pattern))patterns.set(pattern,new RegExp(pattern));return patterns.get(pattern);};
const test=(pattern,text)=>compiled(pattern).test(text);
const replacements=R.replacements.map(([p,r])=>[new RegExp(p,'g'),r]);
export function productText(value){let n=String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();n=n.replace(new RegExp(R.units,'g'),(match,prefix,amount,unit)=>{const value=Number(amount.replace(',','.'));return value>0&&value<=1000000?prefix+Math.round(value*1000)+(/^(kg|quilo)/.test(unit)?'g':'ml'):match;});for(const [pattern,replacement]of replacements)n=n.replace(pattern,replacement);return n.replace(/[^a-z0-9]+/g,' ').trim();}
// Query controls are parsed before product matching; titles never receive typo correction.
const queryPlans=new Map();
export function parseSearchQuery(query){const key=String(query||'').slice(0,500);if(queryPlans.has(key))return queryPlans.get(key);const plan=parseQuery(key);Object.freeze(plan.exclusions);Object.freeze(plan.alternatives);Object.freeze(plan);if(queryPlans.size>=256)queryPlans.delete(queryPlans.keys().next().value);queryPlans.set(key,plan);return plan;}
function parseQuery(query){
 let raw=String(query||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().slice(0,500),minPrice=null,maxPrice=null,sort='',exclusions=[];
 raw=raw.replace(new RegExp(Q.greeting),' ').replace(new RegExp(Q.courtesy+'|'+Q.filler,'g'),' ');
 for(const [p,r] of Q.aliases)raw=raw.replace(new RegExp(p,'g'),r);
 const amount=s=>{const n=s.replace(/[.,](?=\d{3}(?:[.,]|$))/g,'').replace(',','.');const v=Number(n);return Number.isFinite(v)&&v>=0&&v<=1e9?v:null;};
 raw=raw.replace(new RegExp(Q.rangePrefix+Q.money+'\\s*(?:e|a|and|to)\\s*'+Q.money,'g'),(_,a,b)=>{minPrice=amount(a);maxPrice=amount(b);return ' ';});
 raw=raw.replace(new RegExp(Q.maxPrefix+Q.money,'g'),(_,a)=>{const v=amount(a);if(v!==null)maxPrice=maxPrice===null?v:Math.min(v,maxPrice);return ' ';});
 raw=raw.replace(new RegExp(Q.minPrefix+Q.money,'g'),(_,a)=>{const v=amount(a);if(v!==null)minPrice=minPrice===null?v:Math.max(v,minPrice);return ' ';});
 // Wireless is a positive product attribute, not an instruction to exclude all wires.
 raw=raw.replace(/\bsem fio\b/g,'wireless');
 const noAds=test(Q.noAds,raw),trustRequested=test(Q.trust,raw),sealed=test(Q.sealed,raw);raw=raw.replace(new RegExp(Q.noAds+'|'+Q.trust,'g'),' ');
 raw=raw.replace(new RegExp(Q.exclude,'g'),(_,v)=>{exclusions.push(...v.split(/\s+(?:e|nem|ou|and|or)\s+|,/).map(productText).filter(Boolean));return ' ';});
 let condition='all';if(new RegExp(Q.anyCondition).test(raw))raw=raw.replace(new RegExp(Q.anyCondition,'g'),' ');
 else if(new RegExp(Q.usedCondition).test(raw))condition='used';else if(new RegExp(Q.newCondition).test(raw)||sealed){condition='new';raw=raw.replace(new RegExp(Q.sealed+'|'+Q.newCondition,'g'),' ');}
 if(new RegExp(Q.cheapest).test(raw))sort='price';else if(new RegExp(Q.best).test(raw))sort='evidence';
 raw=raw.replace(new RegExp(Q.cheapest+'|'+Q.best+'|'+Q.filler,'g'),' ');
 const text=productText(raw),alternatives=text.split(/\s+(?:ou|or)\s+/).filter(Boolean);
 return {noAds,trustRequested,sealed,text,minPrice,maxPrice,condition,sort,exclusions,alternatives:alternatives.length>1?alternatives:[],invalidBudget:minPrice!==null&&maxPrice!==null&&minPrice>maxPrice};
}
const category=(patterns,text)=>patterns.find(([,pattern])=>test(pattern,text))?.[0]||null;
const accessoryCategory=text=>{const m=compiled(R.compatibility).exec(text);return (m?category(R.accessories,text.slice(0,m.index)):null)||category(R.accessories,text);};
export function describeIntent(query){const plan=parseSearchQuery(query),text=plan.text;return {...plan,text,accessory:accessoryCategory(text),kind:category(R.kinds,text),model:test(R.model,text),used:test(R.used,text)};}
export function productMismatch(title,query,{includeUsed=false}={}){
 const q=describeIntent(query),n=productText(title);if(!q.text||!n)return 'empty';if(q.sealed&&!test(Q.sealed,n))return 'seal_not_declared';if(q.invalidBudget||q.alternatives.length)return 'ambiguous_query';if(q.exclusions.some(e=>(' '+n+' ').includes(' '+e+' ')))return 'excluded';if(q.condition==='new'&&(!test(Q.newCondition,n)||test(Q.usedCondition,n)))return 'condition_requested';
 if(!test(R.bundle,q.text)&&test(R.bundle,n))return 'bundle';
 const accessory=accessoryCategory(n);
 if(q.accessory?accessory!==q.accessory:!!accessory)return 'accessory';
 if(q.used&&!test(R.used,n))return 'condition_requested';
 if(!includeUsed&&!q.used&&test(R.used,n))return 'condition';
 if(q.kind&&!q.accessory){const kind=category(R.kinds,n);if(kind!==q.kind&&!(q.kind==='computer'&&kind==='laptop'))return 'kind';if(q.kind==='phone'&&!test(R.phoneEvidence,n))return 'unconfirmed_phone';}
 if(q.kind==='phone'&&q.text.split(' ').includes('android')&&!test(R.androidEvidence,n))return 'platform';
 const words=q.text.split(' ').filter(w=>w.length>0&&!test(R.stop,w)&&!(q.used&&test(R.conditionStop,w))),tokens=new Set(n.split(' '));
 if(!words.length||!words.every(w=>tokens.has(w)||(R.genericTokens[q.kind]||[]).includes(w)))return 'model_or_spec';
 if(q.model&&R.variants.some(v=>tokens.has(v)&&!q.text.split(' ').includes(v)))return 'variant';
 if(!q.accessory&&!test(R.compatibility,q.text)){const m=compiled(R.compatibility).exec(n);if(m&&m.index>2){const tail=new Set(n.slice(m.index+m[0].length).trim().split(' '));if(words.every(w=>tail.has(w)||(R.genericTokens[q.kind]||[]).includes(w)))return 'compatible_accessory';}}
 return null;
}
export const productMatches=(title,query,options)=>productMismatch(title,query,options)===null;
const LABELS={pt:{powerbank:'Power bank',phone:'Celular',case:'Capa ou capinha',screen:'Película',charger:'Carregador',cable:'Cabo ou adaptador',stand:'Suporte',strap:'Pulseira',part:'Peça de reposição',refill:'Refil',headphones:'Fone de ouvido',tablet:'Tablet',watch:'Relógio'},en:{powerbank:'Power bank',phone:'Phone',case:'Phone case',screen:'Screen protector',charger:'Charger',cable:'Cable or adapter',stand:'Stand',strap:'Strap',part:'Replacement part',refill:'Refill',headphones:'Headphones',tablet:'Tablet',watch:'Watch'}};
export function intentLabel(query,lang='pt'){const q=describeIntent(query);return LABELS[lang==='en'?'en':'pt'][q.accessory||q.kind]||'';}
