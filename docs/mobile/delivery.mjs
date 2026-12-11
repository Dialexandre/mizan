import {shippingQuoteValid} from './evidence.mjs';
export function bestDelivery(item,postal,now=Date.now()){
 if(!shippingQuoteValid(item,postal,now))return null;
 const options=item.shippingEvidence.options.filter(o=>Number.isFinite(o.price)&&o.price>=0&&/^\d+(bd|d|h|m)$/.test(String(o.estimate)));
 if(!options.length||!Number.isFinite(Number(item.preco))||Number(item.preco)<=0)return null;
 const option=[...options].sort((a,b)=>a.price-b.price)[0];return {...option,total:Number(item.preco)+option.price};
}
export function sortByDeliveredPrice(items,postal,now=Date.now()){return [...items].sort((a,b)=>{const x=bestDelivery(a,postal,now),y=bestDelivery(b,postal,now);return Number(!!y)-Number(!!x)||(x&&y?x.total-y.total:0);});}
export async function quoteOffers(items,postal,fetchQuote,{limit=12,isCurrent=()=>true,onProgress=()=>{}}={}){
 if(!/^\d{8}$/.test(postal))throw Error('invalid_postal');
 const jobs=items.filter(i=>i.available!==false&&i.priceKind!=='reference'&&i.priceKind!=='not_reported'&&i.sku&&i.sellerId&&i.storeId).slice(0,limit);let next=0,done=0,failed=0;
 await Promise.all(Array.from({length:Math.min(3,jobs.length)},async()=>{while(next<jobs.length&&isCurrent()){const item=jobs[next++];try{const q=await fetchQuote(item,postal);if(isCurrent())item.shippingEvidence={...q,postal,sku:item.sku,sellerId:item.sellerId,storeId:item.storeId};}catch{failed++;}done++;if(isCurrent())onProgress({done,failed,total:jobs.length});}}));
 return {done,failed,total:jobs.length};
}
