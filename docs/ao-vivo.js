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
  // "5 litros" → "5l", "128 GB" → "128gb", "5,5L" → "5p5l": especificação vira um token só, comparável
  const UNIDADES = [[/ml\b/g, 'ml'], [/gr?\b|gramas?\b/g, 'g'], [/litros?|lts?\b/g, 'l'], [/polegadas?|pol\b|"/g, 'pol'], [/gigas?|gb\b/g, 'gb'], [/teras?|tb\b/g, 'tb'], [/watts?\b/g, 'w'], [/volts?\b/g, 'v'], [/quilos?|kg\b/g, 'kg'], [/mah\b/g, 'mah'], [/btus?\b/g, 'btu']];
  // sinônimos do jeito que as lojas escrevem → uma palavra só
  const SINONIMOS = [
    [/\bair ?fryer\b|\bfritadeira( eletrica)?( sem oleo)?\b|\bfritadeira eletrica\b/g, 'airfryer'],
    [/\bsmartphones?\b|\bcelular(es)?\b|\btelefone celular\b/g, 'celular'],
    [/\bheadphones?\b|\bheadsets?\b|\bfones? de ouvido\b|\bfones?\b/g, 'fone'],
    [/\brefrigerador(es)?\b|\bgeladeiras?\b/g, 'geladeira'],
    [/\btelevis(ao|or|ores)\b|\bsmart ?tv\b|\btv\b/g, 'tv'],
    [/\blaptops?\b|\bnotebooks?\b/g, 'notebook'],
    [/\bmaquina de lavar( roupas?)?\b|\blavadora( de roupas?)?\b/g, 'lavadora'],
    [/\baspirador(es)? robo\b|\brobo aspirador\b/g, 'roboaspirador'],
  ];
  const espec = (s) => {
    let x = norm(s).replace(/(\d)[,.](\d)/g, '$1p$2');
    for (const [re, c] of SINONIMOS) x = x.replace(re, c);
    for (const [re, u] of UNIDADES) x = x.replace(new RegExp(`(\\d)\\s*(${re.source})`, 'g'), `$1${u} `);
    return x;
  };
  const tokens = (s) => espec(s).replace(/[^a-z0-9.,\- ]/g, ' ').split(/[\s,]+/).map((t) => t.replace(/^[-.]+|[-.]+$/g, '')).filter((t) => t.length >= 2 && !PARADAS.has(t));
  const ehEspec = (t) => /^\d+(p\d+)?(l|ml|g|pol|gb|tb|w|v|kg|mah|btu)$/.test(t);
  const ehModelo = (t) => /\d/.test(t) && /[a-z]/.test(t) && !UNIDADE.test(t) && !ehEspec(t) && t.length >= 3;

  // acessório: começa com capa/case/película/cabo… ou é "compatível com"/"para <modelo>"
  const ACESSORIO_INICIO = /^(?:[a-z0-9·.\- ]{0,12}\s)?(capa|capinha|case|estojo|bolsa para|pelicula|protetor de tela|suporte|cabo|carregador para|adaptador|almofadas?|espumas?|ear ?pads?|borrachas?|ponteiras?|refil|pecas?|reposicao|controle remoto para|skin|adesivo|alca|pulseira para|kit de limpeza|limpador)\b/;
  function ehAcessorio(nome) {
    const n = norm(nome).replace(/[^a-z0-9·.\- ]/g, ' ').replace(/\s+/g, ' ').trim();
    return ACESSORIO_INICIO.test(n) || /\b(compativel com|compativel)\b/.test(n) || /\b(capa|case|pelicula|almofada|espuma|cabo|suporte)\b.*\bpara\b/.test(n);
  }

  // quão bem o nome do item corresponde ao que foi digitado (0–1); código de modelo faltando derruba a nota
  function relevancia(nome, termo) {
    const q = tokens(termo);
    if (!q.length) return 0;
    const n = espec(nome).replace(/[^a-z0-9]/g, ' ');
    const nJunto = n.replace(/\s+/g, '');
    let peso = 0, achou = 0, modeloFaltando = false;
    for (const t of q) {
      const obrigatorio = ehModelo(t) || ehEspec(t); // modelo e especificação (5l, 128gb, 55pol) não podem faltar
      const w = obrigatorio ? 2 : 1;
      peso += w;
      const tLimpo = t.replace(/[^a-z0-9]/g, '');
      const tem = ehEspec(t)
        ? new RegExp(`(^|\\s)${tLimpo}(\\s|$)`).test(n)
        : new RegExp(`(^|\\s)${tLimpo}`).test(n) || (tLimpo.length >= 4 && nJunto.includes(tLimpo));
      if (tem) achou += w; else if (obrigatorio) modeloFaltando = true;
    }
    let r = achou / peso;
    if (modeloFaltando) r = Math.min(r, 0.45);
    // acessório (capa, película, cabo "para Tune 520BT"…) não compete com o produto, a menos que você peça acessório
    if (ehAcessorio(nome) && !ehAcessorio(termo)) r = Math.min(r, 0.5);
    // complemento: "Bolo PARA air fryer", "Forma PARA air fryer" — o que você buscou só aparece depois de "para"
    const iPara = n.search(/(^|\s)(para|p\/)\s/);
    if (iPara > 2 && !/(^|\s)para\s/.test(` ${norm(termo)} `)) {
      const posicoes = q.map((t) => { const tl = t.replace(/[^a-z0-9]/g, ''); const m = n.match(new RegExp(`(^|\\s)${tl}`)); return m ? m.index : -1; }).filter((i) => i >= 0);
      if (posicoes.length && posicoes.every((i) => i > iPara)) r = Math.min(r, 0.5);
    }
    return r;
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
      const vistos = new Set(); // a mesma oferta repetida na página da loja
      g.itens = g.itens.filter((i) => { const k = `${i.loja}|${i.preco}|${norm(i.nome)}`; if (vistos.has(k)) return false; vistos.add(k); return true; });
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
      // nome do anúncio mais avaliado (costuma ser o mais claro); sem avaliações, o de tamanho mediano
      const porNome = [...g.itens].sort((a, b) => (b.avaliacoes || 0) - (a.avaliacoes || 0));
      g.nome = porNome[0].avaliacoes ? porNome[0].nome : g.itens.map((i) => i.nome).sort((a, b) => a.length - b.length)[Math.floor(g.itens.length / 2)];
      if (g.nome.length > 90) g.nome = g.nome.slice(0, 90) + '…';
      g.imagem = g.itens.find((i) => i.imagem)?.imagem;
      return g;
    });
  }

  // Atributos técnicos lidos do PRÓPRIO anúncio (nada inventado): usados no comparativo entre marcas.
  const ATRIBUTOS = [
    ['Cancelamento de ruído', (n) => (/\banc\b|cancelamento (ativo )?de ruido|noise cancel/.test(n) ? 'sim' : null)],
    ['Bluetooth', (n) => n.match(/bluetooth\s*(\d(?:[.,]\d)?)/)?.[1]?.replace(',', '.') || (/bluetooth/.test(n) ? 'sim' : null)],
    ['Bateria', (n) => n.match(/(\d{1,3})\s*(?:h\b|horas)/)?.[1] && n.match(/(\d{1,3})\s*(?:h\b|horas)/)[1] + ' h'],
    ['Tipo', (n) => (/over[- ]?ear/.test(n) ? 'over-ear' : /on[- ]?ear/.test(n) ? 'on-ear' : /in[- ]?ear|intra[- ]?auricular|earbuds?|tws/.test(n) ? 'in-ear' : null)],
    ['Multiponto', (n) => (/multipont|conexao dupla|dual connect/.test(n) ? 'sim' : null)],
    ['Resistência à água', (n) => n.match(/\bip[x]?\d{1,2}\b/)?.[0]?.toUpperCase() || (/prova d.?agua|resistente a agua/.test(n) ? 'sim' : null)],
    ['Capacidade', (n) => n.match(/(\d+(?:[.,]\d+)?)\s*(?:l\b|litros?)/)?.[1] && n.match(/(\d+(?:[.,]\d+)?)\s*(?:l\b|litros?)/)[1].replace('.', ',') + ' L'],
    ['Potência', (n) => n.match(/(?:^|[\s,(])(\d{2,5})\s*w\b/)?.[1] && n.match(/(?:^|[\s,(])(\d{2,5})\s*w\b/)[1] + ' W'],
    ['Voltagem', (n) => (/bivolt/.test(n) ? 'bivolt' : n.match(/\b(110|127|220)\s*v\b/)?.[1] ? n.match(/\b(110|127|220)\s*v\b/)[1] + 'V' : null)],
    ['Armazenamento', (n) => n.match(/(\d{2,4})\s*gb\b(?!\s*(?:de\s*)?ram)/)?.[1] && n.match(/(\d{2,4})\s*gb\b(?!\s*(?:de\s*)?ram)/)[1] + ' GB'],
    ['RAM', (n) => n.match(/(\d{1,2})\s*gb\s*(?:de\s*)?ram/)?.[1] && n.match(/(\d{1,2})\s*gb\s*(?:de\s*)?ram/)[1] + ' GB'],
    ['Tela', (n) => n.match(/(\d{1,2}(?:[.,]\d)?)\s*(?:"|polegadas|pol\b)/)?.[1] && n.match(/(\d{1,2}(?:[.,]\d)?)\s*(?:"|polegadas|pol\b)/)[1].replace('.', ',') + '"'],
    ['FPS', (n) => n.match(/fps\s*(\d{2,3})/)?.[1] || null],
    ['Tamanho', (n) => tamanho(n)],
    ['Processador', (n) => n.match(/\b(i[3579][- ]?\d{0,5}[a-z]?|ryzen\s*\d|m[1-4]( pro| max)?|snapdragon\s*\d+|core ultra \d)\b/)?.[0] || null],
    ['5G', (n) => (/\b5g\b/.test(n) ? 'sim' : null)],
    ['Sem fio', (n) => (/sem fio|wireless/.test(n) ? 'sim' : null)],
  ];
  function atributos(nome) {
    const n = norm(nome).replace(/[“”]/g, '"');
    const out = {};
    for (const [rot, f] of ATRIBUTOS) { const v = f(n); if (v) out[rot] = v; }
    if (out.Capacidade) delete out.Tamanho; // mesma informação
    if (out.Processador) out.Processador = out.Processador.replace(/^i(\d)/, 'Core i$1').replace(/^m(\d)/, 'M$1').replace(/\b\w/g, (c) => c.toUpperCase());
    return out;
  }

  // tamanho/quantidade do produto (beleza, farmácia, mercado, pet): 50ml, 40g, 15kg, 60 cápsulas…
  function tamanho(nome) {
    const m = norm(nome).match(/(\d+(?:[.,]\d+)?)\s*(ml|g|gr|kg|l|litros?|caps(?:ulas)?|comprimidos|un(?:idades)?)\b/);
    if (!m) return null;
    if ((m[2] === 'g' || m[2] === 'gr') && parseFloat(m[1]) < 10) return null; // "5G" é rede de celular, não 5 gramas
    const u = { gr: 'g', litro: 'L', litros: 'L', l: 'L', capsulas: ' cáps', caps: ' cáps', comprimidos: ' comp', un: ' un', unidades: ' un' }[m[2]] ?? m[2];
    return m[1].replace('.', ',') + u;
  }

  function voltagem(nome) {
    const n = norm(nome);
    if (/bivolt|110\s*\/\s*220|127\s*\/\s*220/.test(n)) return 'bivolt';
    if (/\b(110|127)\s*v\b/.test(n)) return '127V';
    if (/\b220\s*v\b/.test(n)) return '220V';
    return null;
  }

  // "preço bom demais": compara cada oferta com as do MESMO tamanho (30g não é suspeito perto de 200ml)
  function detectorSuspeito(lista) {
    const porTam = {};
    for (const i of lista) if (i.preco != null) (porTam[tamanho(i.nome) || '?'] ||= []).push(i.preco);
    const medGeral = mediana(lista.map((i) => i.preco));
    const med = Object.fromEntries(Object.entries(porTam).map(([t, ps]) => [t, ps.length >= 3 ? mediana(ps) : null]));
    const misturado = Object.keys(porTam).filter((t) => t !== '?').length > 1;
    return (i) => {
      if (i.preco == null) return false;
      const m = med[tamanho(i.nome) || '?'] ?? (misturado ? null : medGeral);
      return !!(m && i.preco < m * 0.55);
    };
  }

  function mediana(xs) {
    const s = xs.filter((x) => x != null).sort((a, b) => a - b);
    return s.length ? s[Math.floor(s.length / 2)] : null;
  }

  // ---------- confiança da loja / vendedor ----------
  const GRANDES = ['amazon', 'magazine luiza', 'magalu', 'americanas', 'kabum', 'fast shop', 'fastshop', 'carrefour', 'casas bahia', 'pontofrio', 'ponto frio', 'ponto', 'extra', 'pichau', 'terabyte', 'submarino', 'shoptime', 'girafa', 'leroy merlin', 'centauro', 'netshoes', 'drogasil', 'droga raia', 'mercado livre', 'havan', 'colombo', 'lojas colombo', 'webcontinental', 'efacil', 'gazin', 'zattini', 'decathlon', 'tok&stok', 'mobly', 'madeiramadeira', 'renner', 'c&a', 'riachuelo', 'boticario', 'natura', 'sephora', 'petz', 'cobasi', 'kalunga', 'saraiva', 'atacadao', 'assai', 'sams club', 'dell', 'lenovo', 'samsung', 'apple', 'lg', 'motorola', 'xiaomi', 'jbl', 'sony', 'philips', 'electrolux', 'brastemp', 'consul', 'mondial', 'britania', 'philco', 'multilaser', 'positivo', 'acer', 'asus', 'logitech', 'anker', 'soundcore', 'hp', 'nike', 'adidas', 'arno', 'tramontina', 'oster', 'black+decker', 'wap',
    // beleza, farmácia, moda, esporte, pet, infantil, casa
    'drogasil', 'droga raia', 'raia', 'drogaria sao paulo', 'pague menos', 'pacheco', 'drogarias pacheco', 'panvel', 'venancio', 'drogaria venancio', 'farmacias app', 'ultrafarma', 'nissei',
    'beleza na web', 'epoca cosmeticos', 'epoca', 'sephora', 'natura', 'boticario', 'o boticario', 'eudora', 'oceane', 'sallve', 'creamy', 'quem disse berenice', 'avon', 'granado',
    'insider', 'cea', 'c&a', 'hering', 'olympikus', 'mizuno', 'asics', 'osklen', 'centauro', 'netshoes', 'dafiti', 'zattini', 'puma', 'fila', 'new balance', 'under armour',
    'petz', 'petlove', 'cobasi', 'ri happy', 'rihappy', 'pbkids', 'atacadao', 'pao de acucar', 'polishop', 'ibyte', 'fast shop', 'growth', 'gsuplementos', 'max titanium', 'integralmedica'];
  const FABRICANTES = ['dell', 'lenovo', 'samsung', 'apple', 'lg', 'motorola', 'xiaomi', 'jbl', 'sony', 'philips', 'electrolux', 'brastemp', 'consul', 'mondial', 'britania', 'philco', 'multilaser', 'positivo', 'acer', 'asus', 'logitech', 'anker', 'soundcore', 'hp', 'nike', 'adidas', 'arno', 'tramontina', 'oster', 'wap'];
  const PLATAFORMAS = ['mercado livre', 'amazon', 'magalu', 'magazine luiza', 'americanas', 'kabum', 'carrefour', 'casas bahia', 'shopee'];
  const limpa = (s) => norm(s).replace(/\.com(\.br)?|loja|oficial|store|brasil|br\b/g, ' ').replace(/[^a-z0-9&+ ]/g, ' ').replace(/\s+/g, ' ').trim();
  const casa = (s, lista) => { const x = limpa(s); return lista.find((n) => x === n || x.startsWith(n + ' ') || x.endsWith(' ' + n) || x.includes(n) && n.length >= 5); };

  // mesmo varejista com nomes diferentes nas fontes (Amazon / Amazon.com.br, Magazine Luiza / Magalu…)
  const CANON = [[/^amazon/i, 'Amazon'], [/magazine ?luiza|^magalu/i, 'Magalu'], [/mercado ?livre/i, 'Mercado Livre'], [/^americanas/i, 'Americanas'],
    [/kabum/i, 'KaBuM!'], [/casas ?bahia/i, 'Casas Bahia'], [/ponto ?frio|^ponto$/i, 'Ponto'], [/^extra(\.com)?/i, 'Extra'], [/fast ?shop/i, 'Fast Shop'], [/carrefour/i, 'Carrefour']];
  const canonLoja = (s) => { for (const [re, n] of CANON) if (re.test(String(s || '').trim())) return n; return s; };

  function confianca(it) {
    const loja = it.loja || '';
    const vend = it.vendedor && limpa(it.vendedor) !== limpa(loja) ? it.vendedor : null;
    // lojas que o Mizan consulta diretamente já são curadas: oficiais da marca ou varejo conhecido
    if (it.curada && !vend) return it.oficialLoja ? { nivel: 'oficial', rotulo: '🏷 Oficial', ok: true } : { nivel: 'grande', rotulo: '✓ Loja conhecida', ok: true };
    if (/loja oficial|oficial/i.test(it.vendedor || '') || (casa(loja, FABRICANTES) && !casa(loja, PLATAFORMAS))) return { nivel: 'oficial', rotulo: '🏷 Oficial', ok: true };
    if (vend) {
      if (casa(vend, FABRICANTES)) return { nivel: 'oficial', rotulo: '🏷 Oficial', ok: true };
      if (casa(vend, GRANDES)) return { nivel: 'grande', rotulo: '✓ Grande varejo', ok: true };
      return { nivel: 'parceiro', rotulo: 'Parceiro', ok: false, dica: `Vendido por ${vend} dentro de ${loja}: veja a reputação do vendedor antes de comprar.` };
    }
    if (casa(loja, GRANDES)) return { nivel: 'grande', rotulo: '✓ Grande varejo', ok: true };
    return { nivel: 'desconhecida', rotulo: '⚠ Desconhecida', ok: false, dica: `Loja pouco conhecida: confira no Reclame Aqui antes.`, reclameAqui: `https://www.reclameaqui.com.br/busca/?q=${encodeURIComponent(loja)}` };
  }

  // "no Mercado Livre", "na Amazon": preposição certa para cada loja
  const LOJAS_MASCULINAS = /^(mercado livre|carrefour|o boticario|boticario|zoom|google shopping|extra|ponto|pao de acucar|atacadao|ri happy|webcontinental|kabum)/;
  const prep = (loja) => (LOJAS_MASCULINAS.test(norm(loja)) ? 'no' : 'na');

  // aviso flutuante (some sozinho)
  function aviso(html) {
    let box = document.getElementById('avisos');
    if (!box) { box = document.createElement('div'); box.id = 'avisos'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'aviso-toast';
    el.innerHTML = html;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.classList.add('saindo'), 3800);
    setTimeout(() => el.remove(), 4300);
  }

  // ---------- 🧠 entender o pedido: orçamento, requisitos e prioridade ----------
  // "fone bluetooth até 300 reais com cancelamento de ruído, mais bem avaliado" →
  // { termo: "fone bluetooth", precoMax: 300, requisitos: [ANC], ordem: 'nota' }
  const REQUISITOS = [
    [/\b(com\s+)?(cancelamento (ativo )?de ruido|anc|noise cancel\w*)\b/, 'Cancelamento de ruído', 'sim', 'cancelamento de ruído'],
    [/\bbivolt\b/, 'Voltagem', 'bivolt', 'bivolt'],
    [/\b(110|127)\s*v\b/, 'Voltagem', '127V', '127V'],
    [/\b220\s*v\b/, 'Voltagem', '220V', '220V'],
    [/\b(a|à) prova d.?agua|resistente a agua|\bipx?\d\b/, 'Resistência à água', null, 'resistente à água'],
    [/\bmultipont\w*\b/, 'Multiponto', 'sim', 'multiponto'],
    [/\b(com\s+)?5g\b/, '5G', 'sim', '5G'],
  ];
  function numeroBR(s, mil) {
    let n = Number(String(s).replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
    if (mil) n *= 1000;
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  function entenderPedido(entrada) {
    let t = ` ${norm(entrada)} `;
    const out = { precoMin: null, precoMax: null, requisitos: [], ordem: null, entendido: [] };
    const moeda = String.raw`(?:r\$\s*)?([\d.,]+)\s*(mil|k)?\s*(?:reais|r\$)?`;
    let m;
    if ((m = t.match(new RegExp(String.raw`\bentre\s+${moeda}\s+e\s+${moeda}`)))) {
      out.precoMin = numeroBR(m[1], m[2] || m[4]); out.precoMax = numeroBR(m[3], m[4]); t = t.replace(m[0], ' ');
    }
    if ((m = t.match(new RegExp(String.raw`\b(ate|abaixo de|menos de|no maximo|max(imo)?|por ate|custando ate)\s+${moeda}`)))) {
      out.precoMax = numeroBR(m[3], m[4]); t = t.replace(m[0], ' ');
    }
    if ((m = t.match(new RegExp(String.raw`\b(acima de|mais de|a partir de|minimo( de)?)\s+${moeda}`)))) {
      out.precoMin = numeroBR(m[3], m[4]); t = t.replace(m[0], ' ');
    }
    for (const [re, attr, valor, rotulo] of REQUISITOS) {
      if (re.test(t)) { out.requisitos.push({ attr, valor, rotulo }); t = t.replace(re, ' '); }
    }
    if (/\b(mais barat[oa]s?|menor preco|economic[oa])\b/.test(t)) { out.ordem = 'preco'; t = t.replace(/\b(o |a )?(mais barat[oa]s?|menor preco|economic[oa])\b/, ' '); }
    if (/\b(melhor(es)? avaliad[oa]s?|mais bem avaliad[oa]s?|bem avaliad[oa]s?)\b/.test(t)) { out.ordem = 'nota'; t = t.replace(/\b(o |a )?(melhor(es)? avaliad[oa]s?|mais bem avaliad[oa]s?|bem avaliad[oa]s?)\b/, ' '); }
    if (/\bcusto[- ]beneficio\b/.test(t)) { out.ordem = 'custo'; t = t.replace(/\b(melhor |o |de )?custo[- ]beneficio\b/, ' '); }
    // palavras de conversa que atrapalham a busca nas lojas
    t = t.replace(/\b(quero|queria|preciso( de)?|procuro|busco|estou procurando|me (indica|recomenda)|qual( e| o)?( melhor)?|um|uma|uns|umas|bom|boa|pra mim|para mim|por favor|reais|com|que|seja)\b/g, ' ');
    out.termo = t.replace(/[?!.,;]+/g, ' ').replace(/\s+/g, ' ').trim() || norm(entrada);
    if (out.precoMax && out.precoMin) out.entendido.push(`entre ${brl(out.precoMin)} e ${brl(out.precoMax)}`);
    else if (out.precoMax) out.entendido.push(`até ${brl(out.precoMax)}`);
    else if (out.precoMin) out.entendido.push(`a partir de ${brl(out.precoMin)}`);
    for (const r of out.requisitos) out.entendido.push(r.rotulo);
    if (out.ordem) out.entendido.push({ preco: 'o mais barato', nota: 'o mais bem avaliado', custo: 'o melhor custo-benefício' }[out.ordem]);
    return out;
  }
  // a oferta atende ao pedido? (orçamento + requisitos lidos do anúncio)
  function atende(i, pedido) {
    if (!pedido) return true;
    if (pedido.precoMax && i.preco > pedido.precoMax) return false;
    if (pedido.precoMin && i.preco < pedido.precoMin) return false;
    const a = atributos(i.nome);
    return pedido.requisitos.every((r) => a[r.attr] && (!r.valor || a[r.attr] === r.valor || (r.attr === 'Voltagem' && a.Voltagem === 'bivolt')));
  }

  // ---------- identidade visual das lojas: logotipo, estrelas, perfil ----------
  const DOMINIOS = {
    'amazon': 'amazon.com.br', 'mercado livre': 'mercadolivre.com.br', 'americanas': 'americanas.com.br', 'magalu': 'magazineluiza.com.br',
    'kabum!': 'kabum.com.br', 'casas bahia': 'casasbahia.com.br', 'ponto': 'pontofrio.com.br', 'extra': 'extra.com.br', 'carrefour': 'carrefour.com.br',
    'fast shop': 'fastshop.com.br', 'shopee': 'shopee.com.br', 'aliexpress': 'aliexpress.com', 'shein': 'shein.com', 'submarino': 'submarino.com.br',
    'drogasil': 'drogasil.com.br', 'droga raia': 'drogaraia.com.br', 'pague menos': 'paguemenos.com.br', 'drogaria sao paulo': 'drogariasaopaulo.com.br',
    'drogarias pacheco': 'drogariaspacheco.com.br', 'panvel': 'panvel.com', 'drogaria venancio': 'drogariavenancio.com.br', 'ultrafarma': 'ultrafarma.com.br',
    'o boticario': 'boticario.com.br', 'natura': 'natura.com.br', 'sephora': 'sephora.com.br', 'beleza na web': 'belezanaweb.com.br', 'epoca cosmeticos': 'epocacosmeticos.com.br',
    'netshoes': 'netshoes.com.br', 'centauro': 'centauro.com.br', 'decathlon': 'decathlon.com.br', 'nike': 'nike.com.br', 'adidas': 'adidas.com.br', 'dafiti': 'dafiti.com.br',
    'zattini': 'zattini.com.br', 'insider': 'insiderstore.com.br', 'leroy merlin': 'leroymerlin.com.br', 'madeiramadeira': 'madeiramadeira.com.br', 'mobly': 'mobly.com.br',
    'havan': 'havan.com.br', 'kalunga': 'kalunga.com.br', 'pichau': 'pichau.com.br', 'terabyte': 'terabyteshop.com.br', 'petz': 'petz.com.br', 'petlove': 'petlove.com.br',
    'cobasi': 'cobasi.com.br', 'ri happy': 'rihappy.com.br', 'pbkids': 'pbkids.com.br', 'polishop': 'polishop.com.br', 'webcontinental': 'webcontinental.com.br',
    'samsung': 'samsung.com', 'apple': 'apple.com', 'girafa': 'girafa.com.br', 'lojas colombo': 'colombo.com.br', 'gazin': 'gazin.com.br', 'electrolux': 'electrolux.com.br',
    'zoom': 'zoom.com.br', 'google shopping': 'google.com', 'atacadao': 'atacadao.com.br', 'pao de acucar': 'paodeacucar.com', 'sams club': 'samsclub.com.br',
  };
  const dominioDe = (it) => {
    const k = norm(it.loja).replace(/\.com(\.br)?$/, '').trim();
    if (DOMINIOS[k]) return DOMINIOS[k];
    try { const h = new URL(it.url).hostname.replace(/^www\./, ''); if (!/google\.|zoom\.com|buscape/.test(h)) return h; } catch {}
    return null;
  };
  // cor estável a partir do nome (para o avatar de quem não tem logotipo)
  const corDe = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 55% 45%)`; };
  function logoLoja(it, tam = 32) {
    const d = dominioDe(it);
    const ini = String(it.loja || '?').replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '?';
    const avatar = `<span class="logo-loja avatar" style="width:${tam}px;height:${tam}px;background:${corDe(it.loja)}">${esc(ini)}</span>`;
    if (!d) return avatar;
    return `<span class="logo-loja" style="width:${tam}px;height:${tam}px"><img src="https://www.google.com/s2/favicons?domain=${esc(d)}&sz=64" alt="${esc(it.loja)}" loading="lazy"
      onerror="this.parentElement.outerHTML='<span class=&quot;logo-loja avatar&quot; style=&quot;width:${tam}px;height:${tam}px;background:${corDe(it.loja)}&quot;>${esc(ini)}</span>'"></span>`;
  }
  function estrelas(nota, n, escala = 5) {
    if (nota == null) return '<span class="estrelas vazia">sem avaliações</span>';
    const pct = Math.max(0, Math.min(100, (nota / escala) * 100));
    return `<span class="estrelas" title="${String(nota).replace('.', ',')} de ${escala}${n ? ` · ${n.toLocaleString('pt-BR')} avaliações` : ''}">
      <span class="e-fundo">★★★★★<span class="e-cheio" style="width:${pct}%">★★★★★</span></span>
      <b>${(+nota).toFixed(1).replace('.', ',')}</b>${n ? `<span class="sub">(${n.toLocaleString('pt-BR')})</span>` : ''}</span>`;
  }
  const linkReputacao = (loja) => `https://www.reclameaqui.com.br/busca/?q=${encodeURIComponent(loja)}`;
  // explica em uma linha por que a loja é (ou não) confiável
  function perfilLoja(it) {
    return {
      oficial: 'Loja oficial da marca: nota fiscal, garantia e assistência no Brasil',
      grande: 'Loja conhecida, com nota fiscal e garantia no Brasil',
      parceiro: `Vendedor parceiro${it.vendedor ? ' (' + it.vendedor + ')' : ''} dentro de ${it.loja}: confira a reputação do vendedor`,
      desconhecida: 'Loja pouco conhecida: confira a reputação antes de comprar',
    }[it.conf?.nivel] || '';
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

  function iniciar(container, entrada, visao = 'rapida', opcoes = {}) {
    estado?.fontes?.forEach((f) => f.close());
    clearInterval(estado?.relogio);
    const modo = entrada.includes('+') ? 'combo' : entrada.includes(',') ? 'similares' : 'unico';
    // 🧠 busca única: entende orçamento, requisitos e prioridade escritos em linguagem natural
    const pedido = modo === 'unico' ? entenderPedido(entrada) : null;
    const partes = (pedido ? [pedido.termo] : entrada.split(modo === 'combo' ? '+' : ',')).map((s) => s.trim()).filter(Boolean).slice(0, 6);
    estado = { container, entrada, modo, visao, partes: partes.map(novaParte), fontes: [], ordem: 'relevancia', soCorresponde: true, soConfiaveis: true, lojasStatus: null, salvo: false, cats: opcoes.cats || [], todas: !!opcoes.todas, t0: Date.now(), pedido: pedido?.entendido.length ? pedido : null };
    container.innerHTML = '<div class="card sub">Verificando se o Mizan está ligado no seu PC…</div>';
    servidorLigado().then((st) => {
      if (!st) return desligado(container, entrada);
      estado.lojasStatus = st;
      estado.partes.forEach((p, i) => conectar(p, i));
      const meu = estado;
      meu.relogio = setInterval(() => {
        if (estado !== meu || meu.partes.every((p) => p.fim)) return clearInterval(meu.relogio);
        const c = meu.container.querySelector('.crono');
        if (c) c.outerHTML = cronometro();
      }, 500);
      desenhar();
    });
  }

  function conectar(parte) {
    const extra = estado.todas ? '&todas=1' : estado.cats?.length ? '&cats=' + estado.cats.join(',') : '';
    const es = new EventSource(API + '/api/buscar?q=' + encodeURIComponent(parte.termo) + extra);
    estado.fontes.push(es);
    es.addEventListener('inicio', (e) => {
      const d = JSON.parse(e.data);
      parte.categorias = d.categorias || [];
      parte.totalLojas = d.totalLojas;
      d.lojas.forEach((l) => { parte.lojas[l] = parte.lojas[l] || { carregando: true }; });
      desenhar();
    });
    es.addEventListener('loja', (e) => {
      const r = JSON.parse(e.data);
      parte.lojas[r.loja] = r;
      if (r.itens?.length && parte.primeiroMs == null) parte.primeiroMs = Date.now() - estado.t0;
      for (const it of r.itens || []) {
        parte.itens.push(prepararItem(it, r, parte.termo));
      }
      // ⚡ ao vivo: avisa quando uma loja que acabou de responder baixa o melhor preço
      {
        // compara com o MENOR preço já anunciado (o melhor pode oscilar enquanto as lojas chegam)
        const m = melhorDaParte(parte).melhor;
        const ant = parte.menorAnunciado;
        if (m && ant != null && m.preco < ant - 0.5 && estado.modo === 'unico') aviso(`💡 Achei mais barato: <b>${brl(m.preco)}</b> ${prep(m.loja)} ${esc(m.loja)} <span class="sub">(antes ${brl(ant)})</span>`);
        if (m) parte.menorAnunciado = Math.min(ant ?? Infinity, m.preco);
      }
      desenhar();
    });
    const terminar = () => {
      parte.fim = true; es.close(); desenhar(); salvarNoHistorico();
      // nada encontrado? provavelmente erro de digitação → busca a correção e oferece com um clique
      if (!melhorDaParte(parte).melhor) {
        Promise.all([
          fetch(API + '/api/corrigir?q=' + encodeURIComponent(parte.termo)).then((r) => r.json()).catch(() => []),
          fetch(API + '/api/sugerir?q=' + encodeURIComponent(parte.termo)).then((r) => r.json()).catch(() => []),
        ]).then(([corr, sug]) => {
          const t = norm(parte.termo);
          parte.correcoes = [...new Set([...corr, ...sug].map((x) => x.texto))].filter((x) => norm(x) !== t).slice(0, 4);
          desenhar();
        }).catch(() => {});
      }
    };
    es.addEventListener('fim', (e) => { try { parte.tempo = JSON.parse(e.data); } catch {} terminar(); });
    es.onerror = terminar;
  }

  // melhor oferta confiável que bate com a busca — base do veredito, do histórico e dos gráficos
  // item cru de uma loja → item avaliado (loja canônica, relevância, selo de confiança). Usado também pelo vigia de preços.
  function prepararItem(it, r, termo) {
    const item = { ...it, loja: canonLoja(it.lojaReal || r.loja), fonte: it.lojaReal ? r.loja : null, lojaId: r.id, rel: relevancia(it.nome, termo), verificadoEm: r.verificadoEm,
      curada: r.curada && !it.lojaReal, oficialLoja: r.oficial };
    if (it.usado) item.rel = Math.min(item.rel, 0.5); // usado/recondicionado não compete com novo
    // categoria diferente da busca (alimento numa busca de eletro, roupa numa de pelúcia) não compete
    const catsBusca = estado?.partes?.find((p) => p.termo === termo)?.categorias?.map((c) => c.id) || [];
    if (catsBusca.length && it.cats?.length) {
      const IRMAS = { beleza: ['saude'], saude: ['beleza'], eletro: ['casa', 'eletronicos'], casa: ['eletro', 'moveis'], esporte: ['moda'], moda: ['esporte'], eletronicos: ['eletro', 'escritorio'], moveis: ['casa'], ferramentas: ['casa'], escritorio: ['eletronicos'] };
      const ok = new Set(catsBusca.flatMap((c) => [c, ...(IRMAS[c] || [])]));
      // vale a categoria PRINCIPAL do item ("bolo para air fryer" é mercado antes de ser eletro)
      if (!ok.has(it.cats[0])) item.rel = Math.min(item.rel, 0.4);
    }
    // loja ESPECIALIZADA fora da categoria da busca (mercado/brinquedos numa busca de air fryer) não compete;
    // lojas gerais e comparadores valem para tudo
    if (catsBusca.length && r.lojaCats?.length && !r.lojaCats.includes('geral') && !r.comparador) {
      const IRMAS2 = { beleza: ['saude'], saude: ['beleza'], eletro: ['casa', 'eletronicos'], casa: ['eletro', 'moveis'], esporte: ['moda'], moda: ['esporte'], eletronicos: ['eletro', 'escritorio'], moveis: ['casa'], ferramentas: ['casa'], escritorio: ['eletronicos'] };
      const ok2 = new Set(catsBusca.flatMap((c) => [c, ...(IRMAS2[c] || [])]));
      if (!r.lojaCats.some((c) => ok2.has(c))) item.rel = Math.min(item.rel, 0.4);
    }
    item.conf = confianca(item);
    return item;
  }

  // pontuação de avaliação: nota × confiança no número de avaliações (4,9 com 3 votos < 4,7 com 800)
  const forcaNota = (i) => (i.nota ? (i.nota / 5) * Math.min(1, Math.log10(1 + (i.avaliacoes || 0)) / 3) : 0);

  function melhorDaParte(parte, pedido = estado?.pedido) {
    const ok = parte.itens.filter((i) => i.rel >= 0.75 && i.preco != null && i.conf.ok);
    const suspeito = detectorSuspeito(ok);
    const validos = ok.filter((i) => !suspeito(i)); // fora os suspeitos
    const med = mediana(validos.map((i) => i.preco));
    // o que você pediu (orçamento, requisitos): usa só quem atende; se ninguém atende, avisa e mostra o mais próximo
    const temPedido = !!(pedido && (pedido.precoMax || pedido.precoMin || pedido.requisitos?.length));
    const atendem = temPedido ? validos.filter((i) => atende(i, pedido)) : validos;
    const base = atendem.length ? atendem : validos;
    const porPreco = [...base].sort((a, b) => a.preco - b.preco);
    const maisBarato = porPreco[0] || null;
    const comNota = base.filter((i) => i.nota && (i.avaliacoes || 0) >= 5);
    const maisAvaliado = [...comNota].sort((a, b) => forcaNota(b) - forcaNota(a))[0] || null;
    const custo = (i) => forcaNota(i) * 0.6 + (maisBarato ? (maisBarato.preco / i.preco) : 0) * 0.4;
    const ordem = pedido?.ordem;
    const melhor = ordem === 'nota' ? (maisAvaliado || maisBarato) : ordem === 'custo' ? ([...base].sort((a, b) => custo(b) - custo(a))[0] || null) : maisBarato;
    return { melhor, med, ofertas: validos, lojas: [...new Set(validos.map((i) => i.loja))], suspeitos: ok.length - validos.length,
      desconhecidas: parte.itens.filter((i) => i.rel >= 0.75 && i.preco != null && !i.conf.ok).length,
      maisBarato, maisAvaliado, atendem: atendem.length, foraDoPedido: temPedido && !atendem.length && validos.length > 0, temPedido };
  }

  async function salvarNoHistorico() {
    if (!estado || estado.salvo || estado.partes.some((p) => !p.fim)) return;
    estado.salvo = true;
    const resumos = estado.partes.map((p) => {
      const { melhor, med, lojas } = melhorDaParte(p);
      const img = (i) => (i.imagem && !i.imagem.startsWith('data:') ? i.imagem : null);
      // maiores descontos reais (de/por) em lojas confiáveis, para a lateral "🔥 Descontos"
      const descontos = p.itens.filter((i) => i.rel >= 0.75 && i.conf.ok && i.precoDe > i.preco && i.preco)
        .map((i) => ({ nome: i.nome, preco: i.preco, precoDe: i.precoDe, pct: Math.round((1 - i.preco / i.precoDe) * 100), loja: i.loja, url: i.url, imagem: img(i) }))
        .filter((d) => d.pct >= 5 && d.pct <= 80).sort((a, b) => b.pct - a.pct).slice(0, 3);
      return melhor ? { menor: melhor.preco, loja: melhor.loja, url: melhor.url, imagem: img(melhor), nome: melhor.nome, lojas: lojas.length, mediana: med, descontos } : null;
    });
    const resumo = estado.modo === 'combo'
      ? (resumos.every(Boolean) ? { menor: resumos.reduce((s, r) => s + r.menor, 0), loja: 'combinação', imagem: resumos[0].imagem, nome: `${resumos.length} itens`, lojas: null } : null)
      : resumos[0] && { ...resumos[0], ...(estado.modo === 'similares' ? { nome: `${resumos.filter(Boolean).length} produtos comparados` } : {}) };
    const tempo = { totalMs: Math.max(...estado.partes.map((p) => p.tempo?.ms || 0)), primeiroMs: Math.min(...estado.partes.map((p) => p.tempo?.primeiroMs ?? 1e9)) };
    window.MizanHistorico?.registrar({ termo: estado.entrada, modo: estado.modo, resumo, tempo });
    window.MizanPainel?.atualizar();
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
  const favicon = (url) => { try { return `<img class="fav" src="https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=32" alt="" loading="lazy">`; } catch { return ''; } };
  const seg = (ms) => (ms == null ? '' : (ms / 1000).toFixed(1).replace('.', ',') + ' s');

  // cronômetro da busca: ao vivo enquanto carrega, resumo quando termina
  function cronometro() {
    const ps = estado.partes;
    const fim = ps.every((p) => p.fim);
    const lojas = ps.reduce((s, p) => s + Object.keys(p.lojas).length, 0);
    const prontas = ps.reduce((s, p) => s + Object.values(p.lojas).filter((r) => !r.carregando).length, 0);
    const ofertas = ps.reduce((s, p) => s + p.itens.length, 0);
    const primeiro = Math.min(...ps.map((p) => p.primeiroMs ?? 1e9));
    const total = fim ? Math.max(...ps.map((p) => p.tempo?.ms || 0)) : Date.now() - estado.t0;
    return `<div class="crono ${fim ? 'pronto' : ''}">⏱ ${primeiro < 1e9 ? `1º resultado em <b>${seg(primeiro)}</b> · ` : ''}${fim ? 'completa em' : 'buscando há'} <b>${seg(total)}</b> · ${prontas}/${lojas} lojas · <b>${ofertas}</b> ofertas
      ${fim && ps.some((p) => p.tempo?.cortou) ? '<span class="sub">· lojas lentas ficaram para a próxima (já em cache)</span>' : ''}</div>`;
  }

  function esqueleto(n = 3) {
    return `<div class="grupos">${Array.from({ length: n }, () => `<div class="card esq"><div class="esq-img"></div><div class="esq-linhas"><i></i><i></i><i class="curta"></i></div></div>`).join('')}</div>`;
  }

  function statusLojas(parte) {
    return `<div class="chips">${Object.entries(parte.lojas).map(([nome, r]) => {
      if (r.carregando) return `<span class="chip carregando">${esc(nome)}</span>`;
      if (r.lenta) return `<span class="chip aviso" title="${esc(r.erro)}">🐢 ${esc(nome)}</span>`;
      if (r.ok) return `<span class="chip ${r.itens.length ? 'ok' : ''}" title="${seg(r.ms)}${r.doCache ? ' · do cache' : ''}${r.modo === 'html' ? ' · leitura rápida' : ''}">${favicon(r.urlBusca)}${esc(nome)} ${r.itens.length ? `<b>${r.itens.length}</b>` : '<span class="sub">0</span>'} <span class="sub">${r.doCache ? '⚡' : seg(r.ms)}</span></span>`;
      const conta = estado.lojasStatus?.contas?.[r.id];
      if (r.verificar) return `${conta === false ? `<button class="chip aviso" data-entrar="${esc(r.id)}" title="Entre uma vez na sua conta dentro do Chrome do Mizan — o login fica guardado e o bloqueio some">👤 ${esc(nome)}: entrar com minha conta</button>` : ''}<button class="chip aviso" data-verificar="${esc(r.id)}" data-q="${esc(parte.termo)}" title="${esc(r.erro)}">🤖 ${esc(nome)}: confirmar que não é robô</button>`;
      return `<span class="chip aviso" title="${esc(r.erro)}">⚠ ${esc(nome)}: ${esc(r.erro)}</span>`;
    }).join('')}${(estado.lojasStatus?.soAtalho || []).map((n) => `<span class="chip aviso" title="bloqueia busca automática — use o atalho abaixo">${esc(n)}: só atalho</span>`).join('')}</div>`;
  }

  function gruposDaParte(parte) {
    let itens = estado.soConfiaveis ? parte.itens.filter((i) => i.conf.ok) : parte.itens;
    // respeita o pedido (orçamento/requisitos) quando há ofertas que atendem
    if (estado.pedido) { const at = itens.filter((i) => atende(i, estado.pedido)); if (at.length) itens = at; }
    let gs = agrupar(itens, parte.termo);
    const corresp = gs.filter((g) => g.rel >= 0.75);
    const corresp_ = itens.filter((i) => i.rel >= 0.75);
    const med = mediana(corresp_.map((i) => i.preco));
    const suspeito = detectorSuspeito(corresp_);
    // suspeita é por OFERTA: o grupo só é suspeito se todas as ofertas dele forem
    gs.forEach((g) => {
      g.itens.forEach((i) => { i.suspeito = i.rel >= 0.75 && suspeito(i); });
      const limpos = g.itens.filter((i) => !i.suspeito && i.preco != null);
      g.suspeito = g.rel >= 0.75 && !limpos.length && g.itens.some((i) => i.suspeito);
      if (limpos.length) { g.melhor = limpos[0]; g.min = limpos[0].preco; }
    });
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
    const img = g.imagem ? `<img class="g-foto" src="${esc(g.imagem)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=&quot;g-foto semimg&quot;>📦</div>'">` : '<div class="g-foto semimg">📦</div>';
    const voltagens = new Set(g.itens.map((i) => voltagem(i.nome)).filter((v) => v && v !== 'bivolt'));
    const VISIVEIS = 4;
    const aberto = estado.expandidos?.has(g.chave);
    return `<article class="card grupo ${aberto ? 'aberto' : ''}" data-chave="${esc(g.chave)}">
      <header class="grupo-topo">${img}
        <div class="grupo-info">
          <h3 class="grupo-nome">${esc(g.nome)}</h3>
          <div class="grupo-meta">${estrelas(g.nota, g.avaliacoes)}${g.lojas.length > 1 ? `<span class="pilula">${g.lojas.length} lojas</span>` : ''}${g.rel < 0.75 ? '<span class="pilula fraca">similar</span>' : ''}</div>
          <div class="grupo-preco"><span class="rotulo-preco">a partir de</span> ${brl(g.min)}</div>
          ${economia ? `<div class="economia">💡 Até <b>${brl(economia)}</b> mais barato que na loja mais cara (${brl(g.max)})</div>` : ''}
        </div>
      </header>
      ${g.suspeito ? '<div class="alerta">⚠ Muito abaixo da média das lojas — confira vendedor, modelo e se não é usado/falsificado.</div>' : ''}
      ${voltagens.size > 1 ? '<div class="alerta">⚡ Há versões 127V e 220V aqui: confira a voltagem da sua casa antes de comprar.</div>' : ''}
      <div class="ofertas-lista">${g.itens.map((i, k) => `
        <div class="oferta ${i === g.melhor && i.preco != null ? 'melhor' : ''} ${k >= VISIVEIS ? 'extra' : ''}">
          ${logoLoja(i, 36)}
          <div class="of-loja">
            <div class="of-nome-loja">${esc(i.loja)} <span class="tag conf-${i.conf.nivel}" title="${esc(perfilLoja(i))}">${i.conf.rotulo}</span>${i === g.melhor ? ' <span class="tag melhor-tag">menor preço</span>' : ''}</div>
            <div class="of-detalhe">${[i.vendedor && i.vendedor !== i.loja ? `vendido por ${esc(i.vendedor)}` : '', i.fonte ? `via ${esc(i.fonte)}${i.lojasComparadas ? ` (${i.lojasComparadas} lojas)` : ''}` : '', i.nota ? estrelas(i.nota, i.avaliacoes) : ''].filter(Boolean).join(' · ')}
              · <a href="${esc(linkReputacao(i.loja))}" target="_blank" rel="noopener" title="ver a nota da loja no Reclame Aqui">reputação ↗</a></div>
            <div class="of-produto" title="${esc(i.nome)}">${esc(i.nome)}</div>
            <div class="of-tags">${voltagem(i.nome) ? `<span class="tag volt">${voltagem(i.nome)}</span>` : ''}${tamanho(i.nome) ? `<span class="tag volt">${tamanho(i.nome)}</span>` : ''}${i.suspeito ? '<span class="tag conf-desconhecida" title="muito abaixo do preço típico: risco de golpe, usado ou falsificado">⚠ preço suspeito</span>' : ''}${i.patrocinado ? '<span class="tag">patrocinado</span>' : ''}${i.frete ? `<span class="tag ok">${esc(i.frete)}</span>` : ''}</div>
          </div>
          <div class="of-preco">
            <b>${brl(i.preco)}</b>
            ${i.precoDe ? `<span class="de">de <s>${brl(i.precoDe)}</s> <span class="selo-desc">−${Math.round((1 - i.preco / i.precoDe) * 100)}%</span></span>` : ''}
            ${i.parcelado ? `<span class="parcelas">${esc(i.parcelado)}</span>` : ''}
          </div>
          <div class="of-acao"><a class="botao pequeno" target="_blank" rel="noopener" href="${esc(i.url)}">Ver ↗</a>${estado.modo === 'combo' ? `<button class="secundario pequeno" data-escolher="${parteIdx}" data-url="${esc(i.url)}">Usar</button>` : ''}</div>
        </div>`).join('')}
      </div>
      ${g.itens.length > VISIVEIS ? `<button class="ver-mais secundario pequeno" data-ver-mais>${aberto ? 'Mostrar menos' : `Ver mais ${g.itens.length - VISIVEIS} ofertas`}</button>` : ''}
    </article>`;
  }

  function blocoParte(parte, idx, compacto) {
    const { gs, temCorresp } = gruposDaParte(parte);
    const carregando = !parte.fim;
    const n = compacto ? 4 : 30;
    return `${statusLojas(parte)}
      ${!gs.length ? (carregando ? esqueleto(compacto ? 1 : 3) : `<p class="sub">Nada encontrado.${parte.correcoes?.length ? ` Você quis dizer: ${parte.correcoes.map((c) => `<a class="chip" href="#/buscar/${encodeURIComponent(c)}">${esc(c)}</a>`).join(' ')}` : ' Tente um termo mais simples (marca + modelo).'}</p>`) : ''}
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

  // ---------- ⚡ visão RÁPIDA: tem? preço bom? pode comprar? ----------
  const dataBR = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '');

  // 🧠 resposta em linguagem natural, montada só com os dados reais desta busca
  const nomeCurto = (n) => String(n).replace(/\s*[,|(–-]\s.*$/, '').split(/\s+/).slice(0, 7).join(' ');
  function respostaMizan(parte) {
    const r = melhorDaParte(parte);
    const { melhor, med, maisBarato, maisAvaliado, ofertas, lojas } = r;
    const pedido = estado.pedido;
    // a resposta é escrita direto no idioma escolhido (PT/EN/ES)
    const lg = window.MizanIdioma?.lang || 'pt';
    const L = (pt, en, es) => ({ pt, en, es })[lg] ?? pt;
    const nota = (x) => (+x).toFixed(1).replace('.', lg === 'en' ? '.' : ',');
    const n = (x) => x.toLocaleString(lg === 'en' ? 'en-US' : 'pt-BR');
    const entendi = pedido ? `<div class="entendi sem-traducao">🧠 ${L('Entendi', 'Understood', 'Entendí')}: ${pedido.entendido.map((e) => `<span class="pilula">${esc(e)}</span>`).join(' ')}</div>` : '';
    if (!melhor) return entendi;
    const frases = [];
    const eco = med && med > melhor.preco ? Math.round((1 - melhor.preco / med) * 100) : 0;
    const motivoLoja = melhor.conf.nivel === 'oficial' ? L('loja oficial da marca', 'the brand’s official store', 'la tienda oficial de la marca') : L('loja conhecida, com nota fiscal e garantia', 'a known store, with invoice and warranty', 'una tienda conocida, con factura y garantía');
    const notaTxt = melhor.nota && melhor.avaliacoes ? L(`, com ★ ${nota(melhor.nota)} de ${n(melhor.avaliacoes)} compradores`, `, rated ★ ${nota(melhor.nota)} by ${n(melhor.avaliacoes)} buyers`, `, con ★ ${nota(melhor.nota)} de ${n(melhor.avaliacoes)} compradores`) : '';
    const porque = pedido?.ordem === 'nota' ? L('é o mais bem avaliado', 'it’s the best rated', 'es el mejor valorado') : pedido?.ordem === 'custo' ? L('tem o melhor equilíbrio entre preço e avaliação', 'it has the best balance of price and rating', 'tiene el mejor equilibrio entre precio y valoración') : L('é o menor preço em loja confiável', 'it’s the lowest price in a trusted store', 'es el precio más bajo en tienda confiable');
    const abaixo = eco >= 5 ? L(` (${eco}% abaixo do preço típico de ${brl(med)})`, ` (${eco}% below the typical ${brl(med)})`, ` (${eco}% por debajo del típico de ${brl(med)})`) : '';
    frases.push(L(`Minha recomendação: <b>${esc(nomeCurto(melhor.nome))}</b> ${prep(melhor.loja)} <b>${esc(melhor.loja)}</b> por <b>${brl(melhor.preco)}</b>. Ele ${porque}${abaixo}, em ${motivoLoja}${notaTxt}.`,
      `My pick: <b>${esc(nomeCurto(melhor.nome))}</b> at <b>${esc(melhor.loja)}</b> for <b>${brl(melhor.preco)}</b>. ${porque[0].toUpperCase() + porque.slice(1)}${abaixo}, at ${motivoLoja}${notaTxt}.`,
      `Mi recomendación: <b>${esc(nomeCurto(melhor.nome))}</b> en <b>${esc(melhor.loja)}</b> por <b>${brl(melhor.preco)}</b>. ${porque[0].toUpperCase() + porque.slice(1)}${abaixo}, en ${motivoLoja}${notaTxt}.`));
    const pedidoTxt = pedido ? pedido.entendido.filter((e) => !/^o (mais|melhor)/.test(e)).join(', ') : '';
    if (r.temPedido && !r.foraDoPedido) frases.push(L(`Atende ao que você pediu (${pedidoTxt || 'sua prioridade'}): ${r.atendem} oferta${r.atendem > 1 ? 's atendem' : ' atende'}.`,
      `It matches what you asked for (${pedidoTxt || 'your priority'}): ${r.atendem} matching offer${r.atendem > 1 ? 's' : ''}.`, `Cumple lo que pediste (${pedidoTxt || 'tu prioridad'}): ${r.atendem} oferta${r.atendem > 1 ? 's cumplen' : ' cumple'}.`));
    if (r.foraDoPedido) frases.push(L(`⚠ Nenhum anúncio confiável confirma tudo o que você pediu (${pedidoTxt}). Mostro o mais próximo: confira na página da loja ou ajuste o orçamento/requisitos.`,
      `⚠ No trusted listing confirms everything you asked for (${pedidoTxt}). Showing the closest one: check the store page or adjust the budget/requirements.`, `⚠ Ningún anuncio confiable confirma todo lo que pediste (${pedidoTxt}). Muestro el más cercano: revisa la página de la tienda o ajusta el presupuesto/requisitos.`));
    if (maisAvaliado && maisAvaliado !== melhor && maisAvaliado.preco - melhor.preco < melhor.preco * 0.5) {
      const amais = maisAvaliado.preco > melhor.preco ? L(`, ${brl(maisAvaliado.preco - melhor.preco)} a mais`, `, ${brl(maisAvaliado.preco - melhor.preco)} more`, `, ${brl(maisAvaliado.preco - melhor.preco)} más`) : '';
      frases.push(L(`Se preferir o mais bem avaliado: <b>${esc(nomeCurto(maisAvaliado.nome))}</b> ${prep(maisAvaliado.loja)} ${esc(maisAvaliado.loja)} por ${brl(maisAvaliado.preco)} (★ ${nota(maisAvaliado.nota)}, ${n(maisAvaliado.avaliacoes)} avaliações${amais}).`,
        `If you prefer the best rated: <b>${esc(nomeCurto(maisAvaliado.nome))}</b> at ${esc(maisAvaliado.loja)} for ${brl(maisAvaliado.preco)} (★ ${nota(maisAvaliado.nota)}, ${n(maisAvaliado.avaliacoes)} reviews${amais}).`,
        `Si prefieres el mejor valorado: <b>${esc(nomeCurto(maisAvaliado.nome))}</b> en ${esc(maisAvaliado.loja)} por ${brl(maisAvaliado.preco)} (★ ${nota(maisAvaliado.nota)}, ${n(maisAvaliado.avaliacoes)} reseñas${amais}).`));
    }
    if (maisBarato && maisBarato !== melhor) frases.push(L(`O mais barato é <b>${esc(nomeCurto(maisBarato.nome))}</b> ${prep(maisBarato.loja)} ${esc(maisBarato.loja)} por ${brl(maisBarato.preco)}.`,
      `The cheapest is <b>${esc(nomeCurto(maisBarato.nome))}</b> at ${esc(maisBarato.loja)} for ${brl(maisBarato.preco)}.`, `El más barato es <b>${esc(nomeCurto(maisBarato.nome))}</b> en ${esc(maisBarato.loja)} por ${brl(maisBarato.preco)}.`));
    const volts = new Set(ofertas.map((o) => voltagem(o.nome)).filter((v) => v && v !== 'bivolt'));
    if (volts.size > 1) frases.push(L('⚡ Atenção à voltagem: há versões 127V e 220V entre as ofertas.', '⚡ Mind the voltage: there are 127V and 220V versions among the offers.', '⚡ Atención al voltaje: hay versiones de 127V y 220V.'));
    if (lojas.length >= 3 && !r.temPedido) frases.push(L(`Comparei ${ofertas.length} ofertas em ${lojas.length} lojas confiáveis.`, `I compared ${ofertas.length} offers across ${lojas.length} trusted stores.`, `Comparé ${ofertas.length} ofertas en ${lojas.length} tiendas confiables.`));
    return `${entendi}<div class="resposta-mizan sem-traducao"><div class="rm-titulo">🧠 ${L('Resposta do Mizan', 'Mizan’s answer', 'Respuesta de Mizan')}</div><p>${frases.join(' ')}</p></div>`;
  }

  function vereditoRapido(parte) {
    const { melhor, med, ofertas, lojas, desconhecidas, suspeitos } = melhorDaParte(parte);
    const carregando = !parte.fim;
    const ant = window.MizanHistorico?.anterior(parte.termo);
    const resp = (classe, icone, titulo, texto) => `<div class="resposta ${classe}"><div class="r-pergunta">${titulo}</div><div class="r-icone">${icone}</div><div class="r-texto">${texto}</div></div>`;

    let tem, preco, pode;
    if (melhor) tem = resp('sim', '✅', 'Tem?', `Sim, em <b>${lojas.length}</b> loja${lojas.length > 1 ? 's' : ''} confiáve${lojas.length > 1 ? 'is' : 'l'}`);
    else if (carregando) tem = resp('espera', '⏳', 'Tem?', 'Procurando nas lojas…');
    else if (desconhecidas) tem = resp('cuidado', '⚠️', 'Tem?', `Só em loja desconhecida (${desconhecidas})`);
    else tem = resp('nao', '❌', 'Tem?', 'Não encontrei esse modelo');

    if (!melhor) preco = resp('espera', '—', 'Preço bom?', carregando ? 'Aguardando preços…' : 'Sem preço para avaliar');
    else {
      const eco = med ? (med - melhor.preco) / med : 0;
      let hist = '';
      if (ant?.menor && Math.abs(ant.menor - melhor.preco) >= 1) {
        hist = melhor.preco < ant.menor ? `<br><span class="bom">▼ caiu ${brl(ant.menor - melhor.preco)} desde ${dataBR(ant.quando)}</span>` : `<br><span class="ruim">▲ subiu ${brl(melhor.preco - ant.menor)} desde ${dataBR(ant.quando)}</span>`;
      }
      const tamanhos = {};
      for (const o of ofertas) { const t = tamanho(o.nome); if (t) tamanhos[t] = (tamanhos[t] || 0) + 1; }
      const misturado = Object.values(tamanhos).filter((n) => n >= 2).length > 1 && !tokens(parte.termo).some((t) => /^\d+(p\d+)?(ml|g|kg|l)$/.test(t));
      if (misturado) preco = resp('normal', '📏', 'Preço bom?', `Depende do tamanho: há várias embalagens. Escolha uma abaixo para comparar igual com igual.${hist}`);
      else if (ofertas.length < 2) preco = resp('espera', '➖', 'Preço bom?', `Só 1 oferta, sem base para comparar${hist}`);
      else if (eco >= 0.1) preco = resp('sim', '✅', 'Preço bom?', `Sim: <b>${Math.round(eco * 100)}% abaixo</b> do típico (${brl(med)})${hist}`);
      else preco = resp('normal', '➖', 'Preço bom?', `Normal: o típico é ${brl(med)}${hist}`);
    }

    if (melhor) pode = resp('sim', '✅', 'Pode comprar?', `Pode: ${melhor.conf.nivel === 'oficial' ? 'loja oficial' : 'loja grande'}, com nota fiscal e garantia${melhor.patrocinado ? ' (anúncio patrocinado, mas loja confiável)' : ''}`);
    else if (carregando) pode = resp('espera', '⏳', 'Pode comprar?', 'Avaliando…');
    else pode = resp('nao', '🚫', 'Pode comprar?', desconhecidas ? 'Não recomendo: só há vendedores desconhecidos. Veja a busca completa.' : 'Nada seguro encontrado');

    const alternativas = melhor ? lojas.filter((l) => l !== melhor.loja).map((l) => ofertas.filter((o) => o.loja === l).sort((a, b) => a.preco - b.preco)[0]).sort((a, b) => a.preco - b.preco).slice(0, 3) : [];
    const correcoes = !melhor && parte.correcoes?.length
      ? `<div class="card correcao">✏️ Não achei <b>“${esc(parte.termo)}”</b> em loja confiável. Você quis dizer:
          <div class="chips" style="margin-top:8px">${parte.correcoes.map((c) => `<a class="chip" href="#/buscar/${encodeURIComponent(c)}">${esc(c)}</a>`).join('')}</div></div>` : '';
    return `<div class="veredito-rapido">
      ${respostaMizan(parte)}
      <div class="respostas">${tem}${preco}${pode}</div>${correcoes}
      ${melhor ? `<div class="card escolha">
        <div class="escolha-foto">${melhor.imagem ? `<img class="escolha-img" src="${esc(melhor.imagem)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : '<div class="escolha-img semimg">📦</div>'}</div>
        <div class="escolha-info">
          <div class="sobretitulo">🏆 Melhor opção agora</div>
          <h3 class="escolha-nome">${esc(melhor.nome)}</h3>
          <div class="escolha-tags">${voltagem(melhor.nome) ? `<span class="tag volt">⚡ ${voltagem(melhor.nome)}</span>` : ''}${tamanho(melhor.nome) ? `<span class="tag volt">📏 ${tamanho(melhor.nome)}</span>` : ''}${melhor.frete ? `<span class="tag ok">${esc(melhor.frete)}</span>` : ''}</div>
          <div class="escolha-preco-linha">
            <span class="escolha-preco">${brl(melhor.preco)}</span>
            ${melhor.precoDe ? `<span class="de">de <s>${brl(melhor.precoDe)}</s> <span class="selo-desc">−${Math.round((1 - melhor.preco / melhor.precoDe) * 100)}%</span></span>` : ''}
          </div>
          ${melhor.parcelado ? `<div class="parcelas">${esc(melhor.parcelado)}</div>` : ''}
          <div class="loja-bloco">
            ${logoLoja(melhor, 44)}
            <div class="loja-bloco-txt">
              <div><b>${esc(melhor.loja)}</b> <span class="tag conf-${melhor.conf.nivel}">${melhor.conf.rotulo}</span></div>
              <div class="pequeno sub">${esc(perfilLoja(melhor))}</div>
              <div class="pequeno">${melhor.nota ? `Avaliação do produto nesta loja: ${estrelas(melhor.nota, melhor.avaliacoes)}` : '<span class="sub">Esta loja não mostra avaliações do produto</span>'}
                · <a href="${esc(linkReputacao(melhor.loja))}" target="_blank" rel="noopener">Reputação da loja no Reclame Aqui ↗</a></div>
            </div>
          </div>
          <div class="escolha-acoes">
            <a class="botao grande" target="_blank" rel="noopener" href="${esc(melhor.url)}">Comprar ${prep(melhor.loja)} ${esc(melhor.loja)} ↗</a>
            <a class="botao secundario grande" href="#/similares/${encodeURIComponent(parte.termo)}" title="alternativas de outras marcas no mesmo nicho e faixa de preço">🔀 Comparar com outras marcas</a>
          </div>
          ${alternativas.length ? `<div class="alternativas"><div class="sub pequeno">Outras opções confiáveis</div>
            <div class="alt-lista">${alternativas.map((a) => `<a class="alt" target="_blank" rel="noopener" href="${esc(a.url)}">${logoLoja(a, 22)}<span>${esc(a.loja)}</span><b>${brl(a.preco)}</b></a>`).join('')}</div></div>` : ''}
        </div></div>` : carregando ? esqueleto(1) : ''}
      ${suspeitos ? `<div class="alerta">⚠ Descartei ${suspeitos} oferta(s) com preço bom demais para ser verdade (risco de golpe, usado ou falsificado).</div>` : ''}
      ${(() => {
        // tamanhos misturados: o "preço típico" compara coisas diferentes → oferece refinar
        if (!parte.fim || tokens(parte.termo).some((t) => /^\d+(p\d+)?(ml|g|kg|l)$/.test(t))) return '';
        const cont = {};
        for (const o of ofertas) { const t = tamanho(o.nome); if (t) cont[t] = (cont[t] || 0) + 1; }
        const top = Object.entries(cont).sort((a, b) => b[1] - a[1]).slice(0, 5);
        return top.length > 1 ? `<div class="alerta">📏 Os preços misturam tamanhos diferentes. Para comparar igual com igual, escolha um:
          <div class="chips" style="margin-top:6px">${top.map(([t, n]) => `<a class="chip" href="#/buscar/${encodeURIComponent(parte.termo + ' ' + t.replace(/\s/g, ''))}">${esc(t)} <span class="sub">${n} ofertas</span></a>`).join('')}</div></div>` : '';
      })()}
    </div>`;
  }

  // ---------- 🔍 visão COMPLETA: gráficos ----------
  function graficoLojas(parte) {
    const base = estado.soConfiaveis ? melhorDaParte(parte).ofertas : parte.itens.filter((i) => i.rel >= 0.75 && i.preco != null);
    if (base.length < 2) return '';
    const porLoja = new Map();
    for (const o of base) if (!porLoja.has(o.loja) || o.preco < porLoja.get(o.loja).preco) porLoja.set(o.loja, o);
    const linhas = [...porLoja.values()].sort((a, b) => a.preco - b.preco);
    const max = Math.max(...linhas.map((o) => o.preco));
    const min = Math.min(...base.map((o) => o.preco));
    const med = mediana(base.map((o) => o.preco));
    const pos = (p) => (max === min ? 50 : ((p - min) / (max - min)) * 100);
    const lojasFaixa = [...porLoja.keys()];
    return `<div class="graficos">
      <div class="card grafico">
        <div class="g-titulo">Menor preço por loja</div>
        <div class="g-sub">mesmo produto · ${estado.soConfiaveis ? 'só lojas confiáveis' : 'todas as lojas'} · clique para abrir</div>
        ${linhas.map((o, i) => `<a class="g-linha" target="_blank" rel="noopener" href="${esc(o.url)}" data-tip="${esc(`${o.loja} — ${brl(o.preco)}\n${o.nome}${o.vendedor ? '\nvendido por ' + o.vendedor : ''}${o.fonte ? '\nvia ' + o.fonte : ''}`)}">
          <span class="g-rotulo">${logoLoja(o, 20)}${esc(o.loja)}</span>
          <span class="g-trilho"><i class="g-barra ${i === 0 ? 'melhor' : ''}" style="width:${Math.max(4, (o.preco / max) * 100)}%"></i></span>
          <span class="g-valor">${brl(o.preco)}${i > 0 ? `<small>+${brl(o.preco - linhas[0].preco)}</small>` : '<small>mais barato</small>'}</span>
        </a>`).join('')}
      </div>
      <div class="card grafico">
        <div class="g-titulo">Onde cada oferta cai</div>
        <div class="g-sub">cada ponto é uma oferta · linha tracejada = preço típico ${brl(med)}</div>
        <div class="faixa">
          ${lojasFaixa.map((l) => `<div class="f-linha"><span class="g-rotulo">${logoLoja(porLoja.get(l), 20)}${esc(l)}</span><span class="f-trilho">
            <span class="f-mediana" style="left:${pos(med)}%"></span>
            ${base.filter((o) => o.loja === l).map((o) => `<a class="f-ponto ${o.preco === min ? 'melhor' : ''}" target="_blank" rel="noopener" href="${esc(o.url)}" style="left:${pos(o.preco)}%" data-tip="${esc(`${o.loja} — ${brl(o.preco)}\n${o.nome}`)}"></a>`).join('')}
          </span></div>`).join('')}
          <div class="f-eixo"><span>${brl(min)}</span><span>${brl(max)}</span></div>
        </div>
      </div>
    </div>`;
  }

  function graficoSimilares() {
    const linhas = estado.partes.map((p) => ({ p, ...melhorDaParte(p) })).filter((l) => l.melhor);
    if (linhas.length < 2) return '';
    const max = Math.max(...linhas.map((l) => l.melhor.preco));
    const menor = Math.min(...linhas.map((l) => l.melhor.preco));
    return `<div class="card grafico">
      <div class="g-titulo">Menor preço de cada produto</div>
      <div class="g-sub">melhor oferta em loja confiável · clique para abrir</div>
      ${linhas.map((l) => `<a class="g-linha alto" target="_blank" rel="noopener" href="${esc(l.melhor.url)}" data-tip="${esc(`${l.melhor.nome}\n${l.melhor.loja} — ${brl(l.melhor.preco)}`)}">
        <span class="g-rotulo">${l.melhor.imagem ? `<img src="${esc(l.melhor.imagem)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}${esc(l.p.termo)}</span>
        <span class="g-trilho"><i class="g-barra ${l.melhor.preco === menor ? 'melhor' : ''}" style="width:${Math.max(4, (l.melhor.preco / max) * 100)}%"></i></span>
        <span class="g-valor">${brl(l.melhor.preco)}<small>${esc(l.melhor.loja)} · ${l.lojas.length} loja(s)</small></span>
      </a>`).join('')}
    </div>`;
  }

  function barraCategoria() {
    const p = estado.partes[0];
    if (!p.totalLojas) return '';
    const det = p.categorias || [];
    const n = Object.keys(p.lojas).length;
    const todasCats = estado.lojasStatus?.categorias || [];
    return `<div class="cat-barra">
      <span>${estado.todas ? '<b>🌐 Todas as lojas</b>' : det.length ? det.map((c) => `<b>${c.icone} ${esc(c.nome)}</b>`).join(' + ') : '<b>🛍️ Geral</b>'}
        <span class="sub">· consultando ${n} de ${p.totalLojas} lojas${estado.cats.length ? ' (categoria escolhida por você)' : ''}</span></span>
      <details class="cat-mudar"><summary>mudar categoria</summary><div class="chips">
        ${todasCats.map((c) => `<button class="chip ${det.some((d) => d.id === c.id) ? 'on' : ''}" data-categoria="${c.id}" title="${esc(c.lojas.join(', '))}">${c.icone} ${esc(c.nome)} <span class="sub">${c.lojas.length}</span></button>`).join('')}
        <button class="chip" data-todas="1">🌐 Todas as ${p.totalLojas} lojas (mais lento)</button>
      </div></details>
    </div>`;
  }

  function seletorVisao() {
    return `<div class="seg" role="tablist">
      <button class="${estado.visao === 'rapida' ? 'on' : ''}" data-visao="rapida">⚡ Rápida</button>
      <button class="${estado.visao === 'completa' ? 'on' : ''}" data-visao="completa">🔍 Completa</button>
    </div>`;
  }

  function tabelaSimilares() {
    // mesma fonte de verdade do veredito e dos gráficos (melhorDaParte)
    const linhas = estado.partes.map((p) => {
      const m = melhorDaParte(p);
      const comNota = m.ofertas.filter((o) => o.nota && o.avaliacoes).sort((a, b) => b.avaliacoes - a.avaliacoes)[0];
      return { p, ...m, nota: comNota };
    });
    const menor = Math.min(...linhas.filter((l) => l.melhor).map((l) => l.melhor.preco));
    return `<div class="tabela-wrap"><table>
      <thead><tr><th>Produto</th><th class="num">Menor preço</th><th>Loja</th><th>Nota</th><th class="num">Lojas</th><th></th></tr></thead>
      <tbody>${linhas.map(({ p, melhor: o, lojas, nota }) => `<tr>
        <th>${esc(p.termo)}${o ? `<div class="pequeno sub" style="font-weight:400">${esc(o.nome.slice(0, 60))}</div>` : ''}</th>
        <td class="num ${o && o.preco === menor ? 'menor' : ''}">${o ? brl(o.preco) : p.fim ? '<span class="nv">não achado em loja confiável</span>' : '⏳'}</td>
        <td>${o ? esc(o.loja) : ''}</td>
        <td>${nota ? `★ ${nota.nota.toFixed(1).replace('.', ',')} <span class="sub pequeno">(${nota.avaliacoes.toLocaleString('pt-BR')})</span>` : '—'}</td>
        <td class="num">${lojas.length || ''}</td>
        <td>${o ? `<a class="botao pequeno" target="_blank" rel="noopener" href="${esc(o.url)}">Ver ↗</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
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
      const itens = estado.partes.map((p) => p.itens.filter((i) => i.loja === l && i.preco != null && i.rel >= 0.75 && (!estado.soConfiaveis || i.conf.ok)).sort((a, b) => a.preco - b.preco)[0]);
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
      <label class="pequeno" title="esconde lojas desconhecidas e vendedores parceiros de marketplace"><input type="checkbox" id="soConf" ${estado.soConfiaveis ? 'checked' : ''}> só lojas confiáveis</label>
      ${(() => {
        const esc_ = partes.reduce((s, p) => s + p.itens.filter((i) => !i.conf.ok && i.rel >= 0.75).length, 0);
        return estado.soConfiaveis && esc_ ? `<span class="pequeno sub">${esc_} oferta(s) de lojas desconhecidas ou vendedores parceiros escondidas</span>` : '';
      })()}
    </div>`;
    const rapida = estado.visao === 'rapida';
    const progresso = (() => {
      const todas = partes.flatMap((p) => Object.values(p.lojas));
      const prontas = todas.filter((r) => !r.carregando).length;
      return todas.length && prontas < todas.length ? `<div class="progresso"><i style="width:${(prontas / todas.length) * 100}%"></i></div>` : '';
    })();
    let html = `<div class="topo-resultado">${seletorVisao()}${barraCategoria()}</div>` + cronometro() + progresso;
    if (modo === 'unico') {
      html += rapida
        ? vereditoRapido(partes[0]) + `<details class="fontes"><summary class="pequeno sub">Lojas consultadas</summary>${statusLojas(partes[0])}</details>`
        : respostaMizan(partes[0]) + resumoUnico(partes[0]) + graficoLojas(partes[0]) + controles + blocoParte(partes[0], 0, false);
    } else if (modo === 'similares') {
      html += rapida
        ? `${tabelaSimilares()}`
        : `${graficoSimilares()}<h3>Comparativo</h3>${tabelaSimilares()}${controles}` +
          partes.map((p, i) => `<h3 style="margin-top:24px">${esc(p.termo)}</h3>${graficoLojas(p)}${blocoParte(p, i, true)}`).join('');
    } else {
      html += painelCombo() + (rapida ? '' : controles + partes.map((p, i) => `<h3 style="margin-top:24px">${i + 1}. ${esc(p.termo)}</h3>${blocoParte(p, i, true)}`).join(''));
    }
    if (rapida && modo !== 'unico') html += `<p class="pequeno sub">Quer ver gráficos, todas as ofertas e trocar itens? Use 🔍 Completa.</p>`;
    container.innerHTML = html;
    container.querySelectorAll('[data-ver-mais]').forEach((b) => b.addEventListener('click', () => {
      const ch = b.closest('[data-chave]').dataset.chave;
      estado.expandidos ||= new Set();
      if (estado.expandidos.has(ch)) estado.expandidos.delete(ch); else estado.expandidos.add(ch);
      desenhar();
    }));
    container.querySelectorAll('[data-categoria]').forEach((b) => b.addEventListener('click', () => iniciar(container, estado.entrada, estado.visao, { cats: [b.dataset.categoria] })));
    container.querySelector('[data-todas]')?.addEventListener('click', () => iniciar(container, estado.entrada, estado.visao, { todas: true }));
    container.querySelectorAll('[data-visao]').forEach((b) => b.addEventListener('click', () => {
      estado.visao = b.dataset.visao;
      try { localStorage.setItem('mizan:visao', estado.visao); } catch {}
      desenhar();
    }));
    window.scrollTo(0, y);
    container.querySelector('#ordem')?.addEventListener('change', (e) => { estado.ordem = e.target.value; desenhar(); });
    container.querySelector('#soCorr')?.addEventListener('change', (e) => { estado.soCorresponde = e.target.checked; desenhar(); });
    container.querySelector('#soConf')?.addEventListener('change', (e) => { estado.soConfiaveis = e.target.checked; desenhar(); });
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

  window.MizanAoVivo = { iniciar, relevancia, assinatura, API, servidorLigado, prepararItem, melhorDaParte, tamanho, atributos, detectorSuspeito, mediana, logoLoja, estrelas, linkReputacao };
})();
