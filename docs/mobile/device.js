(() => {
  const pending = new Map();
  const available = !!window.MizanDevice;
  const emit = (value) => {
    let m; try { m = JSON.parse(value); } catch { return; }
    const p = pending.get(m.id); if (!p) return;
    if (m.event === 'error') { p.reject(new Error(m.data.code)); pending.delete(m.id); return; }
    if (m.event === 'result') { p.resolve(m.data); pending.delete(m.id); return; }
    p.onEvent?.(m.event, m.data);
    if (m.event === 'fim') { p.resolve(m.data); pending.delete(m.id); window.dispatchEvent(new Event('mizan:wallet')); }
  };
  if (available) window.MizanDevice.onmessage = (e) => emit(e.data);
  const call = (cmd, data = {}, onEvent, forcedId) => {
    const id = forcedId || crypto.randomUUID();
    if (!available) {
      const watches = JSON.parse(localStorage.getItem('mizan:preview-watches') || '[]');
      if (cmd === 'wallet') return Promise.resolve({ available: null, daily: null, unlimited: true, plan: 'free_beta', beta: true, commerceEnabled: false, rewardedReady: false });
      if (cmd === 'watches') return Promise.resolve(watches);
      if (cmd === 'alerts') return Promise.resolve([]);
      if (cmd === 'addWatch') {
        if (watches.length >= 3) return Promise.reject(new Error('watch_limit'));
        if (watches.some((w) => w.query.toLowerCase() === data.query.toLowerCase())) return Promise.reject(new Error('watch_exists'));
        const watch = { ...data, id, history: [], checked: 0 }; localStorage.setItem('mizan:preview-watches', JSON.stringify([watch, ...watches])); return Promise.resolve(watch);
      }
      if (cmd === 'deleteWatch') { localStorage.setItem('mizan:preview-watches', JSON.stringify(watches.filter((w) => w.id !== data.id))); return Promise.resolve({}); }
      if (cmd === 'language') return Promise.resolve({});
      if (cmd === 'registry') return Promise.resolve({ stores: [{ id: 'ml', nome: 'Mercado Livre', host:'www.mercadolivre.com.br', api: null }, { id: 'amazon', nome: 'Amazon', host:'www.amazon.com.br', api: null }, { id: 'kabum', nome: 'KaBuM!', host:'www.kabum.com.br', api: null }, { id: 'zoom', nome: 'Zoom', host:'www.zoom.com.br', api: null }] });
      return Promise.reject(new Error('android_required'));
    }
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject, onEvent });
      window.MizanDevice.postMessage(JSON.stringify({ id, cmd, data }));
    });
  };
  window.MizanApp = { device: { available, call }, history: () => JSON.parse(localStorage.getItem('mizan:mobile-history') || '[]') };
})();
