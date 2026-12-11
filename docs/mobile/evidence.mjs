import {safeHttps} from './search.mjs';
export const sellerKey=item=>[item.storeId||'',item.sellerId||''].join(':');
export function reputationEvidence(item,evidence,now=Date.now()){
 if(!evidence||evidence.entityKey!==sellerKey(item)||evidence.identityConfirmed!==true||evidence.scope!=='seller'||!safeHttps(evidence.sourceUrl))return null;
 const host=new URL(evidence.sourceUrl).hostname,allowed={reclameaqui:['reclameaqui.com.br'],mercadolivre:['mercadolivre.com.br','mercadolibre.com']};if(!(allowed[evidence.provider]||[]).some(h=>host===h||host.endsWith('.'+h)))return null;
 const at=Date.parse(evidence.checkedAt);if(!Number.isFinite(at)||at>now||at<now-30*864e5)return null;return evidence;
}
export function trustSnapshot(item,now=Date.now()){
 const reputation=reputationEvidence(item,item.sellerReputation,now);return {store:item.loja||null,seller:item.vendedor||null,sellerId:item.sellerId||null,sellerIdentity:'catalogue_declared',reputationStatus:reputation?'source_available':'not_verified',reputation,deliveryHistory:'not_verified',productReviewsStatus:item.reviewEvidence?.reviews?.length?'sample_available':'not_checked'};
}
export function summarizeReviews(evidence,productId){
 if(!evidence||evidence.scope!=='product'||String(evidence.productId)!==String(productId)||!safeHttps(evidence.sourceUrl))return {status:'unavailable',sample:0,topics:{},reviews:[]};
 const rows=(evidence.reviews||[]).filter(r=>r.approved===true&&String(r.productId)===String(productId)).slice(0,10),topics={delivery:0,damage:0,function:0};
 for(const r of rows){let s=String(r.text||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();s=s.replace(/nao chegou atrasad[oa]|nao atrasou|nao houve atraso|sem atraso|nao veio quebrado|nao veio avariado|nao tive problemas|sem defeitos?|nenhum defeito|nao apresentou defeitos?/g,'');if(/atras|nao entreg|nao chegou|nao recebi|demor/.test(s))topics.delivery++;if(/quebrad|avariad|danificad/.test(s))topics.damage++;if(/nao funciona|parou de funcionar|defeito/.test(s))topics.function++;}
 return {status:rows.length?'sample_available':'no_reviews',sample:rows.length,total:Number.isFinite(evidence.total)?evidence.total:null,topics,reviews:rows.map(r=>({text:String(r.text||'').slice(0,500),rating:Number(r.rating)>=1&&Number(r.rating)<=5?Number(r.rating):null,verifiedPurchaser:r.verifiedPurchaser===true})),sourceUrl:evidence.sourceUrl,checkedAt:evidence.checkedAt,sellerReliabilityInferred:false};
}
export function reclameAquiSearch(item){const name=String(item.vendedor||'').trim();return name?'https://www.reclameaqui.com.br/busca/?q='+encodeURIComponent(name):null;}

export function shippingQuoteValid(item,postal,now=Date.now()){const q=item.shippingEvidence;if(!q||!postal||q.postal!==postal||q.sku!==item.sku||q.sellerId!==item.sellerId||q.storeId!==item.storeId)return false;const at=Date.parse(q.checkedAt);return Number.isFinite(at)&&at<=now&&at>now-3600000&&Array.isArray(q.options)&&q.options.length>0;}
