// Busca AO VIVO: conversa com o servidor Mizan no PC (npm start) e mostra resultados conforme cada loja responde.
//   "jbl tune 780nc"                       → mesmo produto em todas as lojas
//   "jbl tune 780nc, soundcore space 2"    → similares lado a lado
//   "notebook + mouse + mochila"           → combinação: total mais barato e melhor loja única
(() => {
  // Aberto pelo próprio servidor (localhost ou endereço do Tailscale no celular) → mesma origem.
  // Aberto pelo site público (GitHub Pages) → tenta o Mizan ligado neste mesmo PC.
  const API = /github\.io$/.test(location.hostname) || location.protocol === 'file:' ? 'http://localhost:5180' : '';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (n) => (n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const PARADAS = new Set(['de', 'da', 'do', 'para', 'com', 'sem', 'e', 'o', 'a', 'os', 'as', 'em', 'no', 'na', 'um', 'uma', 'ate', 'r$', 'por']);
  const UNIDADE = /^\d+([.,]\d+)?(w|v|l|h|hz|mah|cm|mm|m|kg|g|pol|x|un|pcs|litros?)$/;
  const tokens = (s) => norm(s).replace(/[^a-z0-9.,\- ]/g, ' ').split(/[\s,]+/).map((t) => t.replace(/^[-.]+|[-.]+$/g, '')).filter((t) => t.length >= 2 && !PARADAS.has(t));
  const ehModelo = (t) => /\d/.test(t) && /[a-z]/.test(t) && !UNIDADE.test(t) && t.length >= 3;

  // quão bem o nome do item corresponde ao que foi digitado (0–1); código de modelo faltando derruba a nota
  function relevancia(nome, termo) {
    const q = tokens(termo);
    if (!q.length) return 0;
    const n = norm(nome).replace(/[^a-z0-9]/g, ' ');
    const nJunto = n.replace(/\s+/g, '');
    let peso = 0, achou = 0, modeloFaltando = false;
    for (const t of q) {
      const w = ehModelo(t) ? 2 : 1;
      peso += w;
      const tLimpo = t.replace(/[^a-z0-9]/g, '');
      const tem = new RegExp(`(^|\\s)${tLimpo}`).test(n) || (tLimpo.length >= 4 && nJunto.includes(tLimpo));
      if (tem) achou += w; else if (ehModelo(t)) modeloFaltando = true;
    }
    const r = achou / peso;
    return modeloFaltando ? Math.min(r, 0.45) : r;
  }

  // assinatura para reconhecer o MESMO produto em lojas diferentes: códigos de modelo do nome.
  // Se a busca tem código de modelo (ex.: 780nc), agrupa por ele — cor e SKU da loja viram variações do mesmo produto.
  // Um código parecido mas diferente (ex.: "t780nc") fica em grupo separado de propósito.
  function assinatura(nome, termo) {
    const ms = [...new Set(tokens(nome).filter(ehModelo).map((t) => t.replace(/[^a-z0-9]/g, '')))];
    const doTermo = new Set(tokens(termo || '').filter(ehModelo).map((t) => t.replace(/[^a-z0-9]/g, '')));
    const comuns = ms.filter((m) => doTermo.has(m));
    const usar = comuns.length ? comuns : ms;
    return usar.length ? usar.sort().join('+') : null;
  }

  function agrupar(itens, termo) {
    const grupos = new Map();
    for (const it of itens) {
      const chave = assinatura(it.nome, termo) || 'u:' + it.url;
      if (!grupos.has(chave)) grupos.set(chave, { chave, itens: [] });
      grupos.get(chave).itens.push(it);
    }
    return [...grupos.values()].map((g) => {
      g.itens.sort((a, b) => (a.preco ?? 1e12) - (b.preco ?? 1e12));
      g.melhor = g.itens.find((i) => i.preco != null) || g.itens[0];
      g.lojas = [...new Set(g.itens.map((i) => i.loja))];
      const ps = g.itens.map((i) => i.preco).filter((p) => p != null);
      g.min = ps.length ? Math.min(...ps) : null;
      g.max = ps.length ? Math.max(...ps) : null;
      g.rel = Math.max(...g.itens.map((i) => i.rel));
      const notas = g.itens.filter((i) => i.nota && i.avaliacoes);
      g.avaliacoes = notas.reduce((s, i) => s + i.avaliacoes, 0);
      g.nota = g.avaliacoes ? notas.reduce((s, i) => s + i.nota * i.avaliacoes, 0) / g.avaliacoes : null;
      g.nome = g.itens.map((i) => i.nome).sort((a, b) => a.length - b.length)[0];
      g.imagem = g.itens.find((i) => i.imagem)?.imagem;
      return g;
    });
  }

  function mediana(xs) {
    const s = xs.filter((x) => x != null).sort((a, b) => a - b);
    return s.length ? s[Math.floor(s.length / 2)] : null;
  }

  // ---------- estado ----------
  let estado = null;

  function novaParte(termo) {
    return { termo, lojas: {}, itens: [], fim: false, escolhido: null };
  }

  async function servidorLigado() {
    try {
      const r = await fetch(API + '/api/status', { signal: AbortSignal.timeout(1500) });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  }

  function iniciar(container, entrada) {
    estado?.fontes?.forEach((f) => f.close());
    const modo = entrada.includes('+') ? 'combo' : entrada.includes(',') ? 'similares' : 'unico';
    const partes = entrada.split(modo === 'combo' ? '+' : ',').map((s) => s.trim()).filter(Boolean).slice(0, 6);
    estado = { container, entrada, modo, partes: partes.map(novaParte), fontes: [], ordem: 'relevancia', soCorresponde: true, lojasStatus: null };
    container.innerHTML = '<div class="card sub">Verificando se o Mizan está ligado no seu PC…</div>';
    servidorLigado().then((st) => {
      if (!st) return desligado(container, entrada);
      estado.lojasStatus = st;
      estado.partes.forEach((p, i) => conectar(p, i));
      desenhar();
    });
  }

  function conectar(parte) {
    const es = new EventSource(API + '/api/buscar?q=' + encodeURIComponent(parte.termo));
    estado.fontes.push(es);
    es.addEventListener('inicio', (e) => {
      const d = JSON.parse(e.data);
      d.lojas.forEach((l) => { parte.lojas[l] = parte.lojas[l] || { carregando: true }; });
      desenhar();
    });
    es.addEventListener('loja', (e) => {
      const r = JSON.parse(e.data);
      parte.lojas[r.loja] = r;
      for (const it of r.itens || []) parte.itens.push({ ...it, loja: r.loja, lojaId: r.id, rel: relevancia(it.nome, parte.termo), verificadoEm: r.verificadoEm });
      desenhar();
    });
    es.addEventListener('fim', () => { parte.fim = true; es.close(); desenhar(); });
    es.onerror = () => { parte.fim = true; es.close(); desenhar(); };
  }

  function desligado(container, entrada) {
    container.innerHTML = `<div class="card">
      <h3>🔌 Busca ao vivo desligada</h3>
      <p class="sub">A busca em tempo real roda no seu computador (as lojas bloqueiam buscas feitas direto de sites). Ligue o Mizan e recarregue esta página:</p>
      <div class="comando"><code>iniciar-mizan.cmd</code></div>
      <p class="sub pequeno">Dois cliques no arquivo <b>iniciar-mizan.cmd</b> da pasta do Mizan (ou <code>npm start</code> no terminal). Enquanto isso, use os atalhos abaixo para abrir “${esc(entrada)}” em cada loja.</p>
      <button class="secundario" id="tentarDeNovo">Tentar de novo</button></div>`;
    container.querySelector('#tentarDeNovo').onclick = () => iniciar(container, entrada);
  }

  // ---------- desenho ----------
  function statusLojas(parte) {
    return `<div class="chips">${Object.entries(parte.lojas).map(([nome, r]) => {
      if (r.carregando) return `<span class="chip">⏳ ${esc(nome)}</span>`;
      const conta = estado.lojasStatus?.contas?.[r.id];
      if (r.ok) return `<span class="chip ${r.itens.length ? 'ok' : ''}" title="${r.ms ? (r.ms / 1000).toFixed(1) + ' s' : ''}${r.doCache ? ' · do cache' : ''}${conta ? ' · logado na sua conta' : ''}">${r.itens.length ? '✓' : '∅'} ${esc(nome)}${conta ? ' 👤' : ''} ${r.itens.length ? '· ' + r.itens.length : '· sem resultados'}</span>`;
      if (r.verificar) return `${conta === false ? `<button class="chip aviso" data-entrar="${esc(r.id)}" title="Entre uma vez na sua conta dentro do Chrome do Mizan — o login fica guardado e o bloqueio some">👤 ${esc(nome)}: entrar com minha conta</button>` : ''}<button class="chip aviso" data-verificar="${esc(r.id)}" data-q="${esc(parte.termo)}" title="${esc(r.erro)}">🤖 ${esc(nome)}: confirmar que não é robô</button>`;
      return `<span class="chip aviso" title="${esc(r.erro)}">⚠ ${esc(nome)}: ${esc(r.erro)}</span>`;
    }).join('')}${(estado.lojasStatus?.soAtalho || []).map((n) => `<span class="chip aviso" title="bloqueia busca automática — use o atalho abaixo">${esc(n)}: só atalho</span>`).join('')}</div>`;
  }

  function gruposDaParte(parte) {
    let gs = agrupar(parte.itens, parte.termo);
    const corresp = gs.filter((g) => g.rel >= 0.75);
    const med = mediana(parte.itens.filter((i) => i.rel >= 0.75).map((i) => i.preco));
    gs.forEach((g) => { g.suspeito = med && g.rel >= 0.75 && g.min != null && g.min < med * 0.55; });
    if (estado.soCorresponde && corresp.length) gs = corresp;
    const ord = {
      relevancia: (a, b) => b.rel - a.rel || b.lojas.length - a.lojas.length || (a.min ?? 1e12) - (b.min ?? 1e12),
      preco: (a, b) => (a.min ?? 1e12) - (b.min ?? 1e12),
      nota: (a, b) => (b.nota ?? 0) * Math.log10(10 + b.avaliacoes) - (a.nota ?? 0) * Math.log10(10 + a.avaliacoes),
    }[estado.ordem];
    return { gs: gs.sort(ord), temCorresp: corresp.length > 0, med };
  }

  function escolhaPadrao(parte) {
    const { gs } = gruposDaParte(parte);
    const bons = gs.filter((g) => g.min != null && !g.suspeito);
    const corresp = bons.filter((g) => g.rel >= 0.75);
    return (corresp.length ? corresp : bons).sort((a, b) => a.min - b.min)[0]?.melhor || null;
  }

  function cartaoGrupo(g, parteIdx) {
    const economia = g.max != null && g.min != null && g.max > g.min ? g.max - g.min : 0;
    const img = g.imagem ? `<img class="thumb" src="${esc(g.imagem)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : '<div class="thumb semimg">📦</div>';
    return `<div class="card grupo">
      <div class="grupo-topo">${img}
        <div class="grupo-info">
          <div class="grupo-nome">${esc(g.nome)}</div>
          <div class="pequeno sub">${g.lojas.length > 1 ? `<b class="multi">${g.lojas.length} lojas</b> · ` : ''}${g.nota ? `★ ${g.nota.toFixed(1).replace('.', ',')} (${g.avaliacoes.toLocaleString('pt-BR')})` : 'sem nota'}${g.rel < 0.75 ? ' · <i>similar</i>' : ''}</div>
          <div class="grupo-preco">${brl(g.min)}${economia ? ` <span class="pequeno sub">economia de ${brl(economia)} vs. ${brl(g.max)}</span>` : ''}</div>
          ${g.suspeito ? '<div class="alerta">⚠ Muito abaixo da média das lojas — confira vendedor, modelo e se não é usado/falsificado.</div>' : ''}
        </div></div>
      <table class="ofertas"><tbody>${g.itens.map((i, k) => `<tr class="${k === 0 && i.preco != null ? 'menor-linha' : ''}">
        <td><b>${esc(i.loja)}</b>${i.vendedor ? `<div class="pequeno sub">${esc(i.vendedor)}</div>` : ''}</td>
        <td class="pequeno">${esc(i.nome.length > 70 ? i.nome.slice(0, 70) + '…' : i.nome)}${i.patrocinado ? ' <span class="tag">patrocinado</span>' : ''}${i.frete ? ` <span class="tag ok">${esc(i.frete)}</span>` : ''}${i.parcelado ? `<div class="sub">${esc(i.parcelado)}</div>` : ''}</td>
        <td class="num"><b>${brl(i.preco)}</b></td>
        <td class="num"><a class="botao pequeno" target="_blank" rel="noopener" href="${esc(i.url)}">Ver ↗</a>${estado.modo === 'combo' ? ` <button class="secundario pequeno" data-escolher="${parteIdx}" data-url="${esc(i.url)}">Usar</button>` : ''}</td>
      </tr>`).join('')}</tbody></table>
    </div>`;
  }

  function blocoParte(parte, idx, compacto) {
    const { gs, temCorresp } = gruposDaParte(parte);
    const carregando = !parte.fim;
    const n = compacto ? 4 : 30;
    return `${statusLojas(parte)}
      ${!gs.length ? `<p class="sub">${carregando ? 'Buscando nas lojas…' : 'Nada encontrado. Tente um termo mais simples (marca + modelo).'}</p>` : ''}
      ${!temCorresp && parte.itens.length && !carregando ? '<p class="alerta">Nenhum resultado bate exatamente com o modelo digitado — mostrando os mais parecidos.</p>' : ''}
      <div class="grupos">${gs.slice(0, n).map((g) => cartaoGrupo(g, idx)).join('')}</div>
      ${gs.length > n ? `<p class="sub pequeno">+${gs.length - n} resultados</p>` : ''}`;
  }

  function resumoUnico(parte) {
    const { gs, med } = gruposDaParte(parte);
    const corresp = gs.filter((g) => g.rel >= 0.75 && g.min != null && !g.suspeito);
    if (!corresp.length) return '';
    const melhor = [...corresp].sort((a, b) => a.min - b.min)[0];
    const maisLojas = [...corresp].sort((a, b) => b.lojas.length - a.lojas.length)[0];
    const total = Object.values(parte.lojas).filter((r) => r.ok).length;
    return `<div class="card destaque">
      <div class="kpis">
        <div><div class="sub pequeno">Menor preço agora</div><div class="kpi">${brl(melhor.min)}</div><div class="pequeno">${esc(melhor.melhor.loja)}${melhor.melhor.vendedor ? ' · ' + esc(melhor.melhor.vendedor) : ''}</div></div>
        <div><div class="sub pequeno">Preço típico (mediana)</div><div class="kpi">${brl(med)}</div><div class="pequeno sub">entre ${parte.itens.filter((i) => i.rel >= 0.75 && i.preco != null).length} ofertas que batem com a busca</div></div>
        <div><div class="sub pequeno">Lojas consultadas</div><div class="kpi">${total}</div><div class="pequeno sub">${maisLojas.lojas.length > 1 ? `mesmo modelo em ${maisLojas.lojas.length} lojas` : 'agora mesmo'}</div></div>
      </div>
      <a class="botao" target="_blank" rel="noopener" href="${esc(melhor.melhor.url)}">Abrir o mais barato ↗</a>
    </div>`;
  }

  function tabelaSimilares() {
    const linhas = estado.partes.map((p) => {
      const { gs } = gruposDaParte(p);
      const corresp = gs.filter((g) => g.rel >= 0.75 && g.min != null && !g.suspeito).sort((a, b) => a.min - b.min);
      return { p, g: corresp[0], n: corresp.length };
    });
    const menor = Math.min(...linhas.filter((l) => l.g).map((l) => l.g.min));
    return `<div class="tabela-wrap"><table>
      <thead><tr><th>Produto</th><th class="num">Menor preço</th><th>Loja</th><th>Nota</th><th class="num">Ofertas</th><th></th></tr></thead>
      <tbody>${linhas.map(({ p, g, n }) => `<tr>
        <th>${esc(p.termo)}${g ? `<div class="pequeno sub" style="font-weight:400">${esc(g.nome.slice(0, 60))}</div>` : ''}</th>
        <td class="num ${g && g.min === menor ? 'menor' : ''}">${g ? brl(g.min) : p.fim ? '<span class="nv">não achado</span>' : '⏳'}</td>
        <td>${g ? esc(g.melhor.loja) : ''}</td>
        <td>${g?.nota ? `★ ${g.nota.toFixed(1).replace('.', ',')} <span class="sub pequeno">(${g.avaliacoes})</span>` : '—'}</td>
        <td class="num">${n || ''}</td>
        <td>${g ? `<a class="botao pequeno" target="_blank" rel="noopener" href="${esc(g.melhor.url)}">Ver ↗</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function painelCombo() {
    const escolhas = estado.partes.map((p) => {
      if (p.escolhido) return p.itens.find((i) => i.url === p.escolhido) || escolhaPadrao(p);
      return escolhaPadrao(p);
    });
    const total = escolhas.every(Boolean) ? escolhas.reduce((s, i) => s + i.preco, 0) : null;
    // melhor loja única: loja que tem todos os itens (que batem com a busca)
    const lojas = [...new Set(estado.partes.flatMap((p) => p.itens.map((i) => i.loja)))];
    const porLoja = lojas.map((l) => {
      const itens = estado.partes.map((p) => p.itens.filter((i) => i.loja === l && i.preco != null && i.rel >= 0.75).sort((a, b) => a.preco - b.preco)[0]);
      return { loja: l, itens, total: itens.every(Boolean) ? itens.reduce((s, i) => s + i.preco, 0) : null };
    }).filter((x) => x.total != null).sort((a, b) => a.total - b.total);
    const unica = porLoja[0];
    const carregando = estado.partes.some((p) => !p.fim);
    return `<div class="card destaque">
      <h3>🧺 Combinação mais barata${carregando ? ' <span class="sub pequeno">(ainda chegando resultados…)</span>' : ''}</h3>
      <div class="tabela-wrap"><table><tbody>${estado.partes.map((p, k) => {
        const i = escolhas[k];
        return `<tr><th>${esc(p.termo)}</th><td class="pequeno">${i ? esc(i.nome.slice(0, 70)) : '<span class="nv">não achado</span>'}</td><td>${i ? esc(i.loja) : ''}</td><td class="num"><b>${i ? brl(i.preco) : '—'}</b></td><td>${i ? `<a class="botao pequeno" target="_blank" rel="noopener" href="${esc(i.url)}">Ver ↗</a>` : ''}</td></tr>`;
      }).join('')}
      <tr class="menor-linha"><th>Total (lojas diferentes)</th><td colspan="2" class="pequeno sub">frete pode somar em cada loja</td><td class="num"><b>${total != null ? brl(total) : '—'}</b></td><td></td></tr>
      </tbody></table></div>
      ${unica ? (() => {
        const dif = total != null ? unica.total - total : 0;
        const comparacao = total == null ? '' : Math.abs(dif) < 0.01 ? 'mesmo valor' : dif > 0 ? `${brl(dif)} a mais` : `${brl(-dif)} mais barato`;
        return `<p><b>Tudo numa loja só:</b> ${esc(unica.loja)} por <b>${brl(unica.total)}</b>${comparacao ? ` (${comparacao}, com um frete só e uma entrega)` : ''}.</p>`;
      })() : `<p class="sub pequeno">${carregando ? '' : 'Nenhuma loja tem todos os itens.'}</p>`}
      <p class="sub pequeno">Troque qualquer item clicando em “Usar” na lista de cada produto abaixo.</p>
    </div>`;
  }

  function desenhar() {
    if (!estado) return;
    const { container, modo, partes } = estado;
    const y = window.scrollY;
    const controles = `<div class="controles">
      <label class="pequeno">Ordenar <select id="ordem">
        <option value="relevancia" ${estado.ordem === 'relevancia' ? 'selected' : ''}>mais relevante</option>
        <option value="preco" ${estado.ordem === 'preco' ? 'selected' : ''}>menor preço</option>
        <option value="nota" ${estado.ordem === 'nota' ? 'selected' : ''}>mais bem avaliado</option></select></label>
      <label class="pequeno"><input type="checkbox" id="soCorr" ${estado.soCorresponde ? 'checked' : ''}> só o que bate com a busca</label>
    </div>`;
    let html = '';
    if (modo === 'unico') {
      html = resumoUnico(partes[0]) + controles + blocoParte(partes[0], 0, false);
    } else if (modo === 'similares') {
      html = `<h3>Comparativo rápido</h3>${tabelaSimilares()}${controles}` +
        partes.map((p, i) => `<h3 style="margin-top:24px">${esc(p.termo)}</h3>${blocoParte(p, i, true)}`).join('');
    } else {
      html = painelCombo() + controles + partes.map((p, i) => `<h3 style="margin-top:24px">${i + 1}. ${esc(p.termo)}</h3>${blocoParte(p, i, true)}`).join('');
    }
    container.innerHTML = html;
    window.scrollTo(0, y);
    container.querySelector('#ordem')?.addEventListener('change', (e) => { estado.ordem = e.target.value; desenhar(); });
    container.querySelector('#soCorr')?.addEventListener('change', (e) => { estado.soCorresponde = e.target.checked; desenhar(); });
    container.querySelectorAll('[data-escolher]').forEach((b) => b.addEventListener('click', () => {
      estado.partes[Number(b.dataset.escolher)].escolhido = b.dataset.url; desenhar(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
    container.querySelectorAll('[data-entrar]').forEach((b) => b.addEventListener('click', async () => {
      b.textContent = '🪟 Entre na sua conta na janela do Chrome que abriu no PC (até 5 min)…'; b.disabled = true;
      const r = await fetch(`${API}/api/entrar?loja=${b.dataset.entrar}`).then((x) => x.json()).catch(() => ({ ok: false }));
      if (r.ok) iniciar(estado.container, estado.entrada); else { b.textContent = '⚠ login não concluído — tentar de novo'; b.disabled = false; }
    }));
    container.querySelectorAll('[data-verificar]').forEach((b) => b.addEventListener('click', async () => {
      b.textContent = '🪟 Resolva na janela do Chrome que abriu…'; b.disabled = true;
      const r = await fetch(`${API}/api/verificar?loja=${b.dataset.verificar}&q=${encodeURIComponent(b.dataset.q)}`).then((x) => x.json()).catch(() => ({ ok: false }));
      if (r.ok) iniciar(estado.container, estado.entrada); else { b.textContent = '⚠ não deu certo — tentar de novo'; b.disabled = false; }
    }));
  }

  window.MizanAoVivo = { iniciar, relevancia, assinatura };
})();
