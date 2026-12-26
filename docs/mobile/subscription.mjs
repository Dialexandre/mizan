// Tela "Planos": plano grátis + Mizan Pro (assinatura mensal na Google Play).
// Preço e mês grátis vêm da própria Play (billingStatus); nada de preço inventado aqui.
export const PRO={productId:'mizan_pro',freeDaily:5,freeWatches:3,proWatches:30};

const COPY={
 pt:{eyebrow:'MIZAN · PLANOS',title:'Pese antes de comprar.',lead:'Compare preços em dezenas de lojas do Brasil.',
  free:'Grátis',freeItems:(w)=>[`${PRO.freeDaily} buscas por dia`+(w&&!w.unlimited&&Number.isFinite(w.available)?` · restam ${w.available} hoje`:''),`Até ${PRO.freeWatches} desejos com alerta de preço`,'Sem anúncios'],
  pro:'Mizan Pro',proItems:['Buscas ilimitadas, todos os dias',`Até ${PRO.proWatches} desejos com alerta de preço`,'Sem anúncios','Ajuda a manter o Mizan independente'],
  perMonth:'/ mês',trial:'1º mês grátis',buyTrial:'Começar 1 mês grátis',buy:'Assinar o Mizan Pro',
  fine:(p,trial)=>trial?`Grátis por 1 mês e depois ${p} por mês. Cancele quando quiser na Google Play, sem multa. Se cancelar antes de o mês grátis acabar, nada é cobrado.`:`${p} por mês. Cancele quando quiser na Google Play, sem multa.`,
  active:'Você é Mizan Pro ✓',activeText:'Buscas ilimitadas e até 30 desejos. Obrigado por apoiar o Mizan!',manage:'Gerenciar assinatura',
  unavailable:'A assinatura aparece aqui quando o app é instalado pela Google Play.',
  start:'Começar uma busca',privacy:'Ler política de privacidade',questions:'Dúvidas ou sugestões?'},
 en:{eyebrow:'MIZAN · PLANS',title:'Weigh it before you buy.',lead:'Compare prices across dozens of Brazilian stores.',
  free:'Free',freeItems:(w)=>[`${PRO.freeDaily} searches a day`+(w&&!w.unlimited&&Number.isFinite(w.available)?` · ${w.available} left today`:''),`Up to ${PRO.freeWatches} wishes with price alerts`,'No ads'],
  pro:'Mizan Pro',proItems:['Unlimited searches, every day',`Up to ${PRO.proWatches} wishes with price alerts`,'No ads','Helps keep Mizan independent'],
  perMonth:'/ month',trial:'1st month free',buyTrial:'Start 1 month free',buy:'Subscribe to Mizan Pro',
  fine:(p,trial)=>trial?`Free for 1 month, then ${p} per month. Cancel anytime in Google Play. Cancel before the free month ends and you pay nothing.`:`${p} per month. Cancel anytime in Google Play.`,
  active:'You are Mizan Pro ✓',activeText:'Unlimited searches and up to 30 wishes. Thanks for supporting Mizan!',manage:'Manage subscription',
  unavailable:'The subscription shows up here when the app is installed from Google Play.',
  start:'Start searching',privacy:'Read privacy policy',questions:'Questions or feedback?'}
};
export const subscriptionCopy=(lang)=>COPY[lang==='en'?'en':'pt'];

const list=(items,esc)=>`<ul class="planlist">${items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`;

/** status = resposta de rpc('billingStatus') ou null (PC/web, sem Google Play); wallet = rpc('wallet') ou null. */
export function subscriptionHtml(lang,{esc,email},status,wallet){
 const c=subscriptionCopy(lang),active=status?.active===true||wallet?.plan==='pro';
 const head=`<div class="pagehead"><div class="eyebrow">${c.eyebrow}</div><h1>${c.title}</h1><p>${c.lead}</p></div>`;
 let pro;
 if(active)pro=`<section class="card plan plan-pro"><h2>${c.active}</h2><p>${c.activeText}</p><button class="secondary" data-billing="manage">${c.manage}</button></section>`;
 else if(status?.available&&status.price){
  const trial=status.trial===true;
  pro=`<section class="card plan plan-pro"><div class="eyebrow">${trial?c.trial:c.pro}</div><h2>${c.pro}</h2><p class="planprice"><b>${esc(status.price)}</b> <small>${c.perMonth}</small></p>${list(c.proItems,esc)}<button class="primary" data-billing="buy">${trial?c.buyTrial:c.buy}</button><p class="planfine">${esc(c.fine(status.price,trial))}</p></section>`;
 }else pro=`<section class="card plan plan-pro"><h2>${c.pro}</h2>${list(c.proItems,esc)}<p class="planfine">${c.unavailable}</p></section>`;
 const free=active?'':`<section class="card plan"><h2>${c.free}</h2>${list(c.freeItems(wallet),esc)}<a class="secondary" href="#/">${c.start}</a></section>`;
 const help=`<section class="card"><h2>${c.questions}</h2>${email?`<a class="secondary" href="mailto:${esc(email)}">${esc(email)}</a>`:''}<a class="textbutton" href="#/privacy">${c.privacy}</a></section>`;
 return `${head}<div class="content">${pro}${free}${help}</div>`;
}
