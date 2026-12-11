// Runs only in the bundled research frame. Remote merchant pages NEVER receive this bridge.
(() => {
  const host = window.parent.MizanApp; if (!host) return;
  const rpc = host.device.call, native = host.device.available;
  const originalFetch = window.fetch.bind(window);
  const ok = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  const readHistory = host.history;
  const saveHistory = (list) => localStorage.setItem('mizan:mobile-history', JSON.stringify(list.slice(0, 100)));
  const browserStores = () => JSON.parse(localStorage.getItem('mizan:browser-stores') || '["ml","amazon","kabum","zoom"]');
  const active = new Set(), collecting = new Set();
  async function settle(data, results, query) {
    if(!data.ticket)return;
    const IA=window.MizanAoVivo;
    const items=results.flatMap((r)=>(r.itens||[]).map((i)=>IA.prepararItem(i,r,query)));
    const success=!!IA.melhorDaParte({termo:query,itens:items}).melhor;
    await rpc('settleSearch',{ticket:data.ticket,success});
    window.parent.dispatchEvent(new Event('mizan:wallet'));
  }
  class DeviceEvents extends EventTarget {
    constructor(url) {
      super(); this.id = crypto.randomUUID(); this.closed = false; active.add(this);
      const u = new URL(url, location.href);
      const results=[];
      rpc('search', { query: u.searchParams.get('q'), browserStores: browserStores(), cats: (u.searchParams.get('cats')||'').split(',').filter(Boolean), all: u.searchParams.get('todas')==='1' }, (event, data) => {
        if(event==='loja')results.push(data);
        if(event==='fim'){settle(data,results,u.searchParams.get('q')).then(()=>{if(!this.closed)this.dispatchEvent(new MessageEvent(event,{data:JSON.stringify(data)}));}).catch(()=>{this.onerror?.(new Error('device_error'));});return;}
        if (!this.closed) this.dispatchEvent(new MessageEvent(event, { data: JSON.stringify(data) }));
      }, this.id).catch((e) => { if (!this.closed) { window.parent.MizanApp.toast?.(e.message); this.onerror?.(e); } });
    }
    close() { if (this.closed) return; this.closed = true; active.delete(this); rpc('cancel', { id: this.id }).catch(() => {}); }
  }
  window.EventSource = DeviceEvents;
  const collect = (query) => new Promise((resolve, reject) => {
    const results = [], id = crypto.randomUUID(); collecting.add(id);
    rpc('search', { query, browserStores: browserStores() }, (event, data) => { if (event === 'loja') results.push(data); if (event === 'fim') { collecting.delete(id); settle(data,results,query).then(()=>resolve(results)).catch(reject); } }, id).catch((e)=>{ collecting.delete(id); reject(e); });
  });
  window.MizanCancelSearch = () => { for(const source of [...active])source.close(); for(const id of collecting)rpc('cancel',{id}).catch(()=>{}); collecting.clear(); };
  async function alternatives(query) {
    const w = await rpc('wallet');
    if (!w.unlimited && w.available < 2) return { erro: host.translate?.('insufficient_credits') || 'insufficient_credits' };
    if (!await host.confirmCost(2)) return { erro: host.translate?.('cancel') || 'cancelled' };
    const IA = window.MizanAoVivo, helpers = window.MizanSimilarHelpers;
    if (!helpers) return { erro: 'Build Android assets before using the comparison.' };
    const originalResults = await collect(query), part = { termo: query, itens: originalResults.flatMap((r) => (r.itens || []).map((i) => IA.prepararItem(i, r, query))) };
    const ref = IA.melhorDaParte(part).melhor; if (!ref) return { erro: host.translate('noOffers') };
    const niche = helpers.nicho(query, ref.nome); if (!niche) return { erro: host.translate('unknownNiche') };
    const brand = helpers.marcaDe(query) || helpers.marcaDe(ref.nome), results = await collect(niche);
    const raw = results.flatMap((r) => (r.itens || []).map((i) => IA.prepararItem(i, r, niche)));
    const filtered = IA.melhorDaParte({ termo: niche, itens: raw }).ofertas;
    const groups = new Map(), low = ref.preco * .55, high = ref.preco * 1.7;
    for (const item of filtered) {
      const b = helpers.marcaDe(item.nome, item.marca); if (!b || b === brand || item.preco < low || item.preco > high) continue;
      const score = (item.nota ? item.nota / 5 : .7) * Math.log10(10 + (item.avaliacoes || 0)) - Math.abs(Math.log(item.preco / ref.preco)) * .4;
      if (!groups.has(b) || score > groups.get(b).score) groups.set(b, { item, score });
    }
    return { termo: query, nicho: niche, faixa: [low, high], marcasEncontradas: groups.size,
      original: { ...ref, marca: brand, atributos: IA.atributos(ref.nome) },
      alternativas: [...groups].sort((a,b) => b[1].score-a[1].score).slice(0,4).map(([marca,{item}]) => ({ ...item, marca, selo: item.conf.rotulo, atributos: IA.atributos(item.nome) })) };
  }
  window.fetch = async (input, options = {}) => {
    const u = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (!u.pathname.startsWith('/api/')) return originalFetch(input, options);
    const path = u.pathname, method = (options.method || 'GET').toUpperCase();
    try {
      if (path === '/api/status') return ok(await rpc('status'));
      if (path === '/api/historico') {
        let list = readHistory();
        if (method === 'POST' && localStorage.getItem('mizan:remember') === 'true') {
          const e = JSON.parse(options.body), old = list.find((h) => h.termo === e.termo);
          list = [{ ...e, quando: new Date().toISOString(), vezes: (old?.vezes || 0)+1, favorito: old?.favorito || false, precoAnterior: old?.resumo?.menor || null }, ...list.filter((h) => h.termo !== e.termo)]; saveHistory(list);
        }
        if (method === 'DELETE') { list = u.searchParams.has('termo') ? list.filter((h) => h.termo !== u.searchParams.get('termo')) : []; saveHistory(list); }
        if (u.searchParams.has('favorito')) { const term = u.searchParams.get('favorito'); const h = list.find((h) => h.termo.toLowerCase() === term.toLowerCase()); if (h) { if (!h.favorito) await rpc('addWatch', { query: h.termo, hours: 6 }); h.favorito = !h.favorito; saveHistory(list); } }
        return ok(method === 'POST' ? { ok: true } : list);
      }
      if (path === '/api/painel' || path === '/api/vigia') {
        const [watches, alerts] = await Promise.all([rpc('watches'),rpc('alerts')]);
        return ok({ alertas: alerts.map((a) => ({ ...a, termo:a.query,de:a.previous,por:a.price,loja:a.store,quando:new Date(a.created).toISOString() })), naoLidos:alerts.length, monitorados:watches.map((w) => ({ termo:w.query,resumo:w.last?{menor:w.last,loja:w.store}:null })), recentes:readHistory().slice(0,8), populares:[], descontos:[], sugestoes:[], porTermo:{}, ultimaRodada:null });
      }
      if (path === '/api/similares') return ok(await alternatives(u.searchParams.get('q')));
      if (path === '/api/sugerir') {
        const query=(u.searchParams.get('q')||'').toLowerCase();
        return ok(readHistory().filter((h)=>h.termo.toLowerCase().includes(query)).slice(0,8).map((h)=>({texto:h.termo,fonte:'historico'})));
      }
      if (path === '/api/corrigir') return ok([]);
      if (path === '/api/metricas') return ok([]);
      return ok({ ok:false, erro:host.translate('android_required') }, 501);
    } catch(e) { host.toast?.(e.message); return ok({ erro:host.translate?.(e.message)||e.message }, 503); }
  };
  // Helper functions are copied from the original model into this local asset at build time.
  if (native) { const s = document.createElement('script'); s.src='native/similar-helpers.js'; document.head.append(s); }
  document.addEventListener('click', async (event) => {
    const a = event.target.closest('a[href]'); if (!a || !/^https:\/\//.test(a.href)) return;
    // Keep shopping links out of the trusted app origin and its native message bridge.
    a.target = '_blank'; a.rel='noopener noreferrer';
  }, true);
})();
