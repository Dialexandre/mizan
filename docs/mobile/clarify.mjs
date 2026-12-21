// "Era isto ou isto?": quando as ofertas encontradas se dividem em grupos claramente diferentes
// (tipo de produto, para quem, marca, modelo, tamanho), o Mizan pergunta qual deles a pessoa procura.
// Só pergunta quando a divisão é real nos resultados; nunca inventa opção que não veio das lojas.
import { productText, describeIntent, parseSearchQuery } from './product-match.mjs';
import { reportedPrice } from './offer-price.mjs';
import { displayPhoto } from './offer-media.mjs';

const KIND_LABELS = {
  pt: { phone: 'Celular', watch: 'Relógio', tablet: 'Tablet', headphones: 'Fone de ouvido', powerbank: 'Power bank', case: 'Capa ou capinha', screen: 'Película', charger: 'Carregador', cable: 'Cabo ou adaptador', stand: 'Suporte', strap: 'Pulseira', part: 'Peça de reposição', refill: 'Refil' },
  en: { phone: 'Phone', watch: 'Watch', tablet: 'Tablet', headphones: 'Headphones', powerbank: 'Power bank', case: 'Case', screen: 'Screen protector', charger: 'Charger', cable: 'Cable or adapter', stand: 'Stand', strap: 'Strap', part: 'Replacement part', refill: 'Refill' },
};

// Para quem é o produto: só palavras inequívocas no título.
const AUDIENCES = [
  ['dog', /\b(caes|cao|cachorros?|caninos?|dogs?|puppy|filhotes? de cao)\b/, 'Para cães', 'For dogs'],
  ['cat', /\b(gatos?|felinos?|cats?)\b/, 'Para gatos', 'For cats'],
  ['kids', /\b(infantil|kids|criancas?|baby|bebes?|junior|juvenil)\b/, 'Infantil', 'Kids'],
  ['women', /\b(feminin[oa]s?|mulher|women|woman)\b/, 'Feminino', 'Women'],
  ['men', /\b(masculin[oa]s?|homem|men|man)\b/, 'Masculino', 'Men'],
  ['unisex', /\bunissex\b/, 'Unissex', 'Unisex'],
];

// Marcas mais buscadas no Brasil; a marca informada pela loja (campo marca) sempre tem prioridade.
const BRANDS = ['samsung', 'apple', 'motorola', 'xiaomi', 'lg', 'sony', 'jbl', 'philips', 'lenovo', 'dell', 'acer', 'asus', 'hp', 'positivo', 'multilaser', 'logitech', 'redragon', 'hyperx', 'razer', 'edifier', 'qcy', 'haylou', 'huawei', 'amazfit', 'garmin', 'realme', 'poco', 'redmi', 'nokia', 'tcl', 'philco', 'britania', 'mondial', 'arno', 'oster', 'electrolux', 'brastemp', 'consul', 'midea', 'tramontina', 'wap', 'black', 'cadence', 'nespresso', 'dolce', 'walita', 'nike', 'adidas', 'mizuno', 'asics', 'olympikus', 'puma', 'fila', 'new', 'under', 'skechers', 'vans', 'converse', 'havaianas', 'golden', 'premier', 'royal', 'pedigree', 'whiskas', 'purina', 'special', 'nivea', 'neutrogena', 'loreal', 'vichy', 'cerave', 'episol', 'isdin', 'bioderma', 'eucerin', 'sallve', 'boticario', 'natura', 'eudora', 'avon', 'davines', 'wella', 'kerastase', 'truss', 'lego', 'mattel', 'hasbro', 'bosch', 'makita', 'dewalt', 'vonder', 'stanley', 'tramontina'];
const BRAND_NAMES = { black: 'Black+Decker', dolce: 'Dolce Gusto', new: 'New Balance', under: 'Under Armour', royal: 'Royal Canin', premier: 'Premier Pet', boticario: 'O Boticário', loreal: "L'Oréal" };
// Palavras que completam um modelo ("S24 Ultra", "Tune 770NC", "iPhone 15 Pro Max").
const MODEL_TAIL = new Set(['pro', 'max', 'ultra', 'plus', 'lite', 'mini', 'fe', 'air', 'se', 'nc', 'bt', 'neo', 'prime', 'edge', 'power', 'play']);

