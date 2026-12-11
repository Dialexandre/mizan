import {safeHttps} from './search.mjs';
export function productPhotos(item){return [...new Set([item.imagem,...(Array.isArray(item.imagens)?item.imagens:[])].filter(safeHttps))].slice(0,5);}
// Each fallback is from this exact SKU, never another product or a generic photo.
export function bindProductPhotos(root,items){root.querySelectorAll('img[data-photo]').forEach(image=>{const item=items[Number(image.dataset.photo)],photos=productPhotos(item||{});let next=1;image.onerror=()=>{if(next<photos.length){image.src=photos[next++];return;}image.hidden=true;const missing=image.parentElement.querySelector('[data-photo-missing]');if(missing)missing.hidden=false;};});}
