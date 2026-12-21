// Busca ao vivo nas lojas brasileiras usando o Chrome real.
// Cada loja: url(termo) + extrair() que roda DENTRO da página e devolve itens no formato:
// { nome, preco, precoPix, parcelado, imagem, url, nota, avaliacoes, vendedor, patrocinado }
//
// Funcionam: Mercado Livre, Amazon, KaBuM!, Americanas.
// Bloqueiam até o Chrome real (403): Magalu, Casas Bahia — ficam como atalho no site.

// Leitor genérico (roda DENTRO da página): menor bloco que tem foto, link da própria loja e 1–4 preços.
function cartoesGenericos() {
  const brl = (s) => Number(s.replace(/[^\d,]/g, '').replace(',', '.')) || null;
  const linkLoja = `a[href^="${location.origin}"], a[href^="/"]`;
  const cand = [...document.querySelectorAll('div, li, article')].filter((el) => {
    const t = el.innerText || '';
    const n = (t.match(/R\$\s?[\d.]+,\d{2}/g) || []).length;
    return n >= 1 && n <= 4 && t.length > 20 && t.length < 700 && el.querySelector('img') && el.querySelector(linkLoja);
  });
  const cards = cand.filter((el) => !cand.some((o) => o !== el && el.contains(o)));
  const vistos = new Set();
  return cards.map((el) => {
    const a = el.querySelector(linkLoja);
    if (!a || vistos.has(a.href)) return null;
    const t = el.innerText.replace(/\s+/g, ' ');
    // valores de PARCELA ("5x de R$ 106,00", "ou 10x R$ 49,90") não são o preço do produto
    const semParcelas = t.replace(/\d{1,2}\s*x\s*(de|sem juros de)?\s*R\$\s?[\d.]+,\d{2}/gi, ' ');
    const precos = [...semParcelas.matchAll(/R\$\s?([\d.]+,\d{2})/g)].map((m) => brl(m[1])).filter((p) => p > 0);
    if (!precos.length) return null;
    const pix = semParcelas.match(/R\$\s?([\d.]+,\d{2})\s*(à vista|no pix|no boleto|com desconto)/i);
    let nome = (el.querySelector('h2, h3, [class*="name"], [class*="Name"], [class*="title"], [class*="Title"]')?.innerText || el.querySelector('img')?.alt || '')
      .replace(/^(imagem( principal)?( \d+)?( do produto)?( de)?)\s*/i, '')
      .replace(/^(avalia[çc][ãa]o|nota)\s*:?\s*[\d.,]+%?\s*(\(\d+\))?\s*/i, '') // "Avaliação: 96% (47)" grudado no nome
      .replace(/\s+/g, ' ').trim();
    if (!nome || nome.length < 8) return null;
    vistos.add(a.href);
    const img = el.querySelector('img');
    return {
      nome, preco: pix && brl(pix[1]) > 0 ? brl(pix[1]) : Math.min(...precos),
      parcelado: t.match(/\d+x de R\$\s?[\d.]+,\d{2}[^R]{0,15}/)?.[0]?.trim() || null,
      imagem: img?.currentSrc || img?.src || img?.dataset?.src || null, url: a.href,
      nota: null, avaliacoes: null, vendedor: null, patrocinado: /patrocinado/i.test(t), frete: null,
    };
  }).filter(Boolean);
}

// ---------- leitores de plataforma (sem navegador) ----------
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', Accept: 'application/json' };

