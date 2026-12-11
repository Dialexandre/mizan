import {PRODUCT_RULES as R} from './product-rules.mjs';
const patterns=new Map(),compiled=pattern=>{if(!patterns.has(pattern))patterns.set(pattern,new RegExp(pattern));return patterns.get(pattern);};
const test=(pattern,text)=>compiled(pattern).test(text);
const replacements=R.replacements.map(([p,r])=>[new RegExp(p,'g'),r]);
export function productText(value){let n=String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();n=n.replace(new RegExp(R.units,'g'),(match,prefix,amount,unit)=>{const value=Number(amount.replace(',','.'));return value>0&&value<=1000000?prefix+Math.round(value*1000)+(/^(kg|quilo)/.test(unit)?'g':'ml'):match;});for(const [pattern,replacement]of replacements)n=n.replace(pattern,replacement);return n.replace(/[^a-z0-9]+/g,' ').trim();}
const category=(patterns,text)=>patterns.find(([,pattern])=>test(pattern,text))?.[0]||null;
export function describeIntent(query){const text=productText(query);return {text,accessory:category(R.accessories,text),kind:category(R.kinds,text),model:test(R.model,text),used:test(R.used,text)};}
export function productMismatch(title,query,{includeUsed=false}={}){
 const q=describeIntent(query),n=productText(title);if(!q.text||!n)return 'empty';
 if(!test(R.bundle,q.text)&&test(R.bundle,n))return 'bundle';
 const accessory=category(R.accessories,n);
 if(q.accessory?accessory!==q.accessory:!!accessory)return 'accessory';
 if(q.used&&!test(R.used,n))return 'condition_requested';
 if(!includeUsed&&!q.used&&test(R.used,n))return 'condition';
 if(q.kind&&!q.accessory){const kind=category(R.kinds,n);if(kind!==q.kind)return 'kind';if(q.kind==='phone'&&!test(R.phoneEvidence,n))return 'unconfirmed_phone';}
 if(q.kind==='phone'&&q.text.split(' ').includes('android')&&!test(R.androidEvidence,n))return 'platform';
 const words=q.text.split(' ').filter(w=>w.length>0&&!test(R.stop,w)&&!(q.used&&test(R.conditionStop,w))),tokens=new Set(n.split(' '));
 if(!words.length||!words.every(w=>tokens.has(w)||(R.genericTokens[q.kind]||[]).includes(w)))return 'model_or_spec';
 if(q.model&&R.variants.some(v=>tokens.has(v)&&!q.text.split(' ').includes(v)))return 'variant';
 if(!q.accessory&&!test(R.compatibility,q.text)){const m=compiled(R.compatibility).exec(n);if(m&&m.index>2){const tail=new Set(n.slice(m.index+m[0].length).trim().split(' '));if(words.every(w=>tail.has(w)))return 'compatible_accessory';}}
 return null;
}
export const productMatches=(title,query,options)=>productMismatch(title,query,options)===null;
const LABELS={pt:{powerbank:'Power bank',phone:'Celular',case:'Capa ou capinha',screen:'Película',charger:'Carregador',cable:'Cabo ou adaptador',stand:'Suporte',strap:'Pulseira',part:'Peça de reposição',refill:'Refil',headphones:'Fone de ouvido',tablet:'Tablet',watch:'Relógio'},en:{powerbank:'Power bank',phone:'Phone',case:'Phone case',screen:'Screen protector',charger:'Charger',cable:'Cable or adapter',stand:'Stand',strap:'Strap',part:'Replacement part',refill:'Refill',headphones:'Headphones',tablet:'Tablet',watch:'Watch'}};
export function intentLabel(query,lang='pt'){const q=describeIntent(query);return LABELS[lang==='en'?'en':'pt'][q.accessory||q.kind]||'';}
