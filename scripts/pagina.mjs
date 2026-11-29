// Abre páginas de loja no Chrome real (Amazon, Mercado Livre, Magalu etc. bloqueiam leitura simples)
// e extrai os dados de produto que a própria loja publica (JSON-LD schema.org / Open Graph).
//
// Uso:   node scripts/pagina.mjs <url> [<url> ...]
//        VER=1 node scripts/pagina.mjs <url>     → abre o Chrome visível (útil se pedir verificação)
// Saída: um JSON por URL no terminal; texto e HTML completos em .cache/paginas/ para consulta.
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const CACHE = join(dirname(fileURLToPath(import.meta.url)), '..', '.cache', 'paginas');
mkdirSync(CACHE, { recursive: true });

const urls = process.argv.slice(2).filter((u) => /^https?:\/\//.test(u));
if (!urls.length) {
  console.error('uso: node scripts/pagina.mjs <url> [<url> ...]');
  process.exit(1);
}

const browser = await chromium.launch({
  channel: 'chrome', // usa o Google Chrome instalado — não baixa navegador
  headless: !process.env.VER,
  args: ['--disable-blink-features=AutomationControlled'],
});
const ctx = await browser.newContext({
  locale: 'pt-BR',
  timezoneId: 'America/Sao_Paulo',
  viewport: { width: 1366, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});

for (const url of urls) {
  const page = await ctx.newPage();
  const slug = url.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').slice(0, 90);
  const out = { url };
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(3500);
    out.status = resp?.status() ?? null;
    out.urlFinal = page.url();
    out.titulo = await page.title();

    const dados = await page.evaluate(() => {
      const meta = (p) => document.querySelector(`meta[property="${p}"],meta[name="${p}"],meta[itemprop="${p}"]`)?.content || null;
      // JSON-LD: procura objetos do tipo Product (inclusive dentro de @graph / listas)
      const produtos = [];
      const visita = (o) => {
        if (!o || typeof o !== 'object') return;
        if (Array.isArray(o)) return o.forEach(visita);
        const t = [].concat(o['@type'] || []);
        if (t.includes('Product') || t.includes('ProductGroup')) produtos.push(o);
        if (o['@graph']) visita(o['@graph']);
      };
      document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
        try { visita(JSON.parse(s.textContent)); } catch { /* json-ld quebrado: ignora */ }
      });
      const p = produtos[0];
      const ofertas = p ? [].concat(p.offers?.offers || p.offers || []) : [];
      const img = p && [].concat(p.image || [])[0];
      return {
        produto: p
          ? {
              nome: p.name || null,
              marca: (typeof p.brand === 'object' ? p.brand?.name : p.brand) || null,
              sku: p.sku || p.gtin13 || p.mpn || null,
              imagem: (typeof img === 'object' ? img?.url : img) || null,
              nota: p.aggregateRating?.ratingValue != null ? Number(p.aggregateRating.ratingValue) : null,
              avaliacoes: p.aggregateRating?.reviewCount ?? p.aggregateRating?.ratingCount ?? null,
              ofertas: ofertas.map((o) => ({
                preco: o.price != null ? Number(o.price) : o.lowPrice != null ? Number(o.lowPrice) : null,
                moeda: o.priceCurrency || null,
                disponivel: o.availability ? String(o.availability).split('/').pop() : null,
                vendedor: o.seller?.name || null,
              })),
            }
          : null,
        og: { titulo: meta('og:title'), imagem: meta('og:image'), preco: meta('product:price:amount') || meta('price') },
        // leitura específica por loja (quando não há JSON-LD)
        loja: (() => {
          const txt = (s) => document.querySelector(s)?.textContent.trim().replace(/\s+/g, ' ') || null;
          const num = (s) => (s ? Number(s.replace(/[^\d,]/g, '').replace(',', '.')) || null : null);
          if (location.hostname.includes('amazon.')) {
            const im = document.querySelector('#landingImage');
            return {
              nome: txt('#productTitle'),
              preco: num(txt('#corePrice_feature_div .a-offscreen') || txt('.priceToPay .a-offscreen') || txt('#apex_desktop .a-offscreen')),
              imagem: im?.getAttribute('data-old-hires') || im?.src || null,
              nota: num(txt('#acrPopover .a-icon-alt')?.split(' ')[0]),
              avaliacoes: num(txt('#acrCustomerReviewText')),
              vendedor: txt('#merchantInfoFeature_feature_div .offer-display-feature-text-message') || txt('#sellerProfileTriggerId'),
              enviadoPor: txt('#fulfillerInfoFeature_feature_div .offer-display-feature-text-message'),
            };
          }
          if (location.hostname.includes('mercadoli')) {
            return {
              nome: txt('.ui-pdp-title'),
              preco: Number(document.querySelector('meta[itemprop="price"]')?.content) || null,
              imagem: document.querySelector('.ui-pdp-gallery__figure img')?.src || null,
              nota: num(txt('.ui-pdp-review__rating')),
              avaliacoes: num(txt('.ui-pdp-review__amount')),
              vendedor: txt('.ui-pdp-seller__link-trigger') || txt('.ui-seller-data-header__title'),
            };
          }
          return null;
        })(),
        paginaDeBusca: /\/(busca|search|s)\b|[?&](q|k|keyword)=/.test(location.pathname + location.search),
        // preços em reais que aparecem no texto visível (para conferência manual)
        precosNoTexto: [...new Set((document.body.innerText.replace(/R\$\s+/g, 'R$ ').match(/R\$ ?\d{1,3}(?:\.\d{3})*,\d{2}/g) || []))].slice(0, 12),
        texto: document.body.innerText,
      };
    });

    writeFileSync(join(CACHE, slug + '.txt'), dados.texto);
    writeFileSync(join(CACHE, slug + '.html'), await page.content());
    delete dados.texto;
    Object.assign(out, dados, { textoCompleto: `.cache/paginas/${slug}.txt` });
    if (out.paginaDeBusca) out.aviso = 'página de BUSCA: os dados acima são do 1º resultado — abra a página do produto antes de usar o preço';
    const t = (out.titulo + ' ' + out.urlFinal).toLowerCase();
    if (out.status >= 400 || /captcha|robot|verifica(ç|c)(ã|a)o|acesso negado|access denied/.test(t)) {
      out.bloqueado = 'a loja pediu verificação ou bloqueou — tente VER=1 e resolva manualmente, ou use outra loja';
    }
  } catch (e) {
    out.erro = e.message.split('\n')[0];
  }
  console.log(JSON.stringify(out, null, 2));
  await page.close();
}
await browser.close();
