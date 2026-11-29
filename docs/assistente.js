// Assistente de digitação (sugestões, correção de erro, autocompletar) + histórico de buscas.
// Histórico: no servidor do PC (dados/historico.json, compartilhado com o celular) e cópia local no navegador.
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const API = () => window.MizanAoVivo?.API ?? '';
  const loc = {
    get() { try { return JSON.parse(localStorage.getItem('mizan:historico') || '[]'); } catch { return []; } },
    set(v) { try { localStorage.setItem('mizan:historico', JSON.stringify(v.slice(0, 300))); } catch {} },
  };

  // ---------- histórico ----------
  let cacheHist = loc.get();
  let online = null;

  async function carregar() {
    try {
      const r = await fetch(API() + '/api/historico', { signal: AbortSignal.timeout(2000) });
      if (!r.ok) throw 0;
      const lista = await r.json();
      online = true;
      // junta o que só existe localmente (buscas feitas com o servidor desligado)
      const termos = new Set(lista.map((h) => norm(h.termo)));
      cacheHist = [...lista, ...cacheHist.filter((h) => !termos.has(norm(h.termo)))].sort((a, b) => (a.quando < b.quando ? 1 : -1));
    } catch { online = false; cacheHist = loc.get(); }
    loc.set(cacheHist);
    return cacheHist;
  }

  function anterior(termo) {
    const h = cacheHist.find((x) => norm(x.termo) === norm(termo));
    return h?.resumo ? { menor: h.resumo.menor, quando: h.quando } : null;
  }

  async function registrar(e) {
    const ant = cacheHist.find((h) => norm(h.termo) === norm(e.termo));
    const reg = { termo: e.termo, modo: e.modo, tempo: e.tempo, quando: new Date().toISOString(), vezes: (ant?.vezes || 0) + 1, resumo: e.resumo, precoAnterior: ant?.resumo?.menor ?? null, quandoAnterior: ant?.quando ?? null, favorito: ant?.favorito || false };
    cacheHist = [reg, ...cacheHist.filter((h) => h !== ant)];
    loc.set(cacheHist);
    try { await fetch(API() + '/api/historico', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(e) }); } catch {}
  }

  async function favoritar(termo) {
    for (const h of cacheHist) if (norm(h.termo) === norm(termo)) h.favorito = !h.favorito;
    loc.set(cacheHist);
    try { await fetch(API() + '/api/historico?favorito=' + encodeURIComponent(termo)); } catch {}
  }

  async function remover(termo) {
    cacheHist = cacheHist.filter((h) => norm(h.termo) !== norm(termo));
    loc.set(cacheHist);
    try { await fetch(API() + '/api/historico?termo=' + encodeURIComponent(termo), { method: 'DELETE' }); } catch {}
  }

  window.MizanHistorico = { carregar, anterior, registrar, favoritar, remover, lista: () => cacheHist, online: () => online };

  // ---------- assistente de digitação ----------
  // distância de edição pequena = "você quis dizer"
  function dist(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  // cada palavra digitada precisa casar (começo, contém ou erro de até 1–2 letras) com alguma palavra do texto
  function casaAproximado(digitado, texto) {
    const ws = norm(texto).split(/\s+/);
    return norm(digitado).split(/\s+/).filter(Boolean).every((p) => ws.some((w) => w.startsWith(p) || w.includes(p) || (p.length >= 4 && dist(p, w.slice(0, p.length + 1)) <= (p.length >= 7 ? 2 : 1))));
  }

  function montar() {
    const input = document.getElementById('termo');
    const form = document.getElementById('busca');
    if (!input || !form) return;
    const caixa = document.createElement('div');
    caixa.className = 'sugestoes';
    caixa.hidden = true;
    form.style.position = 'relative';
    form.appendChild(caixa);
    let itens = [], ativo = -1, timer = null, ultimaQ = '';

    const fechar = () => { caixa.hidden = true; ativo = -1; };
    const escolher = (texto) => { input.value = texto; fechar(); form.requestSubmit(); };

    function desenhar(q) {
      if (!itens.length) { fechar(); return; }
      caixa.innerHTML = itens.map((it, i) => `<div class="sug ${i === ativo ? 'ativo' : ''}" data-i="${i}">
        <span class="sug-icone">${it.icone}</span>
        <span class="sug-texto">${destacar(it.texto, q)}</span>
        ${it.dica ? `<span class="sug-dica">${esc(it.dica)}</span>` : ''}</div>`).join('');
      caixa.hidden = false;
      caixa.querySelectorAll('.sug').forEach((el) => el.addEventListener('mousedown', (e) => { e.preventDefault(); escolher(itens[+el.dataset.i].texto); }));
    }
    function destacar(texto, q) {
      const t = esc(texto);
      const p = norm(q).split(/\s+/).filter((x) => x.length >= 2);
      return p.reduce((acc, w) => acc.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'i'), '<b>$1</b>'), t);
    }

    async function atualizar() {
      const q = input.value.trim();
      ultimaQ = q;
      // separadores: sugere só a última parte (a, b, c / a + b)
      const sep = q.match(/^(.*[,+]\s*)([^,+]*)$/);
      const prefixo = sep ? sep[1] : '';
      const atual = sep ? sep[2] : q;
      if (atual.length < 2) {
        // campo vazio: mostra buscas recentes/favoritas
        itens = !q ? cacheHist.slice().sort((a, b) => (b.favorito - a.favorito) || (a.quando < b.quando ? 1 : -1)).slice(0, 6).map((h) => ({ texto: h.termo, icone: h.favorito ? '★' : '🕘', dica: h.resumo?.menor ? 'último: ' + h.resumo.menor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '' })) : [];
        desenhar(q);
        return;
      }
      const doHist = cacheHist.filter((h) => casaAproximado(atual, h.termo)).slice(0, 4).map((h) => ({ texto: prefixo + h.termo, icone: h.favorito ? '★' : '🕘', dica: 'você já buscou' }));
      const salvas = (window.PESQUISAS || []).filter((p) => casaAproximado(atual, p.titulo)).slice(0, 2).map((p) => ({ texto: prefixo + p.titulo, icone: '📘', dica: 'pesquisa completa salva' }));
      itens = [...doHist, ...salvas];
      ativo = -1;
      desenhar(q);
      let remotos = [];
      try {
        const r = await fetch(API() + '/api/sugerir?q=' + encodeURIComponent(atual), { signal: AbortSignal.timeout(3000) });
        remotos = r.ok ? await r.json() : [];
        // sem sugestão nenhuma costuma ser erro de digitação: pede o corretor
        if (!remotos.length && atual.length >= 6) {
          const c = await fetch(API() + '/api/corrigir?q=' + encodeURIComponent(atual), { signal: AbortSignal.timeout(4000) });
          if (c.ok) remotos = (await c.json()).map((x) => ({ texto: x.texto, fonte: 'corretor' }));
        }
      } catch { /* servidor desligado: fica só o histórico */ }
      if (input.value.trim() !== q) return; // usuário já digitou mais
      const ja = new Set(itens.map((i) => norm(i.texto)));
      const novos = remotos
        .filter((s) => !ja.has(norm(prefixo + s.texto)))
        .map((s) => {
          const corrigido = !casaAproximado(atual, s.texto) || norm(atual).split(/\s+/).some((w) => w.length >= 3 && !norm(s.texto).includes(w));
          return { texto: prefixo + s.texto, icone: corrigido ? '✏️' : '🔎', dica: corrigido ? 'você quis dizer?' : '' };
        });
      // a correção mais provável vai para o topo
      const corr = novos.findIndex((n) => n.icone === '✏️');
      if (corr > 0) novos.unshift(novos.splice(corr, 1)[0]);
      novos.forEach((n, i) => { if (i > 0 && n.icone === '✏️') n.dica = ''; }); // "você quis dizer?" só na primeira
      itens = [...itens, ...novos].slice(0, 9);
      desenhar(q);
    }

    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(atualizar, 180); });
    input.addEventListener('focus', () => { if (!input.value) atualizar(); });
    input.addEventListener('blur', () => setTimeout(fechar, 120));
    input.addEventListener('keydown', (e) => {
      if (caixa.hidden || !itens.length) return;
      if (e.key === 'ArrowDown') { ativo = (ativo + 1) % itens.length; desenhar(ultimaQ); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { ativo = (ativo - 1 + itens.length) % itens.length; desenhar(ultimaQ); e.preventDefault(); }
      else if (e.key === 'Enter' && ativo >= 0) { e.preventDefault(); escolher(itens[ativo].texto); }
      else if (e.key === 'Escape') fechar();
      else if (e.key === 'Tab' && itens[0]) { e.preventDefault(); input.value = itens[ativo >= 0 ? ativo : 0].texto; atualizar(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
