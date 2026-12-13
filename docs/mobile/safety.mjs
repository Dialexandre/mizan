// Segurança da oferta: preço bom demais para ser verdade, comparado só com o mesmo produto.
// Não acusa ninguém: avisa que o preço está fora do padrão e diz o que conferir.
import { reportedPrice } from './offer-price.mjs';
import { offerKey } from './comparison.mjs';
import { choiceKey } from './clarify.mjs';
import { offerCondition } from './shopping-decision.mjs';
import { describeIntent, productText } from './product-match.mjs';

const SUSPICIOUS_RATIO = 0.5, MIN_GROUP = 4;

const median = (values) => { const v = [...values].sort((a, b) => a - b), m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const isNew = (item) => !['used', 'refurbished'].includes(offerCondition(item).type) && !item.usado;

// Mesmo produto = mesmo modelo e mesmo tamanho. Sem modelo identificado não há comparação justa:
// "fone bluetooth" junta fone de R$ 40 com fone de R$ 2.000, e nenhum deles é suspeito por isso.
function groupKey(item, query) {
  const model = choiceKey(item, 'model', query) || (describeIntent(query).model ? productText(query) : null);
  if (!model) return null;
  return [model, choiceKey(item, 'size', query) || ''].join('|');
}

/** Map offerKey → { median, ratio, groupSize } for new offers priced far below comparable ones. */
export function priceAlerts(items, query) {
  const groups = new Map();
  for (const item of items) {
    const price = reportedPrice(item);
    if (price === null || !isNew(item)) continue;
    const key = groupKey(item, query);
    if (key === null) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const alerts = new Map();
  for (const group of groups.values()) {
    if (group.length < MIN_GROUP) continue;
    const typical = median(group.map(reportedPrice));
    for (const item of group) {
      const ratio = reportedPrice(item) / typical;
      // Loja oficial da marca vendendo barato é promoção da própria marca, não risco.
      if (ratio < SUSPICIOUS_RATIO && !item.officialStore) alerts.set(offerKey(item), { median: typical, ratio, groupSize: group.length });
    }
  }
  return alerts;
}

export function priceAlertHtml(alert, lang, { esc, money }) {
  if (!alert) return '';
  const pct = Math.round((1 - alert.ratio) * 100), en = lang === 'en';
  return `<p class="safety-alert" role="note"><b>${en ? `Price ${pct}% below similar offers` : `Preço ${pct}% abaixo das ofertas parecidas`}</b> ${en ? `Typical price for the same item: ${money(alert.median)} (${alert.groupSize} offers). Check the seller, whether it is the same model and size, and whether it is new and original before buying.` : `Preço típico do mesmo item: ${money(alert.median)} (${alert.groupSize} ofertas). Antes de comprar, confira o vendedor, se é o mesmo modelo e tamanho, e se é novo e original.`}</p>`;
}
