(() => {
  const PESQ = window.PESQUISAS || [];
  const LOJAS = window.LOJAS || [];
  const app = document.getElementById('app');

  // ---------- utilidades ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (n) => (n == null ? null : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  const dataBR = (d) => (d ? d.split('-').reverse().join('/') : '');
  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const urlSegura = (u) => (/^https?:\/\//.test(u || '') ? u : null);
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage: segue */ } },
  };
  const img = (src, alt, cls = 'thumb') =>
    urlSegura(src)
      ? `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=&quot;${cls} semimg&quot;>📦</div>'">`
      : `<div class="${cls} semimg">📦</div>`;

  const ofertasValidas = (p) => (p.ofertas || []).filter((o) => o.preco != null);
  const menorOferta = (p) => ofertasValidas(p).sort((a, b) => a.preco - b.preco)[0] || null;
  const diasDesde = (d) => (d ? Math.floor((Date.now() - new Date(d + 'T12:00:00')) / 864e5) : null);

  function pontuacao(pesq, pesos) {
    const crits = pesq.criterios || [];
    const somaPesos = crits.reduce((s, c) => s + (pesos[c.id] ?? c.peso), 0) || 1;
    return Object.fromEntries(
      pesq.produtos.map((p) => {
        let total = 0;
        for (const c of crits) total += (p.notas?.[c.id] ?? 0) * (pesos[c.id] ?? c.peso);
        return [p.id, total / somaPesos];
      }),
    );
  }

  function linkLoja(l, termo) {
    const q = encodeURIComponent(termo.trim());
    const h = encodeURIComponent(semAcento(termo).trim().replace(/\s+/g, '-'));
    return l.url.replace('{q}', q).replace('{h}', h);
  }

  function atalhos(termo) {
    const grupos = [...new Set(LOJAS.map((l) => l.grupo))];
    return grupos
      .map(
        (g) => `<div class="grupo-lojas"><b>${esc(g)}</b><div class="chips">${LOJAS.filter((l) => l.grupo === g)
          .map((l) => `<a class="chip ${l.aviso ? 'aviso' : ''}" target="_blank" rel="noopener" href="${esc(linkLoja(l, termo))}" title="${esc(l.aviso || '')}">${esc(l.nome)}${l.aviso ? ' ⚠' : ''}</a>`)
          .join('')}</div></div>`,
      )
      .join('');
  }

  function blocoComando(termo) {
    const cmd = `/pesquisar ${termo}`;
    return `<div class="comando"><code>${esc(cmd)}</code><button class="secundario" data-copiar="${esc(cmd)}">Copiar</button></div>
      <p class="sub pequeno">Cole no Claude Code dentro da pasta deste repositório. Ele pesquisa a fundo (lojas BR, preços com data, especificações, opiniões, imagens), salva o JSON e atualiza esta página.</p>`;
  }

  function cartaoPesquisa(p) {
    const vencedor = p.produtos.find((x) => x.id === p.recomendacao?.melhorGeral?.produto) || p.produtos[0];
    const precos = p.produtos.map(menorOferta).filter(Boolean).map((o) => o.preco);
    const faixa = precos.length ? `${brl(Math.min(...precos))} – ${brl(Math.max(...precos))}` : 'preços não verificados';
    return `<a class="card lista-pesq" href="#/p/${encodeURIComponent(p.id)}">
      ${img(vencedor?.imagem, vencedor?.nome)}
      <div><h3>${esc(p.titulo)}</h3>
      <div class="sub pequeno">${dataBR(p.data)} · ${p.produtos.length} produtos · ${esc(faixa)}</div>
      <div class="pequeno">🏆 ${esc(vencedor?.nome || '')}</div></div></a>`;
  }

  // ---------- telas ----------
  function telaInicio() {
    document.title = 'Mizan · ميزان';
    const cats = [...new Set(PESQ.map((p) => p.categoria).filter(Boolean))].sort();
    app.innerHTML = `
      <section class="boas-vindas">
        <h1>O que você quer comprar hoje?</h1>
        <p class="sub">Digite no topo. <b>⚡ Rápida</b> responde se tem, se o preço é bom e se pode comprar. <b>🔍 Completa</b> mostra gráficos, todas as lojas e opções.</p>
        <div class="exemplos chips">
          ${['air fryer mondial 5 litros', 'jbl tune 780nc, soundcore space one', 'mouse logitech g305 + teclado logitech k380'].map((e) => `<a class="chip" href="#/buscar/${encodeURIComponent(e)}">${esc(e)}</a>`).join('')}
        </div>
      </section>
      <div class="titulo-secao"><h2>Suas buscas</h2><input id="filtroHist" type="search" placeholder="filtrar histórico…"></div>
      <div id="historico" class="grade-hist"><div class="sub">Carregando histórico…</div></div>
      <h2>Pesquisas profundas (com o Claude)</h2>
      ${cats.length ? `<div class="chips" id="cats"><span class="chip on" data-cat="">Todas</span>${cats.map((c) => `<span class="chip" data-cat="${esc(c)}">${esc(c)}</span>`).join('')}</div><br>` : ''}
      <div class="grade" id="lista">${PESQ.map(cartaoPesquisa).join('') || ''}</div>
      ${PESQ.length ? '' : `<div class="card vazio"><h3>Nenhuma pesquisa profunda ainda</h3><p class="sub">Use /pesquisar no Claude Code.</p></div>`}`;
    desenharHistorico();
    document.getElementById('filtroHist').addEventListener('input', (e) => desenharHistorico(e.target.value));
    app.querySelectorAll('[data-cat]').forEach((el) =>
      el.addEventListener('click', () => {
        app.querySelectorAll('[data-cat]').forEach((x) => x.classList.toggle('on', x === el));
        const c = el.dataset.cat;
        document.getElementById('lista').innerHTML = PESQ.filter((p) => !c || p.categoria === c).map(cartaoPesquisa).join('');
      }),
    );
  }

  async function desenharHistorico(filtro = '') {
    const H = window.MizanHistorico;
    const alvo = document.getElementById('historico');
    if (!H || !alvo) return;
    if (H.online() === null) await H.carregar();
    const f = semAcento(filtro);
    const lista = H.lista().filter((h) => !f || semAcento(h.termo).includes(f))
      .sort((a, b) => (b.favorito - a.favorito) || (a.quando < b.quando ? 1 : -1));
    const quando = (iso) => {
      const d = (Date.now() - new Date(iso)) / 864e5;
      return d < 1 ? 'hoje' : d < 2 ? 'ontem' : d < 7 ? `há ${Math.floor(d)} dias` : new Date(iso).toLocaleDateString('pt-BR');
    };
    const tipo = { unico: '', similares: 'comparação', combo: 'combinação' };
    alvo.innerHTML = lista.length ? lista.slice(0, 60).map((h) => {
      const r = h.resumo;
      const delta = r?.menor != null && h.precoAnterior != null && Math.abs(r.menor - h.precoAnterior) >= 1 ? r.menor - h.precoAnterior : 0;
      return `<div class="card hist">
        <a class="hist-link" href="#/buscar/${encodeURIComponent(h.termo)}">
          ${r?.imagem ? `<img class="thumb" src="${esc(r.imagem)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=&quot;thumb semimg&quot;>🔎</div>'">` : '<div class="thumb semimg">🔎</div>'}
          <div class="hist-info">
            <div class="hist-termo">${esc(h.termo)}</div>
            <div class="pequeno sub"><span>${quando(h.quando)}</span>${h.vezes > 1 ? ` · ${h.vezes}×` : ''}${tipo[h.modo] ? ' · <span>' + tipo[h.modo] + '</span>' : ''}${h.tempo?.totalMs >= 100 ? ` · ⏱ ${(h.tempo.totalMs / 1000).toFixed(1).replace('.', ',')} s` : ''}</div>
            ${r?.menor != null ? `<div class="hist-preco">${brl(r.menor)} <span class="pequeno sub">${esc(r.loja || '')}</span></div>` : '<div class="pequeno sub">sem oferta confiável</div>'}
            ${delta ? `<div class="pequeno ${delta < 0 ? 'bom' : 'ruim'}">${delta < 0 ? '▼ caiu' : '▲ subiu'} ${brl(Math.abs(delta))} desde ${new Date(h.quandoAnterior).toLocaleDateString('pt-BR')}</div>` : ''}
          </div>
        </a>
        <div class="hist-acoes">
          <button class="secundario pequeno" data-fav="${esc(h.termo)}" title="favoritar">${h.favorito ? '★' : '☆'}</button>
          <a class="botao pequeno" href="#/buscar/${encodeURIComponent(h.termo)}">Buscar de novo</a>
          ${h.modo === 'unico' && r?.menor != null ? `<a class="botao secundario pequeno" href="#/similares/${encodeURIComponent(h.termo)}" title="alternativas de outras marcas no mesmo nicho">🔀 Outras marcas</a>` : ''}
          <button class="secundario pequeno" data-del="${esc(h.termo)}" title="remover do histórico">✕</button>
        </div>
      </div>`;
    }).join('') : `<div class="card vazio sub">${filtro ? 'Nada no histórico com esse nome.' : 'Suas buscas vão aparecer aqui, com foto, menor preço e se o preço caiu ou subiu desde a última vez.'}</div>`;
    alvo.querySelectorAll('[data-fav]').forEach((b) => b.addEventListener('click', async () => { await H.favoritar(b.dataset.fav); desenharHistorico(filtro); window.MizanPainel?.atualizar(); }));
    alvo.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => { await H.remover(b.dataset.del); desenharHistorico(filtro); }));
  }

  async function telaDesempenho() {
    document.title = 'Desempenho — Mizan';
    app.innerHTML = '<h1>⏱ Desempenho das lojas</h1><p class="sub">Carregando…</p>';
    let lista = [];
    try { lista = await (await fetch((window.MizanAoVivo?.API ?? '') + '/api/metricas')).json(); } catch {
      app.innerHTML = '<h1>⏱ Desempenho das lojas</h1><div class="card">Ligue o Mizan no PC para ver as medições.</div>'; return;
    }
    const medidas = lista.filter((l) => l.buscas).sort((a, b) => (a.medianaMs ?? 1e9) - (b.medianaMs ?? 1e9));
    const max = Math.max(...medidas.map((l) => l.medianaMs || 0), 1);
    const tipo = { vtex: '⚡ busca pública', shopify: '⚡ busca pública', comparador: '🔎 comparador', chrome: '🌐 Chrome' };
    const pct = (x) => (x == null ? '—' : Math.round(x * 100) + '%');
    const rapidas = medidas.filter((l) => (l.medianaMs ?? 1e9) < 2000).length;
    app.innerHTML = `
      <h1>⏱ Desempenho das lojas</h1>
      <p class="sub">Tempo mediano e taxa de sucesso nas últimas 30 buscas de cada loja. O Mizan usa isso para decidir a ordem:
        as rápidas respondem primeiro, e uma loja que falha seguidamente é pausada por 30 min.</p>
      <div class="kpis card"><div><div class="sub pequeno">Lojas medidas</div><div class="kpi">${medidas.length}</div></div>
        <div><div class="sub pequeno">Respondem em menos de 2 s</div><div class="kpi">${rapidas}</div></div>
        <div><div class="sub pequeno">Pausadas agora</div><div class="kpi">${lista.filter((l) => l.pausada).length}</div></div></div>
      <div class="tabela-wrap"><table>
        <thead><tr><th>Loja</th><th>Leitura</th><th>Tempo mediano</th><th class="num">Sucesso</th><th class="num">Com resultado</th><th class="num">Buscas</th></tr></thead>
        <tbody>${medidas.map((l) => `<tr>
          <th>${esc(l.nome)}${l.pausada ? ' <span class="tag conf-desconhecida">pausada</span>' : ''}</th>
          <td><span class="tipo">${tipo[l.tipo] || l.tipo}</span></td>
          <td><div style="display:flex;gap:8px;align-items:center"><span class="g-trilho" style="flex:1;min-width:80px"><i class="g-barra ${(l.medianaMs ?? 1e9) < 2000 ? 'melhor' : ''}" style="width:${((l.medianaMs || 0) / max) * 100}%"></i></span>
            <b style="min-width:52px;text-align:right">${l.medianaMs != null ? (l.medianaMs / 1000).toFixed(1).replace('.', ',') + ' s' : '—'}</b></div></td>
          <td class="num ${l.sucesso < 0.5 ? 'ruim' : ''}">${pct(l.sucesso)}</td><td class="num">${pct(l.comResultado)}</td><td class="num">${l.buscas}</td></tr>`).join('')}</tbody>
      </table></div>
      ${lista.filter((l) => !l.buscas).length ? `<p class="sub pequeno">Ainda sem medição: ${lista.filter((l) => !l.buscas).map((l) => esc(l.nome)).join(', ')}.</p>` : ''}`;
  }

  function telaBusca(termo) {
    document.title = `${termo} — Mizan`;
    document.getElementById('termo').value = termo;
    const t = semAcento(termo);
    const achadas = PESQ.filter((p) =>
      semAcento([p.titulo, p.pedido, p.categoria, ...p.produtos.map((x) => `${x.nome} ${x.marca} ${x.modelo}`)].join(' ')).includes(t) ||
      t.split(/\s+/).filter((w) => w.length > 2).every((w) => semAcento(JSON.stringify([p.titulo, p.produtos.map((x) => x.nome)])).includes(w)),
    );
    const modo = termo.includes('+') ? 'Combinação' : termo.includes(',') ? 'Similares lado a lado' : 'Mesmo produto em todas as lojas';
    const partes = termo.split(/[+,]/).map((s) => s.trim()).filter(Boolean);
    app.innerHTML = `
      <h1>“${esc(termo)}”</h1>
      <p class="sub pequeno">${modo} · ao vivo agora · <span title="vírgula = comparar similares; + = montar combinação">dica: <code>a, b, c</code> compara similares · <code>a + b + c</code> monta combinação</span></p>
      ${achadas.length ? `<h2>Já pesquisado a fundo</h2><div class="grade">${achadas.map(cartaoPesquisa).join('')}</div>` : ''}
      <h2>Ao vivo nas lojas</h2>
      <div id="aoVivo"></div>
      <h2>Pesquisa profunda com o Claude</h2>
      <div class="card">${blocoComando(termo)}</div>
      <h2>Abrir direto nas lojas</h2>
      <div class="card">${partes.map((p) => `${partes.length > 1 ? `<h3>${esc(p)}</h3>` : ''}${atalhos(p)}`).join('')}</div>`;
    let visao = 'rapida';
    try { visao = localStorage.getItem('mizan:visao') || 'rapida'; } catch {}
    // busca em inglês/espanhol → português das lojas brasileiras
    const termoLojas = window.MizanIdioma?.traduzirBusca(termo) ?? termo;
    if (termoLojas !== termo) {
      const aviso = document.createElement('p');
      aviso.className = 'sub pequeno sem-traducao';
      aviso.textContent = `🌐 ${{ en: 'Searching Brazilian stores as', es: 'Buscando en las tiendas brasileñas como' }[window.MizanIdioma.lang] || 'Buscando como'}: “${termoLojas}”`;
      document.getElementById('aoVivo').before(aviso);
    }
    window.MizanHistorico?.carregar().finally(() => window.MizanAoVivo?.iniciar(document.getElementById('aoVivo'), termoLojas, visao));
  }

  function telaPesquisa(id) {
    const p = PESQ.find((x) => x.id === id);
    if (!p) { app.innerHTML = `<div class="card vazio"><h3>Pesquisa não encontrada</h3><a href="#/">Voltar</a></div>`; return; }
    document.title = `${p.titulo} — Mizan`;
    const chavePesos = `pesos:${p.id}`;
    const chaveSel = `sel:${p.id}`;
    const chaveCheck = `check:${p.id}`;
    let pesos = store.get(chavePesos, {});
    let selecionados = store.get(chaveSel, p.produtos.map((x) => x.id));
    const prodById = Object.fromEntries(p.produtos.map((x) => [x.id, x]));
    const idadePreco = diasDesde(p.produtos.flatMap(ofertasValidas).map((o) => o.verificadoEm).sort()[0]);

    const recCard = (rotulo, r) => {
      const prod = r && prodById[r.produto];
      if (!prod) return '';
      const m = menorOferta(prod);
      return `<div class="card rec">
        <div class="selo">${rotulo}</div>
        ${img(prod.imagem, prod.nome, 'thumb grande')}
        <h3>${esc(prod.nome)}</h3>
        <div class="preco">${m ? brl(m.preco) : '<span class="nv">preço não verificado</span>'}</div>
        ${m ? `<div class="sub pequeno">${esc(m.loja)}${m.vendedor && m.vendedor !== m.loja ? ' · vendido por ' + esc(m.vendedor) : ''} · ${dataBR(m.verificadoEm)}</div>` : ''}
        <p class="pequeno">${esc(r.motivo)}</p>
        ${m && urlSegura(m.url) ? `<a class="botao" target="_blank" rel="noopener" href="${esc(m.url)}">Ver na loja ↗</a>` : ''}
      </div>`;
    };

    const fixo = `
      <a href="#/" class="pequeno">← Todas as pesquisas</a>
      <h1>${esc(p.titulo)}</h1>
      <div class="sub pequeno">Pesquisado em ${dataBR(p.data)}${p.categoria ? ' · ' + esc(p.categoria) : ''}${p.contexto?.orcamento ? ' · Orçamento: ' + esc(p.contexto.orcamento) : ''}${p.contexto?.uso ? ' · Uso: ' + esc(p.contexto.uso) : ''}</div>
      ${idadePreco != null && idadePreco > 7 ? `<div class="alerta">⚠ Os preços mais antigos têm ${idadePreco} dias. Rode <code>/atualizar-precos ${esc(p.id)}</code> antes de comprar.</div>` : ''}
      <nav class="toc">${['Veredito', 'Preços', 'Ranking', 'Especificações', 'Produtos', 'Antes de comprar', 'Fontes'].map((s) => `<a class="chip" href="javascript:void 0" data-ir="${s}">${s}</a>`).join('')}</nav>

      <section id="Veredito" class="card"><p class="veredito">${esc(p.resumo)}</p></section>
      <div class="recs">${recCard('🏆 Melhor geral', p.recomendacao?.melhorGeral)}${recCard('💰 Custo-benefício', p.recomendacao?.custoBeneficio)}${recCard('💎 Premium', p.recomendacao?.premium)}</div>

      <h2>Comparar</h2>
      <div class="chips" id="sel">${p.produtos.map((x) => `<span class="chip" data-prod="${esc(x.id)}">${esc(x.nome)}</span>`).join('')}</div>
      <div id="dinamico"></div>`;
    app.innerHTML = fixo;

    const desenhar = () => {
      const prods = p.produtos.filter((x) => selecionados.includes(x.id));
      app.querySelectorAll('[data-prod]').forEach((el) => el.classList.toggle('on', selecionados.includes(el.dataset.prod)));
      const notas = pontuacao(p, pesos);
      const ranking = [...prods].sort((a, b) => notas[b.id] - notas[a.id]);

      // preços: produto x loja
      const lojas = [...new Set(prods.flatMap((x) => (x.ofertas || []).map((o) => o.loja)))];
      const menorGeral = Math.min(...prods.map(menorOferta).filter(Boolean).map((o) => o.preco));
      const tabelaPrecos = `<div class="tabela-wrap"><table>
        <thead><tr><th>Produto</th><th class="num">Menor preço</th>${lojas.map((l) => `<th class="num">${esc(l)}</th>`).join('')}</tr></thead>
        <tbody>${prods.map((x) => {
          const m = menorOferta(x);
          return `<tr><th>${esc(x.nome)}${x.referenciaPreco ? `<div class="sub pequeno" style="font-weight:400;white-space:normal">${esc(x.referenciaPreco)}</div>` : ''}</th>
            <td class="num ${m && m.preco === menorGeral ? 'menor' : ''}">${m ? brl(m.preco) : '<span class="nv">—</span>'}</td>
            ${lojas.map((l) => {
              const o = (x.ofertas || []).find((y) => y.loja === l);
              if (!o) return '<td class="num nv">—</td>';
              if (o.preco == null) return `<td class="num nv" title="${esc(o.observacao || '')}">não verificado</td>`;
              const det = [o.parcelas && o.precoParcelado ? `${o.parcelas}: ${brl(o.precoParcelado)}` : o.parcelas, o.frete, o.vendedor && o.vendedor !== l ? 'vend.: ' + o.vendedor : '', o.lojaOficial ? 'loja oficial' : '', o.observacao].filter(Boolean).join(' · ');
              return `<td class="num ${m && o === m ? 'menor' : ''}"><a target="_blank" rel="noopener" href="${esc(urlSegura(o.url) || '#')}">${brl(o.preco)}</a>
                <div class="sub pequeno" style="font-weight:400;white-space:normal;max-width:220px;margin-left:auto">${esc(det)} · ${dataBR(o.verificadoEm)}</div></td>`;
            }).join('')}</tr>`;
        }).join('')}</tbody></table></div>
        <p class="sub pequeno">Preço à vista/Pix. Verde = menor preço do produto; verde forte na 2ª coluna = mais barato da comparação.</p>`;

      // ranking ponderado com pesos ajustáveis
      const crits = p.criterios || [];
      const tabelaRanking = `<div class="card">
        <p class="sub pequeno" style="margin-top:0">Ajuste o quanto cada critério importa para você (0 = ignora, 5 = essencial). O ranking recalcula na hora.</p>
        <div class="pesos">${crits.map((c) => `<div><label><span>${esc(c.nome)}</span><b data-peso-val="${esc(c.id)}">${pesos[c.id] ?? c.peso}</b></label>
          <input type="range" min="0" max="5" step="1" value="${pesos[c.id] ?? c.peso}" data-peso="${esc(c.id)}"></div>`).join('')}</div>
        <button class="secundario" id="resetPesos">Voltar aos pesos sugeridos</button>
        ${(() => {
          const mg = prodById[p.recomendacao?.melhorGeral?.produto];
          return mg && ranking[0] && ranking[0].id !== mg.id && selecionados.includes(mg.id)
            ? `<div class="alerta" style="margin-bottom:0">Com estes pesos, o 1º lugar é <b>${esc(ranking[0].nome)}</b>; o veredito escolheu <b>${esc(mg.nome)}</b> como melhor geral: ${esc(p.recomendacao.melhorGeral.motivo)}</div>`
            : '';
        })()}</div>
        <div class="tabela-wrap" style="margin-top:12px"><table>
        <thead><tr><th>#</th><th>Produto</th><th>Nota final</th>${crits.map((c) => `<th class="num">${esc(c.nome)}</th>`).join('')}<th class="num">Menor preço</th></tr></thead>
        <tbody>${ranking.map((x, i) => `<tr><td>${i + 1}º</td><th>${esc(x.nome)}</th>
          <td><div style="display:flex;gap:8px;align-items:center"><b>${notas[x.id].toFixed(1)}</b><div class="barra"><i style="width:${notas[x.id] * 10}%"></i></div></div></td>
          ${crits.map((c) => {
            const v = x.notas?.[c.id];
            const melhor = Math.max(...prods.map((y) => y.notas?.[c.id] ?? -1));
            return `<td class="num ${v === melhor && prods.length > 1 ? 'menor' : ''}" title="${esc(x.justificativaNotas?.[c.id] || '')}">${v ?? '—'}</td>`;
          }).join('')}
          <td class="num">${brl(menorOferta(x)?.preco) || '—'}</td></tr>`).join('')}</tbody></table></div>`;

      // especificações
      const chaves = [...new Set(prods.flatMap((x) => Object.keys(x.especificacoes || {})))];
      const soDif = store.get('soDif', false);
      const linhasSpec = chaves.map((k) => {
        const vals = prods.map((x) => x.especificacoes?.[k] ?? null);
        const difere = new Set(vals.map((v) => semAcento(v ?? ''))).size > 1;
        return { k, vals, difere };
      }).filter((l) => !soDif || l.difere);
      const tabelaSpecs = `<label class="pequeno"><input type="checkbox" id="soDif" ${soDif ? 'checked' : ''}> Mostrar só o que é diferente</label>
        <div class="tabela-wrap" style="margin-top:8px"><table>
        <thead><tr><th></th>${prods.map((x) => `<th>${esc(x.nome)}</th>`).join('')}</tr></thead>
        <tbody>${linhasSpec.map((l) => `<tr class="${l.difere ? 'difere' : ''}"><th>${esc(l.k)}</th>${l.vals.map((v) => `<td>${v == null ? '<span class="nv">—</span>' : esc(v)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div><p class="sub pequeno">Linhas destacadas = os produtos diferem nesse item.</p>`;

      // cartões detalhados
      const cartoes = `<div class="prod-cards">${prods.map((x) => {
        const o = x.opinioes || {};
        return `<div class="card">
          ${img(x.imagem, x.nome, 'thumb grande')}
          <h3>${esc(x.nome)}</h3>
          <div class="sub pequeno">${esc(x.resumo || '')}</div>
          ${o.nota != null ? `<p><span class="estrelas">★ ${o.nota.toString().replace('.', ',')}/${o.escala || 5}</span> <span class="sub pequeno">${o.avaliacoes ? o.avaliacoes.toLocaleString('pt-BR') + ' avaliações' : ''}${o.fontes?.length ? ' · ' + esc(o.fontes.join(', ')) : ''}</span></p>` : '<p class="nv pequeno">sem nota de compradores verificada</p>'}
          ${o.resumo ? `<p class="pequeno">${esc(o.resumo)}</p>` : ''}
          ${x.pros?.length ? `<ul class="pros">${x.pros.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          ${x.contras?.length ? `<ul class="contras">${x.contras.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          ${(x.alertas || []).map((a) => `<div class="alerta">⚠ ${esc(a)}</div>`).join('')}
          ${o.reviews?.length ? `<div class="pequeno"><b>Reviews:</b> ${o.reviews.map((r) => `<a target="_blank" rel="noopener" href="${esc(urlSegura(r.url) || '#')}">${esc(r.fonte)}</a>${r.veredito ? ' — ' + esc(r.veredito) : ''}`).join('<br>')}</div>` : ''}
          ${x.historicoPrecos?.length > 1 ? `<div class="pequeno sub">Histórico: ${x.historicoPrecos.map((h) => `${dataBR(h.data)} ${brl(h.menor)}`).join(' → ')}</div>` : ''}
          <div class="chips" style="margin-top:10px">
            ${urlSegura(x.paginaOficial) ? `<a class="chip" target="_blank" rel="noopener" href="${esc(x.paginaOficial)}">Site oficial</a>` : ''}
            ${LOJAS.filter((l) => ['Google Shopping', 'Zoom', 'Reclame Aqui', 'YouTube (review)'].includes(l.nome)).map((l) => `<a class="chip" target="_blank" rel="noopener" href="${esc(linkLoja(l, x.nome))}">${esc(l.nome)}</a>`).join('')}
          </div></div>`;
      }).join('')}</div>`;

      const marcados = store.get(chaveCheck, {});
      const antes = `<div class="card">
        ${(p.armadilhas || []).map((a) => `<div class="alerta">⚠ ${esc(a)}</div>`).join('')}
        <div class="checklist">${(p.checklist || []).map((c, i) => `<label><input type="checkbox" data-check="${i}" ${marcados[i] ? 'checked' : ''}><span>${esc(c)}</span></label>`).join('')}</div></div>`;

      const fontes = `<div class="card pequeno"><ul>${(p.fontes || []).map((f) => `<li><a target="_blank" rel="noopener" href="${esc(urlSegura(f.url) || '#')}">${esc(f.titulo || f.url)}</a></li>`).join('')}</ul>
        ${p.pedido ? `<p class="sub">Pedido original: “${esc(p.pedido)}”</p>` : ''}</div>`;

      document.getElementById('dinamico').innerHTML = prods.length
        ? `<h2 id="Preços">Preços por loja</h2>${tabelaPrecos}
           <h2 id="Ranking">Ranking ponderado</h2>${tabelaRanking}
           <h2 id="Especificações">Especificações técnicas</h2>${tabelaSpecs}
           <h2 id="Produtos">Produtos, opiniões e alertas</h2>${cartoes}
           <h2 id="Antes de comprar">Antes de comprar</h2>${antes}
           <h2 id="Fontes">Fontes</h2>${fontes}`
        : '<p class="sub">Selecione ao menos um produto acima.</p>';

      // eventos da parte dinâmica
      app.querySelectorAll('[data-peso]').forEach((el) => el.addEventListener('input', () => {
        pesos = { ...pesos, [el.dataset.peso]: Number(el.value) };
        store.set(chavePesos, pesos);
        const y = window.scrollY; desenhar(); window.scrollTo(0, y);
      }));
      document.getElementById('resetPesos')?.addEventListener('click', () => { pesos = {}; store.set(chavePesos, pesos); desenhar(); });
      document.getElementById('soDif')?.addEventListener('change', (e) => { store.set('soDif', e.target.checked); const y = window.scrollY; desenhar(); window.scrollTo(0, y); });
      app.querySelectorAll('[data-check]').forEach((el) => el.addEventListener('change', () => {
        const m = store.get(chaveCheck, {}); m[el.dataset.check] = el.checked; store.set(chaveCheck, m);
      }));
    };

    app.querySelectorAll('[data-prod]').forEach((el) => el.addEventListener('click', () => {
      const id = el.dataset.prod;
      selecionados = selecionados.includes(id) ? selecionados.filter((x) => x !== id) : [...selecionados, id];
      store.set(chaveSel, selecionados);
      desenhar();
    }));
    app.querySelectorAll('[data-ir]').forEach((el) => el.addEventListener('click', () => document.getElementById(el.dataset.ir)?.scrollIntoView({ behavior: 'smooth' })));
    desenhar();
    window.scrollTo(0, 0);
  }

  // ---------- roteamento ----------
  function rota() {
    const h = decodeURIComponent(location.hash.slice(1) || '/');
    if (h.startsWith('/p/')) return telaPesquisa(h.slice(3));
    if (h.startsWith('/buscar/')) return telaBusca(h.slice(8));
    if (h === '/desempenho') return telaDesempenho();
    if (h.startsWith('/similares/')) return window.MizanComparar?.tela(app, h.slice(11));
    document.getElementById('termo').value = '';
    telaInicio();
  }
  document.getElementById('busca').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = document.getElementById('termo').value.trim();
    location.hash = t ? '/buscar/' + encodeURIComponent(t) : '/';
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copiar]');
    if (!b) return;
    navigator.clipboard?.writeText(b.dataset.copiar).then(() => { b.textContent = 'Copiado ✓'; setTimeout(() => (b.textContent = 'Copiar'), 1500); });
  });
  window.addEventListener('hashchange', rota);
  rota();
})();
