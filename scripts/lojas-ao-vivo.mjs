// Busca ao vivo nas lojas brasileiras usando o Chrome real.
// Cada loja: url(termo) + extrair() que roda DENTRO da página e devolve itens no formato:
// { nome, preco, precoPix, parcelado, imagem, url, nota, avaliacoes, vendedor, patrocinado }
//
// Funcionam: Mercado Livre, Amazon, KaBuM!, Americanas.
// Bloqueiam até o Chrome real (403): Magalu, Casas Bahia — ficam como atalho no site.

const slug = (t) => t.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-');

export const LOJAS_AO_VIVO = [
  {
    id: 'ml',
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
    id: 'amazon',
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
    id: 'kabum',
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
          const precos = [...t.matchAll(/R\$ ?([\d.]+,\d{2})/g)].map((m) => brl(m[1]));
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
    id: 'americanas',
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
    id: 'google',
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
    id: 'zoom',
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

  // ---------- lojas diretas confiáveis ----------
  ...[
    { id: 'carrefour', nome: 'Carrefour', pausaMs: 1500, url: (q) => `https://www.carrefour.com.br/busca/${encodeURIComponent(q)}` },
    { id: 'pichau', nome: 'Pichau', pausaMs: 2500, url: (q) => `https://www.pichau.com.br/search?q=${encodeURIComponent(q)}` },
    { id: 'terabyte', nome: 'Terabyte', url: (q) => `https://www.terabyteshop.com.br/busca?str=${encodeURIComponent(q)}`, esperarMs: 3000 },
  ].map((l) => ({
    ...l,
    // cartões genéricos: menor bloco com foto, link e 1–3 preços
    extrair: () => {
      const brl = (s) => Number(s.replace(/[^\d,]/g, '').replace(',', '.')) || null;
      const cand = [...document.querySelectorAll('div, li, article')].filter((el) => {
        const t = el.innerText || '';
        const n = (t.match(/R\$\s?[\d.]+,\d{2}/g) || []).length;
        return n >= 1 && n <= 4 && t.length > 20 && t.length < 600 && el.querySelector('img') && el.querySelector(`a[href^="${location.origin}"], a[href^="/"]`);
      });
      const cards = cand.filter((el) => !cand.some((o) => o !== el && el.contains(o)));
      const vistos = new Set();
      return cards.map((el) => {
        const a = el.querySelector(`a[href^="${location.origin}"], a[href^="/"]`);
        if (!a || vistos.has(a.href)) return null;
        const t = el.innerText.replace(/\s+/g, ' ');
        const precos = [...t.matchAll(/R\$\s?([\d.]+,\d{2})/g)].map((m) => brl(m[1]));
        const pix = t.match(/R\$\s?([\d.]+,\d{2})\s*(à vista|no pix|no boleto)/i);
        const nome = (el.querySelector('h2, h3, [class*="name"], [class*="Name"], [class*="title"], [class*="Title"]')?.innerText || el.querySelector('img')?.alt || '').trim();
        if (!nome || nome.length < 8) return null;
        vistos.add(a.href);
        return {
          nome, preco: pix ? brl(pix[1]) : Math.min(...precos),
          parcelado: t.match(/\d+x de R\$\s?[\d.]+,\d{2}[^R]{0,15}/)?.[0]?.trim() || null,
          imagem: el.querySelector('img')?.src || null, url: a.href,
          nota: null, avaliacoes: null, vendedor: null, patrocinado: /patrocinado/i.test(t), frete: null,
        };
      }).filter(Boolean);
    },
  })),
];

export const LOJAS_SO_ATALHO = ['Magalu', 'Casas Bahia', 'Shopee'];

// Executa a busca numa loja usando um contexto do Playwright já aberto.
export async function buscarNaLoja(ctx, loja, termo, { limite = 12, timeout = 25000 } = {}) {
  const t0 = Date.now();
  const page = await ctx.newPage();
  try {
    let resp = await page.goto(loja.url(termo), { waitUntil: 'domcontentloaded', timeout });
    if ((resp?.status() ?? 0) === 503) { // bloqueio passageiro (comum na Amazon): tenta de novo uma vez
      await page.waitForTimeout(1500);
      resp = await page.goto(loja.url(termo), { waitUntil: 'domcontentloaded', timeout });
    }
    if (loja.esperar) await page.waitForSelector(loja.esperar, { timeout: loja.esperarMs || 12000 }).catch(() => {});
    else await page.waitForTimeout(800);
    if (loja.pausaMs) await page.waitForTimeout(loja.pausaMs); // sites que montam os preços depois de abrir
    const status = resp?.status() ?? 0;
    const urlFinal = page.url();
    if (/account-verification|captcha|validateCaptcha/i.test(urlFinal)) {
      return { loja: loja.nome, id: loja.id, ok: false, verificar: true, erro: 'a loja pediu para confirmar que você não é robô', ms: Date.now() - t0, itens: [] };
    }
    if (status >= 400) {
      return { loja: loja.nome, id: loja.id, ok: false, erro: `a loja bloqueou o acesso (${status})`, ms: Date.now() - t0, itens: [] };
    }
    const itens = (await page.evaluate(loja.extrair)).filter((i) => i.nome && i.url).slice(0, limite);
    return { loja: loja.nome, id: loja.id, ok: true, ms: Date.now() - t0, urlBusca: loja.url(termo), itens };
  } catch (e) {
    return { loja: loja.nome, id: loja.id, ok: false, erro: e.message.split('\n')[0], ms: Date.now() - t0, itens: [] };
  } finally {
    await page.close().catch(() => {});
  }
}
