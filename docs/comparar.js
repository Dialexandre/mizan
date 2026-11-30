// 🔀 Comparar com outras marcas: alternativas do mesmo nicho e faixa de preço, com diferenças técnicas lidas dos anúncios.
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (n) => (n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  const Marca = (m) => String(m || '').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/^Jbl$/, 'JBL').replace(/^Lg$/, 'LG').replace(/^Hp$/, 'HP').replace(/^C&a$/, 'C&A');
  const API = () => window.MizanAoVivo?.API ?? '';
  const img = (src) => (src && !src.startsWith('data:') ? `<img class="cmp-img" src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=&quot;cmp-img semimg&quot;>📦</div>'">` : '<div class="cmp-img semimg">📦</div>');
  const curto = (nome) => nome.replace(/\s*[,|(].*$/, '').split(/\s+/).slice(0, 6).join(' ');

  async function tela(app, termo) {
    document.title = `Outras marcas — ${termo} — Mizan`;
    const t0 = Date.now();
    app.innerHTML = `<a href="#/" class="pequeno">← Início</a>
      <h1>🔀 Outras marcas para “${esc(termo)}”</h1>
      <p class="sub">Procurando alternativas de outras marcas no mesmo nicho e faixa de preço, só em lojas confiáveis… <span id="cmpRelogio">0 s</span></p>
      <div class="grupos">${'<div class="card esq"><div class="esq-img"></div><div class="esq-linhas"><i></i><i></i><i class="curta"></i></div></div>'.repeat(3)}</div>`;
    const relogio = setInterval(() => { const e = document.getElementById('cmpRelogio'); if (e) e.textContent = Math.round((Date.now() - t0) / 1000) + ' s'; else clearInterval(relogio); }, 500);
    let d;
    try { d = await (await fetch(API() + '/api/similares?q=' + encodeURIComponent(termo))).json(); }
    catch { d = { erro: 'O Mizan precisa estar ligado no PC para comparar marcas.' }; }
    clearInterval(relogio);
    if (d.erro || !d.alternativas?.length) {
      app.innerHTML = `<a href="#/" class="pequeno">← Início</a><h1>🔀 Outras marcas para “${esc(termo)}”</h1>
        <div class="card">${esc(d.erro || `Não achei outras marcas confiáveis no nicho “${d.nicho}” nessa faixa de preço.`)}</div>`;
      return;
    }
    const o = { ...d.original, sua: true };
    const todos = [o, ...d.alternativas];
    const min = Math.min(...todos.map((p) => p.preco));
    const maisBarato = todos.find((p) => p.preco === min);
    const comNota = todos.filter((p) => p.nota && p.avaliacoes);
    const melhorNota = comNota.sort((a, b) => b.nota * Math.log10(10 + b.avaliacoes) - a.nota * Math.log10(10 + a.avaliacoes))[0];
    const nAttr = (p) => Object.keys(p.atributos || {}).length;
    const maisCompleto = [...todos].sort((a, b) => nAttr(b) - nAttr(a))[0];
    const dif = (p) => {
      if (p.sua) return '<span class="tag">sua busca</span>';
      const v = p.preco - o.preco, pct = Math.round((v / o.preco) * 100);
      return Math.abs(v) < 1 ? '<span class="sub">mesmo preço</span>' : `<span class="${v < 0 ? 'bom' : 'ruim'}">${v < 0 ? '−' : '+'}${brl(Math.abs(v))} (${v < 0 ? '' : '+'}${pct}%)</span>`;
    };
    const atributos = [...new Set(todos.flatMap((p) => Object.keys(p.atributos || {})))];
    const maxP = Math.max(...todos.map((p) => p.preco));
    const vivo = [d.termo, ...d.alternativas.map((a) => curto(a.nome))].join(', ');

    app.innerHTML = `<a href="#/" class="pequeno">← Início</a>
      <h1>🔀 Outras marcas para “${esc(d.termo)}”</h1>
      <p class="sub">Nicho <b>${esc(d.nicho)}</b> · faixa ${brl(d.faixa[0])} – ${brl(d.faixa[1])} · ${d.marcasEncontradas} marcas analisadas em lojas confiáveis · ⏱ ${((Date.now() - t0) / 1000).toFixed(1).replace('.', ',')} s</p>

      <div class="respostas">
        <div class="resposta sim"><div class="r-pergunta">💰 Mais barato</div><div class="r-texto"><b>${esc(Marca(maisBarato.marca))}</b> · ${brl(maisBarato.preco)}${maisBarato.sua ? ' (a sua busca já é a mais barata)' : ` · ${dif(maisBarato)}`}</div></div>
        <div class="resposta ${melhorNota ? 'sim' : 'espera'}"><div class="r-pergunta">⭐ Mais bem avaliado</div><div class="r-texto">${melhorNota ? `<b>${esc(Marca(melhorNota.marca))}</b> · ★ ${(+melhorNota.nota).toFixed(1).replace('.', ',')} (${melhorNota.avaliacoes.toLocaleString('pt-BR')} avaliações)` : 'Sem notas de compradores nas lojas consultadas'}</div></div>
        <div class="resposta ${nAttr(maisCompleto) ? 'sim' : 'espera'}"><div class="r-pergunta">🧰 Mais recursos no anúncio</div><div class="r-texto">${nAttr(maisCompleto) ? `<b>${esc(Marca(maisCompleto.marca))}</b> · ${Object.entries(maisCompleto.atributos).slice(0, 4).map(([k, v]) => `${esc(k)}${v === 'sim' ? '' : ' ' + esc(v)}`).join(', ')}` : 'Os anúncios não detalham recursos'}</div></div>
      </div>

      <div class="cmp-grade">${todos.map((p) => `<div class="card cmp ${p.sua ? 'cmp-sua' : ''}">
        ${img(p.imagem)}
        <div class="cmp-marca">${esc(Marca(p.marca) || '—')}</div>
        <div class="cmp-nome" title="${esc(p.nome)}">${esc(p.nome)}</div>
        <div class="cmp-preco">${brl(p.preco)}</div>
        <div class="pequeno">${dif(p)}</div>
        <div class="cmp-loja">${window.MizanAoVivo?.logoLoja({ loja: p.loja, url: p.url }, 22) || ''}<span>${esc(p.loja || '')}</span>
          <a class="pequeno" href="${esc(window.MizanAoVivo?.linkReputacao(p.loja || '') || '#')}" target="_blank" rel="noopener" title="reputação da loja no Reclame Aqui">reputação ↗</a></div>
        <div class="pequeno">${window.MizanAoVivo?.estrelas(p.nota ?? null, p.avaliacoes) || ''}${p.ofertasDaMarca > 1 ? ` <span class="sub">· ${p.ofertasDaMarca} ofertas da marca</span>` : ''}</div>
        <div class="cmp-acoes">
          ${p.url ? `<a class="botao pequeno" target="_blank" rel="noopener" href="${esc(p.url)}">Ver na loja ↗</a>` : ''}
          <a class="botao secundario pequeno" href="#/buscar/${encodeURIComponent(p.sua ? d.termo : curto(p.nome))}">Todas as lojas</a>
        </div></div>`).join('')}</div>

      <h2>Preço lado a lado</h2>
      <div class="card grafico">${todos.map((p) => `<a class="g-linha" ${p.url ? `href="${esc(p.url)}" target="_blank" rel="noopener"` : ''} data-tip="${esc(p.nome)}">
        <span class="g-rotulo">${esc(Marca(p.marca))}${p.sua ? ' <span class="tag">sua</span>' : ''}</span>
        <span class="g-trilho"><i class="g-barra ${p.preco === min ? 'melhor' : ''}" style="width:${Math.max(4, (p.preco / maxP) * 100)}%"></i></span>
        <span class="g-valor">${brl(p.preco)}<small>${esc(p.loja || '')}</small></span></a>`).join('')}</div>

      <h2>Diferenças técnicas</h2>
      ${atributos.length ? `<div class="tabela-wrap"><table>
        <thead><tr><th></th>${todos.map((p) => `<th>${esc(Marca(p.marca))}${p.sua ? ' <span class="tag">sua</span>' : ''}</th>`).join('')}</tr></thead>
        <tbody>
          <tr><th>Preço</th>${todos.map((p) => `<td class="${p.preco === min ? 'menor' : ''}">${brl(p.preco)}</td>`).join('')}</tr>
          <tr><th>Nota</th>${todos.map((p) => `<td>${p.nota ? `★ ${(+p.nota).toFixed(1).replace('.', ',')} <span class="sub pequeno">(${p.avaliacoes})</span>` : '<span class="nv">—</span>'}</td>`).join('')}</tr>
          ${atributos.map((a) => {
            const vals = todos.map((p) => p.atributos?.[a] ?? null);
            const difere = new Set(vals.map(String)).size > 1;
            return `<tr class="${difere ? 'difere' : ''}"><th>${esc(a)}</th>${vals.map((v) => `<td>${v == null ? '<span class="nv">—</span>' : v === 'sim' ? '✓' : esc(v)}</td>`).join('')}</tr>`;
          }).join('')}
        </tbody></table></div>
        <p class="sub pequeno">Recursos lidos do título dos anúncios. “—” = o anúncio não informa (não quer dizer que não tenha). Linhas destacadas = os produtos diferem.</p>`
        : '<p class="sub">Os anúncios não trazem detalhes técnicos suficientes para comparar recurso a recurso.</p>'}

      <div class="card destaque" style="margin-top:16px">
        <b>Quer ver tudo ao vivo, com todas as ofertas de cada um?</b>
        <p class="sub pequeno">Roda a comparação lado a lado nas ${d.marcasEncontradas > 4 ? 'lojas' : 'lojas'} da categoria.</p>
        <a class="botao" href="#/buscar/${encodeURIComponent(vivo)}">⚖️ Comparar ao vivo</a>
      </div>`;
  }

  window.MizanComparar = { tela };
})();
