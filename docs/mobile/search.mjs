import {reportedPrice,purchasablePrice} from './offer-price.mjs';
import {diversifyPhoneOffers} from './phone-models.mjs';
import { productMatches, productText, describeIntent } from './product-match.mjs';
const normalize=(s)=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const BEAUTY=['Beauty of Joseon','Anua','SKIN1004','COSRX','Round Lab','Medicube','Davines OI Oil 135ml','Davines OI Shampoo 280ml','Davines MOMO Shampoo 250ml','Kérastase Elixir Ultime 75ml','Kérastase Nutritive','Redken Acidic Bonding Concentrate','Wella Professionals Fusion','Truss Uso Obrigatório','Olaplex No.3','Joico K-Pak','La Roche-Posay Anthelios','CeraVe hidratante','Bioderma Sensibio','Dior Sauvage','Lancôme La Vie Est Belle','Shiseido protetor solar'];
const PRODUCTS=['Samsung Galaxy S24 256GB','Samsung Galaxy S24 Ultra 256GB','Samsung Galaxy A55 256GB','Motorola Edge 50 256GB','Apple iPhone 15 128GB','JBL Tune 770NC','Sony WH-1000XM5','Air Fryer Philips Walita','Cafeteira Oster','Power bank 10000mAh','Power bank 20000mAh','Carregador portátil USB-C','Samsung Galaxy S25 256GB','Samsung Galaxy A56 256GB','Capinha Samsung Galaxy S24','Capinha Samsung Galaxy S25'];
const CATALOG={pt:[...BEAUTY,...PRODUCTS,'protetor solar facial','sérum vitamina C','máscara capilar','shampoo profissional','fone bluetooth','cafeteira','ração'],en:[...BEAUTY,...PRODUCTS,'facial sunscreen','vitamin C serum','hair mask','professional shampoo','bluetooth headphones','coffee maker','pet food']};
export function safeHttps(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
function nearToken(a,b){if(a===b||b.includes(a))return true;if(a.length<4||b.length<4||Math.abs(a.length-b.length)>1)return false;let previous=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,previous[j]+1,previous[j-1]+Number(a[i-1]!==b[j-1]));previous=row;}return previous[b.length]<=1;}
export function suggestions(query,history=[],lang='pt'){
 const q=productText(query);if(q.length<2)return [];
 const words=q.split(' '),seen=new Set(),intent=describeIntent(query);
 return [...history.map(h=>h.termo),...(CATALOG[lang]||CATALOG.pt)].filter(Boolean).filter(s=>{const n=productText(s),candidate=describeIntent(s);if(intent.accessory!==candidate.accessory||(intent.kind&&candidate.kind!==intent.kind))return false;if(seen.has(n)||!words.every(w=>n.split(' ').some(token=>nearToken(w,token))))return false;seen.add(n);return true;}).sort((a,b)=>Number(productText(b).startsWith(q))-Number(productText(a).startsWith(q))).slice(0,8);
}
export function rankOffers(items,query,{includeUsed=false}={}){
 const seen=new Set();
 const ranked=items.filter(i=>{if(!safeHttps(i.url)||reportedPrice(i)===null&&i.priceKind!=='not_reported')return false;if(!includeUsed&&i.usado&&!/usado|usada|recondicionado|seminovo|refurbished/i.test(query))return false;if(describeIntent(query).used&&/\b(excelente|otimo estado|como novo)\b/.test(productText(query))&&i.condition?.grade!=='excellent'&&!/\b(excelente|otimo estado|como novo)\b/.test(productText(i.nome)))return false;if(!productMatches(i.nome+(['used','refurbished'].includes(i.condition?.type)?' usado':''),query,{includeUsed}))return false;const key=[i.url,i.sku||'',i.sellerId||'',normalize(i.nome)].join('|');if(seen.has(key))return false;seen.add(key);return true;}).sort((a,b)=>Number(purchasablePrice(b)!==null)-Number(purchasablePrice(a)!==null)||Number(safeHttps(b.imagem))-Number(safeHttps(a.imagem))||(reportedPrice(a)??Infinity)-(reportedPrice(b)??Infinity));
 return diversifyPhoneOffers(ranked,query);
}
export function catalogueQuery(query,lang='pt'){
 let q=String(query||'').trim().replace(/\b(power\s*ban[ck]+|powerbank|carregador port[aá]til|bateria externa|portable charger|external battery)\b/gi,'power bank');if(lang!=='en')return q;
 const terms=[[/\bphone case\b/gi,'capinha'],[/\bcoffee maker\b/gi,'cafeteira'],[/\bdog food\b/gi,'ração cachorro'],[/\bcat food\b/gi,'ração gato'],[/\bair fryer\b/gi,'fritadeira'],[/\bheadphones?\b/gi,'fone de ouvido'],[/\bearbuds?\b/gi,'fone de ouvido'],[/\bsunscreen\b/gi,'protetor solar'],[/\bconditioner\b/gi,'condicionador'],[/\bmoisturi[sz]er\b/gi,'hidratante'],[/\bhair mask\b/gi,'máscara capilar'],[/\bphone\b/gi,'celular']];for(const [pattern,value]of terms)q=q.replace(pattern,value);return q;
}