const words = (text) => productText(text).split(' ').filter(Boolean);
const near = (a, b) => a === b || (a.length >= 4 && b.startsWith(a));
const titleCase = (s) => s.replace(/\b([a-z])/g, (m) => m.toUpperCase());

const JUNK_BRANDS = new Set(['generico', 'generica', 'sem marca', 'outros', 'outras', 'diversos', 'importado', 'nao informado']);
// Primeira letra de cada palavra maiúscula, sem tocar nas letras acentuadas do meio ("Britânia", não "BritâNia").
const nice = (s) => String(s).trim().toLowerCase().split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

function brandOf(item) {
  const declared = productText(item.marca || ''), title = ` ${productText(item.nome)} `;
  // A marca declarada só vale se o título confirma: marketplaces às vezes põem o nome do vendedor nesse campo.
  if (declared && !JUNK_BRANDS.has(declared) && title.includes(` ${declared.split(' ')[0]} `)) return { key: declared, label: /[A-Z]/.test(item.marca.slice(1)) && item.marca !== item.marca.toUpperCase() ? item.marca.trim() : nice(item.marca) };
  const found = words(item.nome).find((w) => BRANDS.includes(w));
  return found ? { key: found, label: BRAND_NAMES[found] || (found.length <= 3 ? found.toUpperCase() : nice(found)) } : null;
}

function kindOf(item) {
  const intent = describeIntent(item.nome);
  const key = intent.accessory || intent.kind;
  return key ? { key } : null;
}

function audienceOf(item) {
  const text = productText(item.nome);
  const hit = AUDIENCES.find(([, pattern]) => pattern.test(text));
  return hit ? { key: hit[0] } : null;
}

// Modelo: o que vem logo depois das palavras buscadas no título ("jbl tune" → "520bt", "770nc").
function modelOf(item, query) {
  const q = words(query), t = words(item.nome);
  if (!q.length) return null;
  const last = q[q.length - 1];
  const at = t.findIndex((w) => near(last, w));
  if (at < 0) return null;
  const next = t[at + 1];
  if (!next || !(/\d/.test(next) || MODEL_TAIL.has(next))) return null;
  const parts = [next];
  for (const w of t.slice(at + 2, at + 4)) { if (MODEL_TAIL.has(w) && !parts.includes(w)) parts.push(w); else break; }
  const key = parts.join(' ');
  const shown = parts.map((p) => (/\d/.test(p) ? p.toUpperCase() : titleCase(p))).join(' ');
  return { key, shown, prefix: originalPrefix(item.nome, q), label: `${query.trim()} ${shown}` };
}

// As palavras buscadas como a loja escreve ("JBL Tune"), só quando o título traz exatamente essa sequência.
function originalPrefix(title, q) {
  const original = String(title).split(/\s+/).filter(Boolean), normal = original.map((w) => productText(w));
  for (let i = 0; i + q.length <= normal.length; i++) {
    if (q.every((w, k) => near(w, normal[i + k]))) return original.slice(i, i + q.length).join(' ');
  }
  return null;
}

// Tamanho: volume, peso, memória ou bateria declarados no título.
function sizeOf(item) {
  const token = words(item.nome).find((w) => /^\d+(p\d+)?(ml|g|gb|tb|mah)$/.test(w));
  if (!token) return null;
  const [, num, frac, unit] = token.match(/^(\d+)(?:p(\d+))?(ml|g|gb|tb|mah)$/);
  let value = Number(`${num}${frac ? '.' + frac : ''}`), shown = unit;
  if (unit === 'ml' && value >= 1000) { value /= 1000; shown = 'L'; }
  if (unit === 'g' && value >= 1000) { value /= 1000; shown = 'kg'; }
  const label = `${String(value).replace('.', ',')} ${shown === 'gb' || shown === 'tb' || shown === 'mah' ? shown.toUpperCase().replace('MAH', 'mAh') : shown}`;
  return { key: token, label };
}