async function lerVtex(loja, termo) {
  const r = await fetch(loja.apiUrl(termo), { headers: UA, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`a loja respondeu ${r.status}`);
  const lista = await r.json();
  return (Array.isArray(lista) ? lista : []).map((p) => {
    const item = p.items?.find((i) => i.sellers?.some((s) => s.commertialOffer?.AvailableQuantity > 0)) || p.items?.[0];
    const seller = item?.sellers?.find((s) => s.commertialOffer?.AvailableQuantity > 0) || item?.sellers?.[0];
    const of = seller?.commertialOffer || {};
    if (!of.Price || !(of.AvailableQuantity > 0)) return null;
    const parc = (of.Installments || []).filter((i) => i.InterestRate === 0).sort((a, b) => b.NumberOfInstallments - a.NumberOfInstallments)[0];
    return {
      nome: p.productName, preco: of.Price, precoDe: of.ListPrice > of.Price ? of.ListPrice : null,
      parcelado: parc && parc.NumberOfInstallments > 1 ? `${parc.NumberOfInstallments}x de R$ ${parc.Value.toFixed(2).replace('.', ',')} sem juros` : null,
      imagem: item?.images?.[0]?.imageUrl || null, url: p.link,
      nota: null, avaliacoes: null, vendedor: seller?.sellerDefault === false ? seller.sellerName : null, marca: p.brand || null,
      patrocinado: false, frete: null,
    };
  }).filter(Boolean);
}

async function lerShopify(loja, termo) {
  const r = await fetch(loja.apiUrl(termo), { headers: UA, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`a loja respondeu ${r.status}`);
  const j = await r.json();
  return (j?.resources?.results?.products || []).filter((p) => p.available !== false).map((p) => ({
    nome: p.title, preco: Number(p.price) || null, precoDe: Number(p.compare_at_price_max) > Number(p.price) ? Number(p.compare_at_price_max) : null,
    parcelado: null, imagem: p.image || p.featured_image?.url || null, url: `https://${loja.host}${p.url}`.split('?')[0],
    nota: null, avaliacoes: null, vendedor: null, marca: p.vendor || null, patrocinado: false, frete: null,
  })).filter((i) => i.preco);
}

// ---------- modo HTML rápido: lê os produtos embutidos no HTML (__NEXT_DATA__) sem abrir Chrome ----------
const UA_HTML = { 'User-Agent': UA['User-Agent'], Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const primeiraImagem = (o, prof = 0) => {
  if (!o || prof > 4) return null;
  if (typeof o === 'string') return /^https?:\/\/[^\s"]+\.(jpe?g|png|webp)(\?|$)/i.test(o) ? o : null;
  if (typeof o !== 'object') return null;
  for (const v of Object.values(o)) { const r = primeiraImagem(v, prof + 1); if (r) return r; }
  return null;
};
const LEITORES_NEXT = {
  kabum: (nd) => {
    let lista = [];
    const visita = (o, p = 0) => {
      if (lista.length || p > 8 || !o) return;
      if (typeof o === 'string' && o.length > 200 && o.includes('priceWithDiscount')) { try { return visita(JSON.parse(o), p + 1); } catch { return; } }
      if (Array.isArray(o)) { if (o[0] && typeof o[0] === 'object' && 'priceWithDiscount' in o[0] && 'friendlyName' in o[0]) { lista = o; return; } o.forEach((x) => visita(x, p + 1)); return; }
      if (typeof o === 'object') for (const k in o) visita(o[k], p + 1);
    };
    visita(nd?.props?.pageProps);
    return lista.filter((x) => x.available !== false).map((x) => ({
      nome: x.name, preco: x.priceWithDiscount || x.price || null, precoDe: x.oldPrice > (x.priceWithDiscount || x.price) ? x.oldPrice : null,
      parcelado: x.maxInstallment || null, imagem: x.thumbnail || x.image || null,
      url: `https://www.kabum.com.br/produto/${x.code}/${x.friendlyName}`,
      nota: x.ratingCount ? x.rating : null, avaliacoes: x.ratingCount || null, vendedor: x.sellerName || null, patrocinado: false, frete: null,
    }));
  },
  zoom: (nd) => (nd?.props?.initialReduxState?.hits?.hits || []).filter((h) => h.price).map((h) => ({
    nome: h.name, preco: h.price, imagem: h.image || null, url: 'https://www.zoom.com.br' + h.url,
    lojaReal: h.bestOffer?.merchantName || null, lojasComparadas: h.storeCount || null,
    outrasLojas: [...new Set((h.merchants || []).map((m) => m.name))].slice(0, 8),
    nota: h.rating?.value ?? null, avaliacoes: h.rating?.count ?? null, patrocinado: !!h.sponsored, frete: null,
  })),
  nike: (nd) => (nd?.props?.pageProps?.data?.products || []).filter((p) => p.price && p.status !== 'unavailable').map((p) => ({
    nome: p.name, preco: p.price, precoDe: p.oldPrice > p.price ? p.oldPrice : null,
    parcelado: p.installment?.quantity > 1 ? `${p.installment.quantity}x de R$ ${p.installment.price.toFixed(2).replace('.', ',')}` : null,
    imagem: primeiraImagem(p.image) || primeiraImagem(p), url: 'https://www.nike.com.br' + p.url,
    nota: null, avaliacoes: null, vendedor: null, patrocinado: false, frete: null,
  })),
};

// tenta o HTML direto; devolve null se a loja não colaborar (aí o chamador usa o Chrome)
export async function buscarHtml(loja, termo, limite = 12) {
  const ler = LEITORES_NEXT[loja.id];
  if (!ler) return null;
  const t0 = Date.now();
  try {
    const r = await fetch(loja.url(termo), { headers: UA_HTML, signal: AbortSignal.timeout(6000), redirect: 'follow' });
    if (!r.ok) return null;
    const h = await r.text();
    const m = h.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) return null;
    const itens = ler(JSON.parse(m[1])).filter((i) => i.nome && i.url && i.preco > 0).slice(0, limite);
    if (!itens.length) return null;
    return { loja: loja.nome, id: loja.id, ok: true, ms: Date.now() - t0, urlBusca: loja.url(termo), itens, modo: 'html' };
  } catch { return null; }
}

const slug = (t) => t.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-');

export const LOJAS_AO_VIVO = [
  {
    id: 'ml', cat: ['geral'], curada: true,
    nome: 'Mercado Livre',
    // logado com a conta do usuário, o ML praticamente para de pedir "não sou robô"
    login: {
      url: 'https://www.mercadolivre.com.br/jms/mlb/lgz/login?go=https%3A%2F%2Fwww.mercadolivre.com.br%2F',
      dominio: 'mercadolivre.com.br',
      cookies: ['orguseridp', 'orgnickp'],
    },
    url: (q) => `https://lista.mercadolivre.com.br/${slug(q)}`,
    extrair: () => {
      const num = (el) => (el ? Number(el.textContent.replace(/\D/g, '')) : 0);
      const vistos = new Set();
      return [...document.querySelectorAll('.poly-card')].map((c) => {
        const a = c.querySelector('a.poly-component__title') || c.querySelector('a');
        const url = a?.href?.split('#')[0];
        if (!url || vistos.has(url)) return null;
        vistos.add(url);
        const cur = c.querySelector('.poly-price__current');
        const preco = cur ? num(cur.querySelector('.andes-money-amount__fraction')) + num(cur.querySelector('.andes-money-amount__cents')) / 100 : null;
        const img = c.querySelector('img');
        const parc = c.querySelector('.poly-price__installments')?.innerText.replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
        return {
          nome: a.innerText.trim(),
          preco: preco || null,
          parcelado: parc || null,
          imagem: img?.getAttribute('data-src') || img?.src || null,
          url,
          nota: Number(c.querySelector('.poly-reviews__rating')?.innerText.replace(',', '.')) || null,
          avaliacoes: Number(c.querySelector('.poly-reviews__total')?.innerText.replace(/\D/g, '')) || null,
          vendedor: c.querySelector('.poly-component__seller')?.innerText.replace(/^Por\s+/i, '').trim() || null,
          patrocinado: /patrocinado/i.test(c.innerText.slice(0, 60)),
          frete: /grátis|gratis/i.test(c.querySelector('.poly-component__shipping')?.innerText || '') ? 'Frete grátis' : null,
        };
      }).filter(Boolean);
    },
  },
  {
    id: 'amazon', cat: ['geral'], curada: true,
    nome: 'Amazon.com.br',
    url: (q) => `https://www.amazon.com.br/s?k=${encodeURIComponent(q)}`,
    extrair: () => {
      const brl = (s) => (s ? Number(s.replace(/[^\d,]/g, '').replace(',', '.')) || null : null);
      const porAsin = new Map();
      for (const d of document.querySelectorAll('div[data-component-type="s-search-result"][data-asin]')) {
        const asin = d.dataset.asin;
        if (!asin) continue;
        const patrocinado = !!d.querySelector('.puis-sponsored-label-text, [aria-label*="Patrocinado"]');
        if (porAsin.has(asin)) { if (!patrocinado) porAsin.get(asin).patrocinado = false; continue; }
        const aval = d.querySelector('[aria-label*="avalia"]')?.getAttribute('aria-label') || d.querySelector('a[href*="customerReviews"] span')?.textContent || '';
        porAsin.set(asin, {
          nome: d.querySelector('h2')?.innerText.trim(),
          preco: brl(d.querySelector('.a-price:not(.a-text-price) .a-offscreen')?.textContent),
          parcelado: null,
          imagem: d.querySelector('img.s-image')?.src || null,
          url: `https://www.amazon.com.br/dp/${asin}`,
          nota: brl(d.querySelector('.a-icon-alt')?.textContent?.split(' ')[0]),
          avaliacoes: Number(aval.replace(/\D/g, '')) || null,
          vendedor: null,
          patrocinado,
          frete: /prime/i.test(d.innerText) ? 'Prime' : null,
        });
      }
      return [...porAsin.values()];
    },
  },
  {
    id: 'kabum', cat: ['eletronicos', 'eletro', 'casa'], curada: true,
    nome: 'KaBuM!',
    url: (q) => `https://www.kabum.com.br/busca/${slug(q)}`,
    esperar: 'a[href*="/produto/"]',
    esperarMs: 4000, // loja de tecnologia: fora disso cai numa categoria sem lista — não vale esperar muito
    extrair: () => {
      // busca e páginas de categoria guardam a lista em lugares diferentes (às vezes como texto JSON)
      const nd = JSON.parse(document.getElementById('__NEXT_DATA__')?.textContent || '{}');
      let lista = [];
      const visita = (o, prof = 0) => {
        if (lista.length || prof > 8 || !o) return;
        if (typeof o === 'string' && o.length > 200 && /priceWithDiscount/.test(o)) { try { return visita(JSON.parse(o), prof + 1); } catch { return; } }
        if (Array.isArray(o)) { if (o[0] && typeof o[0] === 'object' && 'priceWithDiscount' in o[0] && 'friendlyName' in o[0]) { lista = o; return; } o.forEach((x) => visita(x, prof + 1)); return; }
        if (typeof o === 'object') for (const k in o) visita(o[k], prof + 1);
      };
      visita(nd?.props?.pageProps);
      if (!lista.length) {
        // página de categoria: produtos carregados depois — lê os cartões visíveis
        const brl = (s) => (s ? Number(s.replace(/[^\d,]/g, '').replace(',', '.')) || null : null);
        const vistos = new Set();
        return [...document.querySelectorAll('a[href*="/produto/"]')].map((a) => {
          const card = a.closest('article') || a;
          const url = a.href.split('?')[0];
          if (vistos.has(url)) return null;
          const t = card.innerText.replace(/\s+/g, ' ');
          const precos = [...t.replace(/\d{1,2}\s*x\s*(de)?\s*R\$\s?[\d.]+,\d{2}/gi, ' ').matchAll(/R\$ ?([\d.]+,\d{2})/g)].map((m) => brl(m[1])); // sem valores de parcela
          const nome = card.querySelector('.nameCard, h2, h3, [class*="name"]')?.innerText.trim() || card.querySelector('img')?.alt;
          if (!nome || !precos.length) return null;
          vistos.add(url);
          const pix = t.match(/R\$ ?([\d.]+,\d{2})\s*À vista/i);
          return { nome, preco: pix ? brl(pix[1]) : Math.min(...precos), parcelado: t.match(/\d+x de R\$ ?[\d.]+,\d{2}/)?.[0] || null, imagem: card.querySelector('img')?.src || null, url, nota: null, avaliacoes: null, vendedor: null, patrocinado: false, frete: null };
        }).filter(Boolean);
      }
      return lista.filter((x) => x.available !== false).map((x) => ({
        nome: x.name,
        preco: x.priceWithDiscount || x.price || null,
        parcelado: x.maxInstallment || null,
        imagem: x.thumbnail || x.image || null,
        url: `https://www.kabum.com.br/produto/${x.code}/${x.friendlyName}`,
        nota: x.ratingCount ? x.rating : null,
        avaliacoes: x.ratingCount || null,
        vendedor: x.sellerName || null,
        patrocinado: false,
        frete: null,
      }));
    },
  },
  {
    id: 'americanas', cat: ['geral'], curada: true,
    nome: 'Americanas',
    url: (q) => `https://www.americanas.com.br/s?q=${encodeURIComponent(q)}`,
    esperar: 'a[href$="/p"]',
    extrair: () => {
      const brl = (s) => (s ? Number(s.replace(/[^\d,]/g, '').replace(',', '.')) || null : null);
      const vistos = new Set();
      return [...document.querySelectorAll('a[href$="/p"]')].map((a) => {
        if (vistos.has(a.href)) return null;
        const card = a.closest('article, li, [class*="roduct"]') || a;
        const t = card.innerText.replace(/\s+/g, ' ');
        const pix = t.match(/R\$ ?([\d.]+,\d{2}) no Pix/i);
        const primeiro = t.match(/R\$ ?([\d.]+,\d{2})/);
        const nome = card.querySelector('h3, h2, [class*="name"], [class*="Name"]')?.innerText.trim() || card.querySelector('img')?.alt;
        if (!nome || !primeiro) return null;
        vistos.add(a.href);
        const parc = t.match(/em (\d+x de R\$ ?[\d.]+,\d{2}[^R]*?sem juros)/i);
        return {
          nome,
          preco: brl(pix?.[1] || primeiro[1]),
          parcelado: parc ? parc[1] : null,
          imagem: card.querySelector('img')?.src || null,
          url: a.href,
          nota: null,
          avaliacoes: null,
          vendedor: null,
          patrocinado: /patrocinado/i.test(t),
          frete: null,
        };
      }).filter(Boolean);
    },
  },

  // ---------- comparadores: uma busca cobre dezenas de lojas (inclusive Magalu, Fast Shop, Casas Bahia) ----------
  {
    id: 'google', cat: ['geral'],
    nome: 'Google Shopping',
    comparador: true,
    pausaMs: 2500, // os cartões aparecem depois do carregamento
    url: (q) => `https://www.google.com/search?tbm=shop&hl=pt-BR&gl=br&q=${encodeURIComponent(q)}`,
    extrair: () => {
      const brl = (s) => Number(s.replace(/[^\d,]/g, '').replace(',', '.')) || null;
      const precoRe = /^R\$\s?[\d.]+(,\d{2})?$/;
      const cand = [...document.querySelectorAll('div, li')].filter((el) => {
        const t = el.innerText || '';
        const n = (t.match(/R\$\s?[\d.]+,\d{2}/g) || []).length;
        return n >= 1 && n <= 3 && t.length > 30 && t.length < 450 && el.querySelector('img') && (el.closest('a[href]') || el.querySelector('a[href]'));
      });
      const cards = cand.filter((el) => !cand.some((o) => o !== el && el.contains(o)));
      const vistos = new Set();
      return cards.map((el) => {
        // pedaços de texto do cartão, na ordem
        const seg = [];
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const s = w.currentNode.textContent.trim(); if (s) seg.push(s); }
        const iPreco = seg.findIndex((s) => precoRe.test(s));
        if (iPreco < 0) return null;
        const antes = seg.slice(0, iPreco).filter((s) => !/^(Promoção|Patrocinado|São Paulo|Usado|Recondicionado)$|violation|denunciar|^Preço normal/i.test(s));
        const nome = antes.sort((a, b) => b.length - a.length)[0];
        let k = iPreco + 1;
        while (k < seg.length && /^R\$|^\d+%|^-\d|^Preço normal|^Era /i.test(seg[k])) k++; // preço antigo / desconto
        const loja = seg[k] && !/^\(|^\d|grátis|retir|entrega|frete/i.test(seg[k]) ? seg[k] : null;
        const aval = seg.slice(k).find((s) => /^\([\d.,]+k?\+?\)$/i.test(s));
        const a = el.closest('a[href]') || el.querySelector('a[href]');
        const img = el.querySelector('img');
        if (!nome || !loja || vistos.has(nome + loja)) return null;
        vistos.add(nome + loja);
        return {
          nome,
          preco: brl(seg[iPreco]),
          imagem: img?.src && !img.src.startsWith('data:image/gif') && img.src.length < 30000 ? img.src : null,
          url: a.href,
          lojaReal: loja,
          avaliacoes: aval ? Math.round(parseFloat(aval.replace(/[()+]/g, '').replace(',', '.')) * (/k/i.test(aval) ? 1000 : 1)) : null,
          nota: null,
          usado: /usado|recondicionado/i.test(el.innerText),
          frete: seg.slice(k).find((s) => /grátis/i.test(s)) ? 'Frete grátis' : null,
          patrocinado: /patrocinado/i.test(el.innerText),
        };
      }).filter(Boolean);
    },
  },
  {
    id: 'zoom', cat: ['geral'],
    nome: 'Zoom',
    comparador: true,
    url: (q) => `https://www.zoom.com.br/search?q=${encodeURIComponent(q)}`,
    extrair: () => {
      const nd = JSON.parse(document.getElementById('__NEXT_DATA__')?.textContent || '{}');
      const hits = nd?.props?.initialReduxState?.hits?.hits || [];
      return hits.filter((h) => h.price).map((h) => ({
        nome: h.name,
        preco: h.price,
        imagem: h.image || null,
        url: 'https://www.zoom.com.br' + h.url,
        lojaReal: h.bestOffer?.merchantName || null,
        lojasComparadas: h.storeCount || null,
        outrasLojas: [...new Set((h.merchants || []).map((m) => m.name))].slice(0, 8),
        nota: h.rating?.value ?? h.ratingValue ?? null,
        avaliacoes: h.rating?.count ?? h.reviewCount ?? null,
        patrocinado: !!h.sponsored,
        frete: null,
      }));
    },
  },

  // ---------- lojas diretas lidas pelo Chrome (protegidas contra leitura simples) ----------
  ...[
    // geral / eletrônicos
    { id: 'carrefour', nome: 'Carrefour', cat: ['geral'], pausaMs: 1500, url: (q) => `https://www.carrefour.com.br/busca/${encodeURIComponent(q)}` },
    { id: 'pichau', nome: 'Pichau', cat: ['eletronicos'], pausaMs: 2500, url: (q) => `https://www.pichau.com.br/search?q=${encodeURIComponent(q)}` },
    { id: 'terabyte', nome: 'Terabyte', cat: ['eletronicos'], url: (q) => `https://www.terabyteshop.com.br/busca?str=${encodeURIComponent(q)}`, esperarMs: 3000 },
    { id: 'kalunga', nome: 'Kalunga', cat: ['eletronicos', 'escritorio'], pausaMs: 1500, url: (q) => `https://www.kalunga.com.br/busca/1?q=${encodeURIComponent(q)}` },
    // beleza e farmácia
    { id: 'kscosmeticos', nativeApi: 'ks-html', nome: 'KS Cosméticos', cat: ['beleza'], pausaMs: 2000, url: (q) => `https://kscosmeticos.com.br/produtos?q=${encodeURIComponent(q)}` },
    { id: 'boticario', nome: 'O Boticário', cat: ['beleza'], oficial: true, pausaMs: 2500, url: (q) => `https://www.boticario.com.br/busca?q=${encodeURIComponent(q)}` },
    { id: 'sephora', nome: 'Sephora', cat: ['beleza'], pausaMs: 2000, url: (q) => `https://www.sephora.com.br/search?q=${encodeURIComponent(q)}` },
    { id: 'belezanaweb', nativeApi: 'blw-html', nome: 'Beleza na Web', cat: ['beleza'], pausaMs: 2000, url: (q) => `https://www.belezanaweb.com.br/busca?q=${encodeURIComponent(q)}` },
    { id: 'drogasil', nome: 'Drogasil', cat: ['saude', 'beleza'], pausaMs: 4000, url: (q) => `https://www.drogasil.com.br/search?w=${encodeURIComponent(q)}` },
    { id: 'drogaraia', nome: 'Droga Raia', cat: ['saude', 'beleza'], pausaMs: 4000, url: (q) => `https://www.drogaraia.com.br/search?w=${encodeURIComponent(q)}` },
    { id: 'panvel', nome: 'Panvel', cat: ['saude', 'beleza'], pausaMs: 2000, url: (q) => `https://www.panvel.com/panvel/buscarProduto.do?termoPesquisa=${encodeURIComponent(q)}` },
    // casa, móveis, construção
    { id: 'leroy', nome: 'Leroy Merlin', cat: ['casa', 'ferramentas'], pausaMs: 2000, url: (q) => `https://www.leroymerlin.com.br/search?term=${encodeURIComponent(q)}` },
    { id: 'madeira', nome: 'MadeiraMadeira', cat: ['casa', 'moveis'], pausaMs: 2000, url: (q) => `https://www.madeiramadeira.com.br/busca?q=${encodeURIComponent(q)}` },
    { id: 'mobly', nome: 'Mobly', cat: ['moveis'], pausaMs: 2000, url: (q) => `https://www.mobly.com.br/catalogsearch/result/?q=${encodeURIComponent(q)}` },
    { id: 'havan', nome: 'Havan', cat: ['casa', 'eletro'], pausaMs: 2000, url: (q) => `https://www.havan.com.br/catalogsearch/result/?q=${encodeURIComponent(q)}` },
    // moda e esporte
    { id: 'nike', nome: 'Nike', cat: ['moda', 'esporte'], oficial: true, pausaMs: 2500, url: (q) => `https://www.nike.com.br/nav?busca=${encodeURIComponent(q)}` },
    {
      id: 'centauro', nome: 'Centauro', cat: ['esporte', 'moda'], pausaMs: 2500, url: (q) => `https://www.centauro.com.br/busca/${slug(q)}`,
      // A vitrine visual mistura banners com produtos; os dados estruturados (schema.org Product) trazem só produtos.
      // Eles não têm link: o link vem do cartão cujo endereço termina no código do modelo (mpn) e, se der, na cor (resto do sku).
      extrair: () => {
        const produtos = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => {
          try { const j = JSON.parse(s.textContent); return (Array.isArray(j) ? j : [j]).filter((x) => x && x['@type'] === 'Product'); } catch { return []; }
        });
        const links = [...document.querySelectorAll('a[href*=".html"]')];
        const vistos = new Set();
        return produtos.map((p) => {
          const mpn = String(p.mpn || '').toLowerCase();
          if (!mpn || vistos.has(mpn + p.sku)) return null;
          const cor = String(p.sku || '').slice(mpn.length);
          const doModelo = links.filter((a) => a.pathname.toLowerCase().endsWith(`-${mpn}.html`));
          const a = doModelo.find((l) => cor && new URLSearchParams(l.search).get('cor') === cor) || doModelo[0];
          if (!a) return null;
          vistos.add(mpn + p.sku);
          const o = p.offers || {};
          const preco = Number(o.lowPrice ?? o.price) || null;
          const r = p.aggregateRating || {};
          return {
            nome: p.name, preco, precoDe: Number(o.highPrice) > preco ? Number(o.highPrice) : null,
            imagem: (Array.isArray(p.image) ? p.image[0] : p.image) || null, url: a.href,
            nota: Number(r.ratingValue) || null, avaliacoes: Number(r.reviewCount || r.ratingCount) || null,
            vendedor: null, marca: p.brand?.name || null, patrocinado: false, frete: null,
          };
        }).filter(Boolean);
      },
    },
    { id: 'decathlon', nome: 'Decathlon', cat: ['esporte'], pausaMs: 2500, url: (q) => `https://www.decathlon.com.br/pesquisa/?q=${encodeURIComponent(q)}` },
    // pet
    { id: 'petz', nome: 'Petz', cat: ['pet'], pausaMs: 2000, url: (q) => `https://www.petz.com.br/busca?q=${encodeURIComponent(q)}` },
    { id: 'petlove', nome: 'Petlove', cat: ['pet'], pausaMs: 2000, url: (q) => `https://www.petlove.com.br/busca?q=${encodeURIComponent(q)}` },
  ].map((l) => ({ ...l, curada: true, extrair: cartoesGenericos, ...(l.extrair && { extrair: l.extrair }) })),

  // ---------- lojas VTEX: busca pública oficial, sem abrir navegador (rápido) ----------
  ...[
    // beleza
    ['epoca', 'Época Cosméticos', 'www.epocacosmeticos.com.br', ['beleza']],
    ['oceane', 'Océane', 'www.oceane.com.br', ['beleza'], true],
    ['creamy', 'Creamy', 'www.creamy.com.br', ['beleza'], true],
    ['davines', 'Davines Brasil', 'www.davines.com.br', ['beleza'], true],
    ['dermage', 'Dermage', 'www.dermage.com.br', ['beleza', 'saude'], true],
    // farmácia
    ['drogariasp', 'Drogaria São Paulo', 'www.drogariasaopaulo.com.br', ['saude', 'beleza']],
    ['paguemenos', 'Pague Menos', 'www.paguemenos.com.br', ['saude', 'beleza']],
    ['pacheco', 'Drogarias Pacheco', 'www.drogariaspacheco.com.br', ['saude', 'beleza']],
    ['venancio', 'Drogaria Venancio', 'www.drogariavenancio.com.br', ['saude', 'beleza']],
    ['farmaciasapp', 'Farmácias App', 'www.farmaciasapp.com.br', ['saude']],
    ['extrafarma', 'Extrafarma', 'www.extrafarma.com.br', ['saude', 'beleza']],
    ['drogaleste', 'Drogaleste', 'www.drogaleste.com.br', ['saude', 'beleza']],
    // suplementos (lojas oficiais das marcas)
    ['maxtitanium', 'Max Titanium', 'www.maxtitanium.com.br', ['saude'], true],
    ['probiotica', 'Probiótica', 'www.probiotica.com.br', ['saude'], true],
    ['nutrify', 'Nutrify', 'www.nutrify.com.br', ['saude'], true],
    // casa e eletro (várias são lojas oficiais das marcas)
    ['brastemp', 'Brastemp', 'www.brastemp.com.br', ['casa', 'eletro'], true],
    ['consul', 'Consul', 'www.consul.com.br', ['casa', 'eletro'], true],
    ['polishop', 'Polishop', 'www.polishop.com.br', ['casa', 'eletro']],
    ['oster', 'Oster', 'www.oster.com.br', ['casa', 'eletro'], true],
    ['arno', 'Arno', 'www.arno.com.br', ['casa', 'eletro'], true],
    ['britania', 'Britânia', 'www.britania.com.br', ['casa', 'eletro', 'eletronicos'], true],
    ['webcontinental', 'WebContinental', 'www.webcontinental.com.br', ['casa', 'eletro', 'eletronicos']],
    ['casaevideo', 'Casa&Vídeo', 'www.casaevideo.com.br', ['casa', 'eletro', 'eletronicos']],
    ['lebiscuit', 'Le Biscuit', 'www.lebiscuit.com.br', ['casa', 'eletro', 'eletronicos', 'infantil']],
    ['mondial', 'Mondial', 'www.mondial.com.br', ['casa', 'eletro'], true],
    // construção e ferramentas
    ['queroquero', 'Quero-Quero', 'www.queroquero.com.br', ['ferramentas', 'casa', 'eletro', 'moveis']],
    ['telhanorte', 'Telhanorte', 'www.telhanorte.com.br', ['ferramentas', 'casa']],
    // eletrônicos
    ['trocafone', 'Trocafone', 'www.trocafone.com.br', ['eletronicos']],
    ['philco', 'Philco', 'www.philco.com.br', ['eletronicos', 'eletro'], true],
    ['motorola', 'Motorola', 'www.motorola.com.br', ['eletronicos'], true],
    ['ibyte', 'iByte', 'www.ibyte.com.br', ['eletronicos']],
    ['obabox', 'Obabox', 'www.obabox.com.br', ['eletronicos', 'eletro']],
    // moda e esporte
    ['aramis', 'Aramis / Urban', 'www.aramis.com.br', ['moda'], true],
    ['malwee', 'Malwee / Basicamente', 'www.malwee.com.br', ['moda'], true],
    ['columbia', 'Columbia Brasil', 'www.columbiasportswear.com.br', ['moda', 'esporte'], true],
    ['thenorthface', 'The North Face Brasil', 'www.thenorthface.com.br', ['moda', 'esporte'], true],
    ['cea', 'C&A', 'www.cea.com.br', ['moda']],
    ['hering', 'Hering', 'www.hering.com.br', ['moda'], true],
    ['olympikus', 'Olympikus', 'www.olympikus.com.br', ['esporte', 'moda'], true],
    ['mizuno', 'Mizuno', 'www.mizuno.com.br', ['esporte', 'moda'], true],
    ['asics', 'Asics', 'www.asics.com.br', ['esporte', 'moda'], true],
    ['osklen', 'Osklen', 'www.osklen.com.br', ['moda'], true],
    ['farmrio', 'FARM Rio', 'www.farmrio.com.br', ['moda'], true],
    ['animale', 'Animale', 'www.animale.com.br', ['moda'], true],
    ['kipling', 'Kipling', 'www.kipling.com.br', ['moda'], true],
    ['vivara', 'Vivara', 'www.vivara.com.br', ['moda'], true],
    ['tf', 'Track&Field', 'www.tf.com.br', ['esporte', 'moda']],
    ['newbalance', 'New Balance', 'www.newbalance.com.br', ['esporte', 'moda'], true],
    ['fila', 'Fila', 'www.fila.com.br', ['esporte', 'moda'], true],
    ['underarmour', 'Under Armour', 'www.underarmour.com.br', ['esporte', 'moda'], true],
    // pet, infantil, mercado
    ['cobasi', 'Cobasi', 'www.cobasi.com.br', ['pet']],
    ['rihappy', 'Ri Happy', 'www.rihappy.com.br', ['infantil']],
    ['pbkids', 'PBKids', 'www.pbkids.com.br', ['infantil']],
    ['atacadao', 'Atacadão', 'www.atacadao.com.br', ['mercado']],
  ].map(([id, nome, host, cat, oficial]) => ({
    id, nome, cat, oficial: !!oficial, curada: true, api: 'vtex',
    url: (q) => `https://${host}/busca?ft=${encodeURIComponent(q)}`,
    apiUrl: (q) => `https://${host}/api/catalog_system/pub/products/search?ft=${encodeURIComponent(q)}&_from=0&_to=14`,
  })),

  // ---------- lojas Shopify: busca pública oficial ----------
  ...[
    ['insider', 'Insider', 'www.insiderstore.com.br', ['moda'], true],
    ['minimalclub', 'Minimal Club', 'minimalclub.com.br', ['moda'], true],
    ['uvline', 'UV.LINE', 'www.uvline.com.br', ['moda', 'esporte'], true],
    ['sallve', 'Sallve', 'www.sallve.com.br', ['beleza'], true],
  ].map(([id, nome, host, cat, oficial]) => ({
    id, nome, cat, oficial: !!oficial, curada: true, api: 'shopify', host,
    url: (q) => `https://${host}/search?q=${encodeURIComponent(q)}`,
    apiUrl: (q) => `https://${host}/search/suggest.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=10`,
  })),
];

export const LOJAS_SO_ATALHO = ['Magalu', 'Casas Bahia', 'Shopee'];

// Executa a busca numa loja usando um contexto do Playwright já aberto.
export async function buscarNaLoja(ctx, loja, termo, { limite = 12, timeout = 40000 } = {}) {
  const t0 = Date.now();
  if (loja.api) {
    try {
      const itens = (await (loja.api === 'vtex' ? lerVtex : lerShopify)(loja, termo)).filter((i) => i.nome && i.url).slice(0, limite);
      return { loja: loja.nome, id: loja.id, ok: true, ms: Date.now() - t0, urlBusca: loja.url(termo), itens };
    } catch (e) {
      return { loja: loja.nome, id: loja.id, ok: false, erro: e.message.split('\n')[0], ms: Date.now() - t0, itens: [] };
    }
  }
  const page = await ctx.newPage();
  try {
    // espera só a resposta começar; o HTML a gente espera com folga, sem derrubar a busca se demorar
    const abrir = async () => {
      const r = await page.goto(loja.url(termo), { waitUntil: 'commit', timeout });
      await page.waitForLoadState('domcontentloaded', { timeout: 20000 }).catch(() => {});
      return r;
    };
    let resp;
    try { resp = await abrir(); } catch { await page.waitForTimeout(1000); resp = await abrir(); } // uma nova tentativa
    if ((resp?.status() ?? 0) === 503) { // bloqueio passageiro (comum na Amazon): tenta de novo uma vez
      await page.waitForTimeout(1500);
      resp = await abrir();
    }
    const status = resp?.status() ?? 0;
    const urlFinal = page.url();
    if (/account-verification|captcha|validateCaptcha|google\.[a-z.]+\/sorry\//i.test(urlFinal)) {
      return { loja: loja.nome, id: loja.id, ok: false, verificar: true, erro: 'a loja pediu para confirmar que você não é robô', ms: Date.now() - t0, itens: [] };
    }
    if (status >= 400) {
      return { loja: loja.nome, id: loja.id, ok: false, erro: `a loja bloqueou o acesso (${status})`, ms: Date.now() - t0, itens: [] };
    }
    if (loja.esperar) await page.waitForSelector(loja.esperar, { timeout: loja.esperarMs || 12000 }).catch(() => {});
    // ESPERA INTELIGENTE: lê a página a cada 300 ms e para assim que os produtos aparecem e param de mudar
    // (antes: pausa fixa de 2–4 s por loja). Teto = pausa antiga + folga, para sites lentos.
    const teto = Date.now() + Math.max(2500, (loja.pausaMs || 800) + 2500);
    const ler = async () => (await page.evaluate(loja.extrair).catch(() => [])).filter((i) => i.nome && i.url && !(i.preco <= 0));
    let itens = await ler(), anterior = -1, estavel = 0;
    while (Date.now() < teto) {
      if (itens.length >= limite && itens.length === anterior) break; // cheio e estável
      if (itens.length && itens.length === anterior && ++estavel >= 2) break; // parou de crescer
      if (itens.length !== anterior) estavel = 0;
      anterior = itens.length;
      await page.waitForTimeout(300);
      itens = await ler();
    }
    return { loja: loja.nome, id: loja.id, ok: true, ms: Date.now() - t0, urlBusca: loja.url(termo), itens: itens.slice(0, limite) };
  } catch (e) {
    return { loja: loja.nome, id: loja.id, ok: false, erro: e.message.split('\n')[0], ms: Date.now() - t0, itens: [] };
  } finally {
    await page.close().catch(() => {});
  }
}
