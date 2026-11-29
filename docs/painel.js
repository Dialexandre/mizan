// Barra lateral "Para você": alertas de preço, descontos, monitorados, recentes, sugestões e o que a casa mais busca.
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (n) => (n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  const API = () => window.MizanAoVivo?.API ?? '';
  const quando = (iso) => {
    if (!iso) return '';
    const m = (Date.now() - new Date(iso)) / 60000;
    return m < 1 ? 'agora' : m < 60 ? `há ${Math.round(m)} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : m < 2880 ? 'ontem' : new Date(iso).toLocaleDateString('pt-BR');
  };
  const busca = (t) => `#/buscar/${encodeURIComponent(t)}`;
  const mini = (src, alt = '') => (src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'mini semimg',textContent:'🛍️'}))">` : '<span class="mini semimg">🛍️</span>');

  const lateral = document.getElementById('lateral');
  const vela = document.getElementById('vela');
  const badge = document.getElementById('badgeAlertas');
  let dados = null;

  function secao(titulo, corpo, extra = '') {
    return corpo ? `<section class="lat-secao"><div class="lat-titulo">${titulo}${extra}</div>${corpo}</section>` : '';
  }

  function desenhar() {
    if (!dados) {
      lateral.innerHTML = `<section class="lat-secao"><div class="lat-titulo">✨ Para você</div>
        <p class="sub pequeno">Ligue o Mizan no PC para ver alertas de preço, descontos e recomendações aqui.</p></section>`;
      return;
    }
    const d = dados;
    const alertas = d.alertas.map((a) => `<a class="lat-item alerta-preco ${a.lido ? '' : 'novo'}" href="${esc(a.url)}" target="_blank" rel="noopener">
        ${mini(a.imagem)}<span class="lat-txt"><b>${esc(a.termo)}</b>
        <span class="pequeno">de <s>${brl(a.de)}</s> por <b class="bom">${brl(a.por)}</b> · ${esc(a.loja)}</span>
        <span class="pequeno sub">▼ ${Math.round((1 - a.por / a.de) * 100)}% · ${quando(a.quando)}</span></span></a>`).join('');
    const descontos = d.descontos.map((x) => `<a class="lat-item" href="${esc(x.url)}" target="_blank" rel="noopener">
        ${mini(x.imagem)}<span class="lat-txt"><span class="lat-nome">${esc(x.nome)}</span>
        <span class="pequeno"><b>${brl(x.preco)}</b> <s class="sub">${brl(x.precoDe)}</s> <span class="selo-desc">−${x.pct}%</span></span>
        <span class="pequeno sub">${esc(x.loja)}</span></span></a>`).join('');
    const monitorados = d.monitorados.map((m) => {
      const atual = m.vigia?.preco ?? m.resumo?.menor;
      return `<a class="lat-item" href="${busca(m.termo)}">${mini(m.vigia?.imagem || m.resumo?.imagem)}<span class="lat-txt"><b>${esc(m.termo)}</b>
        <span class="pequeno">${atual != null ? brl(atual) : '—'}${m.vigia?.loja ? ' · ' + esc(m.vigia.loja) : ''}</span>
        <span class="pequeno sub">${m.conferido ? 'conferido ' + quando(m.conferido) : 'aguardando 1ª conferência'}</span></span></a>`;
    }).join('');
    const recentes = d.recentes.map((r) => {
      const delta = r.resumo?.menor != null && r.precoAnterior != null ? r.resumo.menor - r.precoAnterior : 0;
      return `<a class="lat-item" href="${busca(r.termo)}">${mini(r.resumo?.imagem)}<span class="lat-txt"><b>${esc(r.termo)}</b>
        <span class="pequeno">${r.resumo?.menor != null ? brl(r.resumo.menor) : '—'}${Math.abs(delta) >= 1 ? ` <span class="${delta < 0 ? 'bom' : 'ruim'}">${delta < 0 ? '▼' : '▲'} ${brl(Math.abs(delta))}</span>` : ''}</span>
        <span class="pequeno sub">${quando(r.quando)}</span></span></a>`;
    }).join('');
    const sugestoes = d.sugestoes.length ? `<div class="chips">${d.sugestoes.map((s) => `<a class="chip" href="${busca(s.texto)}" title="porque você buscou ${esc(s.porque)}">${esc(s.texto)}</a>`).join('')}</div>` : '';
    const populares = d.populares.length ? `<div class="chips">${d.populares.map((p) => `<a class="chip" href="${busca(p.termo)}">${esc(p.termo)} <span class="sub">${p.vezes}×</span></a>`).join('')}</div>` : '';

    lateral.innerHTML = `
      <button class="fechar-lateral secundario pequeno" aria-label="fechar">✕</button>
      ${secao('🔔 Preço caiu', alertas || '<p class="sub pequeno">Nenhuma queda ainda. Favorite (☆) uma busca e o Mizan confere o preço sozinho a cada 3 h.</p>',
        `<button class="lat-acao" id="conferirAgora" title="conferir agora os monitorados">↻</button>`)}
      ${secao('⭐ Monitorados', monitorados)}
      ${secao('🔥 Descontos das suas buscas', descontos)}
      ${secao('✨ Talvez você goste', sugestoes)}
      ${secao('🕘 Recentes', recentes)}
      ${secao('🏠 Mais buscados na casa', populares)}
      <p class="sub pequeno lat-rodape">${d.ultimaRodada ? 'Última conferência automática: ' + quando(d.ultimaRodada) : 'A primeira conferência automática roda 2 min depois de ligar o Mizan.'}</p>`;

    lateral.querySelector('.fechar-lateral')?.addEventListener('click', fecharGaveta);
    lateral.querySelector('#conferirAgora')?.addEventListener('click', async (e) => {
      const b = e.currentTarget; b.textContent = '…'; b.disabled = true;
      try { await fetch(API() + '/api/vigia', { method: 'POST' }); } catch {}
      await atualizar();
    });
    lateral.querySelectorAll('a.lat-item, a.chip').forEach((a) => a.addEventListener('click', fecharGaveta));
    if (d.naoLidos) { badge.textContent = d.naoLidos; badge.hidden = false; } else badge.hidden = true;
  }

  async function atualizar() {
    try {
      const r = await fetch(API() + '/api/painel', { signal: AbortSignal.timeout(6000) });
      dados = r.ok ? await r.json() : null;
    } catch { dados = null; }
    desenhar();
  }

  // gaveta no celular
  function abrirGaveta() {
    lateral.classList.add('aberta'); vela.hidden = false;
    if (dados?.naoLidos) fetch(API() + '/api/vigia', { method: 'DELETE' }).then(() => { dados.naoLidos = 0; badge.hidden = true; }).catch(() => {});
  }
  function fecharGaveta() { lateral.classList.remove('aberta'); vela.hidden = true; }
  document.getElementById('abrirLateral')?.addEventListener('click', () => (lateral.classList.contains('aberta') ? fecharGaveta() : abrirGaveta()));
  vela.addEventListener('click', fecharGaveta);

  window.MizanPainel = { atualizar };
  atualizar();
  setInterval(atualizar, 5 * 60 * 1000);
})();