const DIMENSIONS = {
  kind: { read: (i) => kindOf(i), applies: (q) => { const d = describeIntent(q); return !d.kind && !d.accessory; } },
  audience: { read: (i) => audienceOf(i), applies: (q) => !AUDIENCES.some(([, p]) => p.test(productText(q))) },
  brand: { read: (i) => brandOf(i), applies: (q) => !words(q).some((w) => BRANDS.includes(w)) },
  model: { read: (i, q) => modelOf(i, q), applies: (q) => !describeIntent(q).model && words(q).some((w) => BRANDS.includes(w)) },
  size: { read: (i) => sizeOf(i), applies: (q) => !words(q).some((w) => /^\d+(p\d+)?(ml|g|gb|tb|mah)$/.test(w)) },
};
const ORDER = ['kind', 'audience', 'brand', 'model', 'size'];

function labelFor(dim, group, lang) {
  if (dim === 'kind') return KIND_LABELS[lang === 'en' ? 'en' : 'pt'][group.key] || titleCase(group.key);
  if (dim === 'audience') { const a = AUDIENCES.find(([id]) => id === group.key); return a ? a[lang === 'en' ? 3 : 2] : group.key; }
  return group.label || group.key;
}

/** Group key of one offer in a dimension, or null when the title does not say. */
export function choiceKey(item, dim, query) { return DIMENSIONS[dim]?.read(item, query)?.key ?? null; }

/** Keeps only offers of the chosen group. */
export function applyChoice(items, choice, query) {
  if (!choice) return items;
  return items.filter((i) => choiceKey(i, choice.dim, query) === choice.key);
}

/**
 * The question worth asking now, if any: the first dimension where the offers split into at least two real groups.
 * Returns { dim, options:[{ key, label, count, min, max, photo }], total, unclassified } or null.
 */
export function clarifyOptions(items, query, lang = 'pt', { minItems = 6 } = {}) {
  if (!Array.isArray(items) || items.length < minItems) return null;
  for (const dim of ORDER) {
    if (!DIMENSIONS[dim].applies(query)) continue;
    const groups = new Map();
    for (const item of items) {
      const g = DIMENSIONS[dim].read(item, query);
      if (!g) continue;
      const row = groups.get(g.key) || { key: g.key, label: g.label, items: [] };
      row.items.push(item); groups.set(g.key, row);
    }
    // Quem já digitou a marca não precisa ser perguntado sobre marca.
    if (dim === 'brand' && [...groups.keys()].some((k) => ` ${productText(query)} `.includes(` ${k} `))) continue;
    const real = [...groups.values()].filter((g) => g.items.length >= 2).sort((a, b) => b.items.length - a.items.length);
    // Modelos: a mesma grafia para todas as opções, a mais usada pelas lojas ("JBL Tune", não "JBL TUNE" numa e "jbl tune" noutra).
    if (dim === 'model') {
      const votes = new Map();
      for (const item of items) { const p = originalPrefix(item.nome, words(query)); if (p && p !== p.toUpperCase() && p !== p.toLowerCase()) votes.set(p, (votes.get(p) || 0) + 1); }
      const prefix = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || query.trim();
      for (const g of real) g.label = `${prefix} ${DIMENSIONS.model.read(g.items[0], query).shown}`;
    }
    const covered = real.reduce((n, g) => n + g.items.length, 0);
    // Pergunta só quando há escolha de verdade: dois grupos ou mais, e eles explicam boa parte das ofertas.
    if (real.length < 2 || covered < items.length * 0.5 || real[1].items.length < Math.max(2, items.length * 0.08)) continue;
    const options = real.slice(0, 5).map((g) => {
      const prices = g.items.map(reportedPrice).filter((p) => p !== null);
      const withPhoto = g.items.filter((i) => displayPhoto(i)).sort((a, b) => (reportedPrice(a) ?? Infinity) - (reportedPrice(b) ?? Infinity))[0];
      return { key: g.key, label: labelFor(dim, g, lang), count: g.items.length, min: prices.length ? Math.min(...prices) : null, max: prices.length ? Math.max(...prices) : null, photo: withPhoto ? displayPhoto(withPhoto) : null };
    });
    return { dim, options, total: items.length, unclassified: items.length - covered };
  }
  return null;
}

