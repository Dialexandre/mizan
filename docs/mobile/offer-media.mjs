import {safeHttps} from './search.mjs';
const failedPhotos=new WeakMap();
export function productPhotos(item){return [...new Set([item.imagem,...(Array.isArray(item.imagens)?item.imagens:[])].filter(safeHttps))].slice(0,5);}
export function displayPhoto(item){const failed=failedPhotos.get(item);return productPhotos(item).find(url=>!failed?.has(url))||null;}
// Failed URLs stay skipped for this in-memory offer, including progressive repaints.
export function bindProductPhotos(root,items,{onLoaded=()=>{},onFailed=()=>{}}={}){root.querySelectorAll('img[data-photo]').forEach(image=>{const item=items[Number(image.dataset.photo)];if(!item)return;const photos=productPhotos(item);let attempted=displayPhoto(item)||photos[0];let failed=failedPhotos.get(item);if(!failed){failed=new Set();failedPhotos.set(item,failed);}const missing=image.parentElement.querySelector('[data-photo-missing]');
 const success=()=>{if(Number.isFinite(image.naturalWidth)&&Number.isFinite(image.naturalHeight)&&(image.naturalWidth<32||image.naturalHeight<32)){failure();return;}image.hidden=false;if(missing)missing.hidden=true;onLoaded(item);};
 const failure=()=>{if(attempted)failed.add(attempted);const next=photos.find(url=>!failed.has(url));if(next){attempted=next;image.src=next;return;}image.hidden=true;if(missing)missing.hidden=false;onFailed(item);};
 image.onerror=failure;image.onload=success;if(attempted&&image.src!==attempted)image.src=attempted;if(image.complete){if(image.naturalWidth>0)success();else if(!failed.has(attempted))failure();}
 });}