const QUESTIONS = {
  pt: { kind: 'Qual destes você procura?', audience: 'Para quem é?', brand: 'Tem alguma marca em mente?', model: 'Qual modelo?', size: 'Qual tamanho?' },
  en: { kind: 'Which of these are you looking for?', audience: 'Who is it for?', brand: 'Any brand in mind?', model: 'Which model?', size: 'Which size?' },
};

/** Card with the question, or a compact chip when a choice is already active. */
export function clarifyHtml(clarify, choice, lang, { esc, money, query = '' } = {}) {
  const en = lang === 'en';
  if (choice) {
    return `<section class="clarify clarify-chosen" aria-label="${en ? 'Chosen option' : 'Opção escolhida'}"><span>${en ? 'Showing' : 'Mostrando'}: <b>${esc(choice.label)}</b></span><button class="textbutton" data-choice-clear>${en ? 'Show everything' : 'Ver tudo'}</button>${choice.dim !== 'kind' ? `<button class="textbutton" data-choice-search="${esc(choiceQuery(query, choice))}">${en ? 'Search more of this' : 'Buscar mais deste'} →</button>` : ''}</section>`;
  }
  if (!clarify) return '';
  const range = (o) => (o.min === null ? (en ? 'price not reported' : 'preço não informado') : o.min === o.max ? money(o.min) : `${money(o.min)} – ${money(o.max)}`);
  return `<section class="clarify" aria-label="${esc(QUESTIONS[en ? 'en' : 'pt'][clarify.dim])}"><h2>${esc(QUESTIONS[en ? 'en' : 'pt'][clarify.dim])}</h2><p>${en ? 'The stores returned different things for this search. Pick one to compare like with like.' : 'As lojas trouxeram coisas diferentes para esta busca. Escolha uma para comparar igual com igual.'}</p><div class="clarify-options">${clarify.options.map((o) => `<button class="clarify-option" data-choice-dim="${esc(clarify.dim)}" data-choice-key="${esc(o.key)}" data-choice-label="${esc(o.label)}">${o.photo ? `<img src="${esc(o.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="clarify-nophoto" aria-hidden="true"></span>'}<span><b>${esc(o.label)}</b><small>${o.count} ${en ? (o.count === 1 ? 'offer' : 'offers') : o.count === 1 ? 'oferta' : 'ofertas'} · ${esc(range(o))}</small></span></button>`).join('')}</div>${clarify.unclassified > 0 ? `<small class="muted">${clarify.unclassified === 1 ? (en ? '1 offer does not state this and stays under "show everything".' : '1 oferta não informa isso e continua em "ver tudo".') : `${clarify.unclassified} ${en ? 'offers do not state this and stay under "show everything".' : 'ofertas não informam isso e continuam em "ver tudo".'}`}</small>` : ''}</section>`;
}

/** A more precise store search for the chosen group ("jbl tune" + "770NC"). */
export function choiceQuery(query, choice) {
  if (!choice) return query;
  if (choice.dim === 'model') return choice.label;
  const extra = choice.dim === 'audience' ? { dog: 'cachorro', cat: 'gato', kids: 'infantil', women: 'feminino', men: 'masculino', unisex: 'unissex' }[choice.key] : choice.dim === 'size' ? choice.label.replace(/\s+/g, '').toLowerCase() : choice.label;
  return `${query.trim()} ${extra || ''}`.trim();
}

/** "Você quis dizer…?" for a search that found nothing: closest known words, one typo per long word. */
export function didYouMean(query, vocabulary = [], allowModelProposal=false) {
 const known=new Set(vocabulary.flatMap(t=>[...productText(t).split(' '),...String(t).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().split(/[^a-z0-9]+/)]).filter(w=>w.length>=3));let changed=0;const meaningful=new Set(parseSearchQuery(query).text.split(' '));
 const raw=String(query||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const corrected=raw.replace(/[a-z0-9]+/g,w=>{if(!meaningful.has(w)&&!meaningful.has(productText(w))&&!meaningful.has(describeIntent(w).text)||known.has(productText(w))||known.has(w)||w.length<4||(/\d/.test(w)&&!(allowModelProposal&&/[a-z]/.test(w)&&meaningful.size>=3))||describeIntent(w).text===w&&(describeIntent(w).accessory||describeIntent(w).kind))return w;
  let candidates=[];for(const k of known){if((/\d/.test(k)&&!allowModelProposal)||Math.abs(k.length-w.length)>1)continue;if(distance(w,k)===1)candidates.push(k);}
  if(candidates.length===1){changed++;return candidates[0];}return w;});
 return changed>0&&changed<=2?corrected:null;
}

function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(row[j - 1] + 1, prev[j] + 1, prev[j - 1] + Number(a[i - 1] !== b[j - 1]));
    prev = row;
  }
  return prev[b.length];
}

// Linhas de produto cujo nome sozinho o Mizan lê como celular, mas que também batizam outros aparelhos.
const LINE_FAMILIES = {
  galaxy: [['watch', 'galaxy watch'], ['tablet', 'galaxy tab'], ['headphones', 'galaxy buds'], ['laptop', 'galaxy book']],
  redmi: [['headphones', 'redmi buds'], ['tablet', 'redmi pad'], ['watch', 'redmi watch']],
  pixel: [['watch', 'pixel watch'], ['headphones', 'pixel buds']],
  android: [['tablet', 'tablet android'], ['tvbox', 'tv box android']],
};
const EXPLICIT_KIND = /\b(celular|smartphone|telefone|relogio|smartwatch|watch|tablet|tab|pad|fone|buds|notebook|book|laptop)\b/;
const ALT_LABELS = { pt: { phone: 'Celular', watch: 'Relógio', tablet: 'Tablet', headphones: 'Fone de ouvido', laptop: 'Notebook', tvbox: 'TV Box' }, en: { phone: 'Phone', watch: 'Watch', tablet: 'Tablet', headphones: 'Headphones', laptop: 'Laptop', tvbox: 'TV box' } };

/** When a bare line name was read as a phone ("galaxy"), the other devices of that line, as ready searches. */
export function intentAlternatives(query, lang = 'pt') {
  const text = productText(query), intent = describeIntent(query);
  if (intent.kind !== 'phone' || intent.model || intent.accessory || EXPLICIT_KIND.test(text)) return null;
  const line = Object.keys(LINE_FAMILIES).find((l) => text.split(' ').includes(l));
  if (!line) return null;
  // Medidas (256gb, 6gb) são de celular; não fazem sentido no relógio ou no fone.
  const rest = text.split(' ').filter((w) => w !== line && !/\d/.test(w)).join(' ');
  const labels = ALT_LABELS[lang === 'en' ? 'en' : 'pt'];
  return { assumed: labels.phone, options: LINE_FAMILIES[line].map(([kind, search]) => ({ label: labels[kind], query: `${search} ${rest}`.trim() })) };
}

export function intentHtml(alternatives, lang, { esc }) {
  if (!alternatives) return '';
  const en = lang === 'en';
  return `<section class="clarify clarify-intent"><h2>${en ? `Searching for: ${esc(alternatives.assumed)}` : `Entendi: ${esc(alternatives.assumed)}`}</h2><p>${en ? 'Was that it, or are you looking for one of these?' : 'Era isso, ou você procura um destes?'}</p><div class="clarify-chips">${alternatives.options.map((o) => `<button class="secondary" data-retry-query="${esc(o.query)}">${esc(o.label)}</button>`).join('')}</div></section>`;
}
