// Servidor do Mizan no seu PC:  npm start  →  http://localhost:5180
// - serve a interface (docs/)
// - /api/buscar?q=...  busca AO VIVO nas lojas (Chrome real), enviando cada loja assim que responde (SSE)
// - aceita chamadas do site público (dialexandre.github.io) quando aberto neste mesmo PC
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { LOJAS_AO_VIVO, LOJAS_SO_ATALHO, buscarNaLoja, buscarHtml } from './lojas-ao-vivo.mjs';
import { CATEGORIAS, lojasPara, detectarCategorias } from './categorias.mjs';
import { vigia, rodada, marcarLidos, melhorOferta, IA } from './vigia.mjs';
import { nicho, marcaDe } from './similares.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(RAIZ, 'docs');
const PERFIL = join(RAIZ, '.cache', 'chrome-perfil');
const PORTA = Number(process.env.PORT) || 5180;
const ORIGENS = new Set(['https://dialexandre.github.io', `http://localhost:${PORTA}`, `http://127.0.0.1:${PORTA}`]);
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const CACHE_MS = 10 * 60 * 1000;

// rastreadores, anúncios, mapas de calor, chats e banners de cookie: nada disso é preciso para ler preço
const RASTREADORES = /^https?:\/\/([^/]*\.)?(googletagmanager|google-analytics|analytics\.google|doubleclick|googlesyndication|googleadservices|facebook\.net|connect\.facebook|hotjar|clarity\.ms|criteo|tiktok|taboola|outbrain|nr-data|newrelic|datadoghq|browser-intake|segment\.(io|com)|braze|useinsider|dynatrace|smartlook|rdstation|zendesk|zdassets|onesignal|bat\.bing|pinterest|snapchat|adsrvr|amazon-adsystem|adnxs|scorecardresearch|cookielaw|onetrust|trustarc|hubspot|intercom|crazyegg|mouseflow|quantummetric|kwai|branch\.io|appsflyer|blip\.ai|zenvia|movidesk|tawk|jivosite|cloudflareinsights|sentry|bugsnag|optimizely|vwo|abtasty|emarsys|trustvox|ebit)\./i;
// (não bloqueia Linx/Chaordic/SmartHint/Dynamic Yield: algumas lojas montam a própria busca com eles)

// ---------- Chrome (um só, aquecido, numa janela fora da tela) ----------
let ctxPromessa = null;
function chrome() {
  if (!ctxPromessa) {
    ctxPromessa = chromium
      .launchPersistentContext(PERFIL, {
        channel: 'chrome',
        headless: false, // invisível (headless) é bloqueado pelo Mercado Livre; a janela fica fora da tela
        locale: 'pt-BR',
        timezoneId: 'America/Sao_Paulo',
        viewport: { width: 1366, height: 900 },
        args: ['--disable-blink-features=AutomationControlled', '--window-position=-3000,0', '--window-size=1366,900'],
        ignoreDefaultArgs: ['--enable-automation'],
      })
      .then(async (ctx) => {
        // não baixa imagens, fontes, vídeos nem rastreadores/anúncios/chat: a página monta muito mais rápido
        // (as URLs das fotos continuam vindo no HTML)
        await ctx.route('**/*', (r) => {
          const req = r.request();
          if (['image', 'font', 'media'].includes(req.resourceType()) || RASTREADORES.test(req.url())) return r.abort();
          return r.continue();
        });
        ctx.on('close', () => { ctxPromessa = null; });
        // a aba inicial fica aberta como âncora: sem nenhuma aba a janela fecha e não dá para abrir outras
        if (!ctx.pages().length) await ctx.newPage();
        return ctx;
      })
      .catch((e) => { ctxPromessa = null; throw e; });
  }
  return ctxPromessa;
}

// Abre uma JANELA SEPARADA, visível na tela (login / "não sou robô").
// Separada da janela escondida do Mizan: se você fechar no X, o Mizan continua funcionando.
async function janelaVisivel(ctx) {
  const ancora = ctx.pages()[0] || (await ctx.newPage());
  const cdp = await ctx.newCDPSession(ancora);
  const nova = ctx.waitForEvent('page');
  await cdp.send('Target.createTarget', { url: 'about:blank', newWindow: true, left: 80, top: 60, width: 1100, height: 820 });
  const page = await nova;
  await page.bringToFront().catch(() => {});
  await cdp.detach().catch(() => {});
  return page;
}

// espera sem quebrar se a janela for fechada
async function esperar(page, ms) {
  if (page.isClosed()) return false;
  try { await page.waitForTimeout(ms); return true; } catch { return false; }
}

async function logado(ctx, loja) {
  if (!loja.login) return null;
  const cs = await ctx.cookies(`https://www.${loja.login.dominio}/`);
  return cs.some((c) => loja.login.cookies.includes(c.name) && c.value);
}

const cache = new Map(); // `${loja}|${termo}` → { quando, resultado }

// ---------- histórico ----------
const ARQ_HIST = join(RAIZ, 'dados', 'historico.json');
async function lerHistorico() {
  try { return JSON.parse(await readFile(ARQ_HIST, 'utf8')); } catch { return []; }
}
let gravando = Promise.resolve();
function salvarHistorico(lista) {
  gravando = gravando.then(async () => {
    await mkdir(dirname(ARQ_HIST), { recursive: true });
    await writeFile(ARQ_HIST + '.tmp', JSON.stringify(lista, null, 1), 'utf8');
    await rename(ARQ_HIST + '.tmp', ARQ_HIST);
  }).catch((e) => console.error('histórico:', e.message));
  return gravando;
}

// Ritmo "de gente" para lojas sensíveis (Mercado Livre): uma consulta por vez, com intervalo, e cache mais longo.
const RITMO = { ml: { intervaloMs: 4000, cacheMs: 30 * 60 * 1000 }, google: { intervaloMs: 2500, cacheMs: 30 * 60 * 1000 } };

// no máximo 6 abas carregando ao mesmo tempo (uma combinação de 3 itens pediria 27)
const MAX_ABAS = 9;
let abasAtivas = 0;
const esperandoAba = [];
async function comAba(fn) {
  if (abasAtivas >= MAX_ABAS) await new Promise((ok) => esperandoAba.push(ok));
  abasAtivas++;
  try { return await fn(); } finally { abasAtivas--; esperandoAba.shift()?.(); }
}
const filas = new Map(); // loja → promessa da última consulta
const ultima = new Map(); // loja → horário da última consulta

function naFila(lojaId, fn) {
  const r = RITMO[lojaId];
  if (!r) return fn();
  const anterior = filas.get(lojaId) || Promise.resolve();
  const atual = anterior.catch(() => {}).then(async () => {
    const espera = (ultima.get(lojaId) || 0) + r.intervaloMs - Date.now();
    if (espera > 0) await new Promise((ok) => setTimeout(ok, espera));
    try { return await fn(); } finally { ultima.set(lojaId, Date.now()); }
  });
  filas.set(lojaId, atual);
  return atual;
}

async function buscar(loja, termo) {
  const chave = `${loja.id}|${termo.toLowerCase()}`;
  const c = cache.get(chave);
  if (c && Date.now() - c.quando < (RITMO[loja.id]?.cacheMs || CACHE_MS)) return { ...c.resultado, doCache: true };
  // 1) busca pública (VTEX/Shopify) e 2) HTML direto não usam aba do Chrome: rápidos e sem fila
  //    3) só o que não der certo assim vai para o Chrome real
  let r = loja.api ? await buscarNaLoja(null, loja, termo) : await buscarHtml(loja, termo);
  if (!r) {
    const ctx = await chrome();
    r = await naFila(loja.id, () => comAba(() => buscarNaLoja(ctx, loja, termo)));
  }
  r.verificadoEm = new Date().toISOString();
  if (r.ok) cache.set(chave, { quando: Date.now(), resultado: r });
  registrarMetrica(loja, r);
  return r;
}

// ---------- vigia de preços (favoritos + recentes, só fontes rápidas) ----------
const lojasRapidasPara = (termo) => [...new Set([...lojasPara(termo).lojas, ...LOJAS_AO_VIVO.filter((l) => l.api)])]
  .filter((l) => l.api || ['kabum', 'zoom', 'nike'].includes(l.id));
const buscarRapido = (l, t) => (l.api ? buscarNaLoja(null, l, t) : buscarHtml(l, t));
let vigiando = false;
async function rodadaVigia() {
  if (vigiando) return 0;
  vigiando = true;
  try { return await rodada(await lerHistorico(), lojasRapidasPara, buscarRapido); } finally { vigiando = false; }
}
setTimeout(() => { rodadaVigia().catch(() => {}); setInterval(() => rodadaVigia().catch(() => {}), 3 * 3600 * 1000); }, 2 * 60 * 1000);

// ---------- comparar com outras marcas ----------
async function buscarTudo(termo, prazo = 9000) {
  const lojas = [...new Set([...lojasPara(termo).lojas, ...LOJAS_AO_VIVO.filter((l) => l.api)])].filter((l) => l.api || !pausada(l.id));
  const res = await Promise.all(lojas.map((l) => Promise.race([buscar(l, termo).catch(() => null), new Promise((ok) => setTimeout(() => ok(null), prazo))])));
  return res.filter((r) => r?.ok);
}

async function similares(q) {
  const hist = await lerHistorico();
  const h = hist.find((x) => x.termo.toLowerCase() === q.toLowerCase());
  let ref = h?.resumo?.menor ? h.resumo : null;
  // referência antiga que não bate mais com a busca (ex.: era um acessório) → busca de novo
  if (ref && IA.relevancia(ref.nome || '', q) < 0.75) ref = null;
  if (!ref) { // ainda não buscado: busca agora para ter a referência
    const m = melhorOferta(await buscarTudo(q), q).melhor;
    ref = m && { menor: m.preco, nome: m.nome, loja: m.loja, url: m.url, imagem: m.imagem };
  }
  if (!ref) return { erro: 'Não achei esse produto em loja confiável para usar de referência.' };
  const marcaOrig = marcaDe(q) || marcaDe(ref.nome); // a marca que VOCÊ digitou vale mais que a do anúncio
  const nq = nicho(q, ref.nome);
  const catsNicho = new Set([...detectarCategorias(nq), ...detectarCategorias(q)]);
  const IRMAS = { beleza: ['saude'], saude: ['beleza'], eletro: ['casa', 'eletronicos'], casa: ['eletro', 'moveis'], esporte: ['moda'], moda: ['esporte'], eletronicos: ['eletro', 'escritorio'], infantil: [], pet: [] };
  const catsPermitidas = new Set([...catsNicho, ...[...catsNicho].flatMap((c) => IRMAS[c] || [])]);
  if (!nq) return { erro: 'Não consegui identificar o tipo de produto. Tente buscar pelo nome do tipo (ex.: "fone bluetooth").', original: ref };
  const res = await buscarTudo(nq);
  const ok = res.flatMap((r) => r.itens.map((it) => IA.prepararItem(it, r, nq))).filter((i) => i.rel >= 0.75 && i.conf.ok && i.preco);
  const suspeito = IA.detectorSuspeito(ok);
  const lo = ref.menor * 0.55, hi = ref.menor * 1.7; // mesma faixa de preço
  const porMarca = new Map();
  for (const i of ok) {
    if (suspeito(i) || i.preco < lo || i.preco > hi) continue;
    // mesma categoria: "pijama peluciado" (moda) não é alternativa a uma pelúcia (infantil)
    // ("casaco de pelúcia" é infantil+moda: a categoria estranha "moda" já tira da lista)
    const catsItem = detectarCategorias(i.nome);
    if (catsNicho.size && catsItem.some((c) => !catsPermitidas.has(c))) continue;
    const marca = marcaDe(i.nome, i.marca);
    if (!marca || (marcaOrig && (marca === marcaOrig || marca.includes(marcaOrig) || marcaOrig.includes(marca)))) continue;
    // nota de escolha: avaliação × confiança no nº de avaliações, perto do preço de referência
    const score = (i.nota ? i.nota / 5 : 0.7) * Math.log10(10 + (i.avaliacoes || 0)) - Math.abs(Math.log(i.preco / ref.menor)) * 0.4;
    const g = porMarca.get(marca) || { marca, ofertas: 0, menor: Infinity };
    g.ofertas++; g.menor = Math.min(g.menor, i.preco);
    if (!g.melhor || score > g.score) { g.melhor = i; g.score = score; }
    porMarca.set(marca, g);
  }
  const alternativas = [...porMarca.values()].sort((a, b) => b.score - a.score).slice(0, 4).map((g) => ({
    marca: g.marca, nome: g.melhor.nome, preco: g.melhor.preco, loja: g.melhor.loja, url: g.melhor.url, imagem: g.melhor.imagem,
    nota: g.melhor.nota, avaliacoes: g.melhor.avaliacoes, selo: g.melhor.conf.rotulo, ofertasDaMarca: g.ofertas, menorDaMarca: g.menor,
    atributos: IA.atributos(g.melhor.nome),
  }));
  return {
    termo: q, nicho: nq, faixa: [lo, hi], marcasEncontradas: porMarca.size,
    original: { marca: marcaOrig, nome: ref.nome, preco: ref.menor, loja: ref.loja, url: ref.url, imagem: ref.imagem, atributos: IA.atributos(ref.nome) },
    alternativas,
  };
}

// ---------- corretor de digitação ----------
const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function levenshtein(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
// semelhança 0–1: distância de edição + bônus por começo e final iguais ("aquisolote" × "axolote" → final "olote")
function parecido(a, b) {
  a = semAcento(a); b = semAcento(b);
  let s = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  let fim = 0; while (fim < Math.min(a.length, b.length) && a[a.length - 1 - fim] === b[b.length - 1 - fim]) fim++;
  if (a[0] === b[0]) s += 0.1;
  if (fim >= 3) s += 0.15;
  return s;
}
const sugerirGoogle = (q) => fetch(`https://suggestqueries.google.com/complete/search?client=firefox&hl=pt-BR&gl=br&q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(2500) })
  .then((r) => r.json()).then((j) => j[1] || []).catch(() => []);
async function corrigir(q) {
  const ws = q.split(/\s+/).filter(Boolean);
  const cands = [];
  // palavras suspeitas: da última para a primeira, sem números/modelos
  const alvos = ws.map((w, i) => i).filter((i) => ws[i].length >= 4 && !/\d/.test(ws[i])).reverse().slice(0, 3);
  await Promise.all(alvos.flatMap((i) => [1, 2].map(async (n) => {
    const prefixo = [...ws.slice(0, i), ws[i].slice(0, n)].join(' ');
    for (const s of await sugerirGoogle(prefixo)) {
      const sw = s.toLowerCase().split(/\s+/);
      if (sw.slice(0, i).join(' ') !== ws.slice(0, i).join(' ') || !sw[i]) continue;
      const nota = parecido(ws[i], sw[i]);
      if (nota >= 0.55 && sw[i] !== ws[i]) cands.push({ texto: [...ws.slice(0, i), sw[i], ...ws.slice(i + 1)].join(' '), nota });
    }
  })));
  const vistos = new Set();
  return cands.sort((a, b) => b.nota - a.nota).filter((c) => c.nota >= 0.7 && !vistos.has(c.texto) && vistos.add(c.texto)).slice(0, 3);
}

// "Talvez você goste": buscas relacionadas às suas (sugestões do Google para o tipo de produto)
let sugCache = { quando: 0, chave: '', lista: [] };
async function sugestoesRelacionadas(hist) {
  // palavras que não dizem o tipo de produto ficam de fora ("kit de ..." virava "kit de emergência")
  const VAZIAS = new Set(['de', 'da', 'do', 'para', 'com', 'sem', 'e', 'o', 'a', 'kit', 'mini', 'pro', 'max', 'plus']);
  const base = [...new Set(hist.filter((h) => h.modo === 'unico' && h.resumo).slice(0, 5)
    .map((h) => h.termo.toLowerCase().split(/\s+/).filter((w) => !VAZIAS.has(w) && w.length > 1).slice(0, 2).join(' ')).filter(Boolean))].slice(0, 3);
  const chave = base.join('|');
  if (!base.length) return [];
  if (sugCache.chave === chave && Date.now() - sugCache.quando < 6 * 3600 * 1000) return sugCache.lista;
  const ja = new Set(hist.map((h) => h.termo.toLowerCase()));
  const listas = await Promise.all(base.map((b) => fetch(`https://suggestqueries.google.com/complete/search?client=firefox&hl=pt-BR&gl=br&q=${encodeURIComponent(b + ' ')}`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(2500) })
    .then((r) => r.json()).then((j) => (j[1] || []).map((s) => ({ texto: s.replace(/[,+]/g, ' ').trim(), porque: b }))).catch(() => [])));
  const lista = listas.flatMap((l) => l.filter((s) => !ja.has(s.texto.toLowerCase()) && s.texto.split(' ').length >= 3).slice(0, 3)).slice(0, 8);
  sugCache = { quando: Date.now(), chave, lista };
  return lista;
}

// ---------- métricas: tempo e sucesso de cada loja (o Mizan aprende com elas) ----------
const ARQ_MET = join(RAIZ, 'dados', 'metricas.json');
let metricas = {};
readFile(ARQ_MET, 'utf8').then((t) => { metricas = JSON.parse(t); }).catch(() => {});
let gravarMet = null;
function registrarMetrica(loja, r) {
  const m = (metricas[loja.id] ||= { nome: loja.nome, tipo: loja.api || (loja.comparador ? 'comparador' : 'chrome'), ultimas: [] });
  m.nome = loja.nome;
  m.ultimas.push({ ms: r.ms ?? null, ok: !!r.ok, n: r.itens?.length || 0, quando: Date.now() });
  m.ultimas = m.ultimas.slice(-30);
  clearTimeout(gravarMet);
  gravarMet = setTimeout(async () => {
    try { await mkdir(dirname(ARQ_MET), { recursive: true }); await writeFile(ARQ_MET, JSON.stringify(metricas)); } catch {}
  }, 2000);
}
function resumoMetrica(id) {
  const u = metricas[id]?.ultimas || [];
  if (!u.length) return null;
  const tempos = u.filter((x) => x.ok && x.ms).map((x) => x.ms).sort((a, b) => a - b);
  return {
    buscas: u.length,
    sucesso: u.filter((x) => x.ok).length / u.length,
    comResultado: u.filter((x) => x.n > 0).length / u.length,
    medianaMs: tempos.length ? tempos[Math.floor(tempos.length / 2)] : null,
  };
}
// loja instável: 5+ tentativas recentes com menos de 30% de sucesso → pausa 30 min
function pausada(id) {
  const u = (metricas[id]?.ultimas || []).filter((x) => Date.now() - x.quando < 30 * 60 * 1000).slice(-6);
  return u.length >= 5 && u.filter((x) => x.ok).length / u.length < 0.3;
}

// ---------- HTTP ----------
function cors(req) {
  const o = req.headers.origin;
  return o && ORIGENS.has(o)
    ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, DELETE', Vary: 'Origin' }
    : {};
}

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') { res.writeHead(204, cors(req)).end(); return; }

  // Painel lateral "Para você": alertas de preço, descontos, recentes, monitorados, populares e sugestões
  if (u.pathname === '/api/painel') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    const hist = await lerHistorico();
    const v = vigia();
    const semana = Date.now() - 7 * 864e5;
    const descontos = hist.filter((h) => new Date(h.quando) > semana).flatMap((h) => (h.resumo?.descontos || []).map((d) => ({ ...d, termo: h.termo })))
      .sort((a, b) => b.pct - a.pct).filter((d, i, a) => a.findIndex((x) => x.url === d.url) === i).slice(0, 6);
    res.end(JSON.stringify({
      alertas: v.alertas.slice(0, 8),
      naoLidos: v.alertas.filter((a) => !a.lido).length,
      monitorados: hist.filter((h) => h.favorito).slice(0, 10).map((h) => ({ termo: h.termo, resumo: h.resumo, vigia: v.porTermo[h.termo.toLowerCase()]?.ultimo || null, conferido: v.porTermo[h.termo.toLowerCase()]?.ultimaConferencia || null })),
      recentes: hist.slice(0, 8).map((h) => ({ termo: h.termo, quando: h.quando, resumo: h.resumo, precoAnterior: h.precoAnterior, modo: h.modo })),
      populares: [...hist].filter((h) => (h.vezes || 1) > 1).sort((a, b) => b.vezes - a.vezes).slice(0, 6).map((h) => ({ termo: h.termo, vezes: h.vezes })),
      descontos,
      sugestoes: await sugestoesRelacionadas(hist),
      ultimaRodada: v.ultimaRodada,
    }));
    return;
  }

  // Vigia: POST conferir agora · DELETE marca alertas como lidos
  if (u.pathname === '/api/vigia') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    if (req.method === 'DELETE') { await marcarLidos(); res.end('{"ok":true}'); return; }
    if (req.method === 'POST') { const n = await rodadaVigia(); res.end(JSON.stringify({ ok: true, conferidos: n })); return; }
    res.end(JSON.stringify(vigia()));
    return;
  }

  // Desempenho: tempo mediano e taxa de sucesso de cada loja (últimas 30 buscas)
  if (u.pathname === '/api/metricas') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    res.end(JSON.stringify(LOJAS_AO_VIVO.map((l) => ({ id: l.id, nome: l.nome, tipo: l.api || (l.comparador ? 'comparador' : 'chrome'), cat: l.cat, pausada: pausada(l.id), ...resumoMetrica(l.id) }))));
    return;
  }

  if (u.pathname === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    const contas = {};
    try {
      const ctx = await chrome();
      for (const l of LOJAS_AO_VIVO.filter((x) => x.login)) contas[l.id] = await logado(ctx, l);
    } catch { /* Chrome ainda abrindo */ }
    res.end(JSON.stringify({
      ok: true, lojas: LOJAS_AO_VIVO.map((l) => l.nome), soAtalho: LOJAS_SO_ATALHO, contas,
      categorias: Object.entries(CATEGORIAS).map(([id, c]) => ({ id, nome: c.nome, icone: c.icone, lojas: LOJAS_AO_VIVO.filter((l) => l.cat.includes(id)).map((l) => l.nome) })),
    }));
    return;
  }

  // Sugestões enquanto digita: Google corrige erro de digitação, Amazon completa o modelo.
  if (u.pathname === '/api/sugerir') {
    const q = (u.searchParams.get('q') || '').trim().slice(0, 80);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    if (q.length < 2) { res.end('[]'); return; }
    const pega = (url, ler) => fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(2500) }).then((r) => r.json()).then(ler).catch(() => []);
    const [google, amazon] = await Promise.all([
      pega(`https://suggestqueries.google.com/complete/search?client=firefox&hl=pt-BR&gl=br&q=${encodeURIComponent(q)}`, (j) => j[1] || []),
      pega(`https://completion.amazon.com.br/api/2017/suggestions?mid=A2Q3Y263D00KWC&alias=aps&prefix=${encodeURIComponent(q)}`, (j) => (j.suggestions || []).map((s) => s.value)),
    ]);
    const vistos = new Set();
    const lista = [];
    for (const [fonte, arr] of [['amazon', amazon], ['google', google]]) {
      for (const bruto of arr) {
        const s = bruto.replace(/[,+]/g, ' ').replace(/\s+/g, ' ').trim(); // vírgula e + mudariam o modo da busca
        const k = s.toLowerCase();
        if (s && !vistos.has(k)) { vistos.add(k); lista.push({ texto: s, fonte }); }
      }
    }
    res.end(JSON.stringify(lista.slice(0, 10)));
    return;
  }

  // Comparar com outras marcas do mesmo nicho (a partir de uma busca já feita)
  if (u.pathname === '/api/similares') {
    const q = (u.searchParams.get('q') || '').trim().slice(0, 120);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    try { res.end(JSON.stringify(q ? await similares(q) : { erro: 'termo vazio' })); } catch (e) { res.end(JSON.stringify({ erro: e.message })); }
    return;
  }

  // Corretor: "squishmallow aquisolote" → "squishmallow axolote". Para cada palavra suspeita, pede sugestões
  // a partir do começo dela e escolhe a palavra mais parecida com a digitada.
  if (u.pathname === '/api/corrigir') {
    const q = (u.searchParams.get('q') || '').trim().toLowerCase().slice(0, 80);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    res.end(JSON.stringify(await corrigir(q)));
    return;
  }

  // Histórico de buscas (fica só no seu PC: dados/historico.json, fora do GitHub)
  if (u.pathname === '/api/historico') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    const hist = await lerHistorico();
    if (req.method === 'POST') {
      let corpo = '';
      for await (const ch of req) { corpo += ch; if (corpo.length > 200000) break; }
      try {
        const e = JSON.parse(corpo);
        const termo = String(e.termo || '').trim().slice(0, 160);
        if (termo) {
          const ant = hist.find((h) => h.termo.toLowerCase() === termo.toLowerCase());
          const registro = {
            termo, modo: e.modo, quando: new Date().toISOString(), vezes: (ant?.vezes || 0) + 1,
            resumo: e.resumo || null, // { menor, loja, url, imagem, nome, lojas, mediana, descontos }
            tempo: e.tempo || null, // { totalMs, primeiroMs }
            precoAnterior: ant?.resumo?.menor ?? ant?.precoAnterior ?? null,
            quandoAnterior: ant?.quando || null,
            favorito: ant?.favorito || false,
          };
          const resto = hist.filter((h) => h !== ant);
          await salvarHistorico([registro, ...resto].slice(0, 300));
        }
      } catch { /* corpo inválido: ignora */ }
      res.end('{"ok":true}');
      return;
    }
    if (req.method === 'DELETE') {
      const termo = (u.searchParams.get('termo') || '').toLowerCase();
      await salvarHistorico(termo ? hist.filter((h) => h.termo.toLowerCase() !== termo) : []);
      res.end('{"ok":true}');
      return;
    }
    if (u.searchParams.get('favorito')) {
      const termo = u.searchParams.get('favorito').toLowerCase();
      for (const h of hist) if (h.termo.toLowerCase() === termo) h.favorito = !h.favorito;
      await salvarHistorico(hist);
    }
    res.end(JSON.stringify(hist));
    return;
  }

  // Entrar na SUA conta da loja dentro do Chrome do Mizan (uma vez; o login fica guardado no perfil).
  if (u.pathname === '/api/entrar') {
    const loja = LOJAS_AO_VIVO.find((l) => l.id === u.searchParams.get('loja') && l.login);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    if (!loja) { res.end(JSON.stringify({ ok: false, erro: 'loja sem login' })); return; }
    let page;
    try {
      const ctx = await chrome();
      if (await logado(ctx, loja)) { res.end(JSON.stringify({ ok: true, jaEstava: true })); return; }
      page = await janelaVisivel(ctx);
      await page.goto(loja.login.url, { waitUntil: 'domcontentloaded' });
      const limite = Date.now() + 5 * 60 * 1000;
      while (Date.now() < limite && !(await logado(ctx, loja)) && (await esperar(page, 1500)));
      const ok = await logado(ctx, loja);
      for (const k of cache.keys()) if (k.startsWith(loja.id + '|')) cache.delete(k);
      res.end(JSON.stringify({ ok, erro: ok ? null : page.isClosed() ? 'a janela foi fechada antes de terminar o login' : 'login não concluído (5 min)' }));
    } catch (e) {
      res.end(JSON.stringify({ ok: false, erro: e.message.split('\n')[0] }));
    } finally {
      await esperar(page, 1200);
      await page?.close().catch(() => {});
    }
    return;
  }

  // A loja pediu "não sou robô": traz a janela do Chrome para a tela, espera você resolver e esconde de novo.
  if (u.pathname === '/api/verificar') {
    const loja = LOJAS_AO_VIVO.find((l) => l.id === u.searchParams.get('loja'));
    const termo = (u.searchParams.get('q') || 'fone bluetooth').slice(0, 120);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    if (!loja) { res.end(JSON.stringify({ ok: false, erro: 'loja desconhecida' })); return; }
    let page;
    try {
      const ctx = await chrome();
      page = await janelaVisivel(ctx);
      await page.goto(loja.url(termo), { waitUntil: 'domcontentloaded' });
      const limite = Date.now() + 3 * 60 * 1000;
      while (Date.now() < limite && /account-verification|captcha|validateCaptcha/i.test(page.url()) && (await esperar(page, 1000)));
      const ok = !page.isClosed() && !/account-verification|captcha|validateCaptcha/i.test(page.url());
      for (const k of cache.keys()) if (k.startsWith(loja.id + '|')) cache.delete(k);
      res.end(JSON.stringify({ ok, erro: ok ? null : 'verificação não concluída' }));
    } catch (e) {
      res.end(JSON.stringify({ ok: false, erro: e.message.split('\n')[0] }));
    } finally {
      await esperar(page, 1200);
      await page?.close().catch(() => {});
    }
    return;
  }

  if (u.pathname === '/api/buscar') {
    const termo = (u.searchParams.get('q') || '').trim().slice(0, 120);
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', ...cors(req) });
    const enviar = (ev, dados) => res.write(`event: ${ev}\ndata: ${JSON.stringify(dados)}\n\n`);
    if (!termo) { enviar('fim', { erro: 'termo vazio' }); res.end(); return; }
    let aberto = true;
    req.on('close', () => { aberto = false; });
    // a categoria escolhe as lojas: gerais sempre + especializadas (beleza, farmácia, pet, casa…)
    const forcadas = (u.searchParams.get('cats') || '').split(',').filter((c) => CATEGORIAS[c]);
    const todas = u.searchParams.get('todas') === '1';
    const escolha = todas ? { categorias: [], lojas: LOJAS_AO_VIVO } : lojasPara(termo, forcadas);
    const { categorias } = escolha;
    // VER DE TUDO: as lojas de busca pública (VTEX/Shopify) custam < 1 s e não usam aba → entram em toda busca
    let lojas = [...new Set([...escolha.lojas, ...LOJAS_AO_VIVO.filter((l) => l.api)])];
    // lojas instáveis ficam de fora por 30 min (sem atrasar as outras)
    const pausadas = lojas.filter((l) => !l.api && pausada(l.id));
    lojas = lojas.filter((l) => !pausadas.includes(l));
    // ordem: rápidas primeiro; entre as do Chrome, quem costuma responder antes pega aba antes
    const media = (l) => resumoMetrica(l.id)?.medianaMs ?? 6000;
    lojas.sort((a, b) => (!!b.api - !!a.api) || media(a) - media(b));
    const PRAZO = Number(u.searchParams.get('prazo')) || 12000;
    enviar('inicio', { termo, categorias, lojas: lojas.map((l) => l.nome), pausadas: pausadas.map((l) => l.nome), soAtalho: LOJAS_SO_ATALHO, totalLojas: LOJAS_AO_VIVO.length, prazoMs: PRAZO });
    const t0 = Date.now();
    let primeiroMs = null, ofertas = 0;
    const pendentes = new Set(lojas.map((l) => l.id));
    // prazo: quem não respondeu a tempo é avisado como "lenta"; a busca dela continua e vai para o cache
    const corte = setTimeout(() => {
      for (const l of lojas.filter((x) => pendentes.has(x.id))) {
        pendentes.delete(l.id);
        if (aberto) enviar('loja', { loja: l.nome, id: l.id, ok: false, lenta: true, erro: `passou de ${PRAZO / 1000} s, ficou para a próxima`, ms: PRAZO, itens: [] });
      }
      if (aberto) { enviar('fim', { ms: Date.now() - t0, primeiroMs, ofertas, cortou: true }); res.end(); aberto = false; }
    }, PRAZO);
    await Promise.all(
      lojas.map(async (l) => {
        let r;
        try { r = await buscar(l, termo); } catch (e) { r = { loja: l.nome, id: l.id, ok: false, erro: e.message.split('\n')[0], itens: [] }; }
        if (!pendentes.delete(l.id)) return; // chegou depois do prazo: fica só no cache
        if (r.itens?.length && primeiroMs == null) primeiroMs = Date.now() - t0;
        ofertas += r.itens?.length || 0;
        // categoria de cada item: "hambúrguer congelado air fryer" (mercado) não compete com uma air fryer (eletro)
        const itens = (r.itens || []).map((it) => ({ ...it, cats: detectarCategorias(it.nome) }));
        if (aberto) enviar('loja', { ...r, itens, curada: !!l.curada, oficial: !!l.oficial, comparador: !!l.comparador, lojaCats: l.cat || [] });
      }),
    );
    clearTimeout(corte);
    console.log(`busca "${termo}": 1º resultado ${primeiroMs} ms, completa ${Date.now() - t0} ms, ${ofertas} ofertas, ${lojas.length} lojas`);
    if (aberto) { enviar('fim', { ms: Date.now() - t0, primeiroMs, ofertas }); res.end(); }
    return;
  }

  // arquivos estáticos
  const caminho = normalize(decodeURIComponent(u.pathname)).replace(/^([/\\])+/, '');
  const arquivo = join(DOCS, caminho || 'index.html');
  if (!arquivo.startsWith(DOCS)) { res.writeHead(403).end(); return; }
  try {
    const corpo = await readFile(arquivo);
    res.writeHead(200, { 'Content-Type': (TIPOS[extname(arquivo)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(corpo);
  } catch {
    res.writeHead(404).end('não encontrado');
  }
}).listen(PORTA, '127.0.0.1', () => {
  console.log(`⚖️  Mizan ligado em http://localhost:${PORTA}  (${LOJAS_AO_VIVO.length} lojas ao vivo, escolhidas pela categoria da busca)`);
  chrome().then(() => console.log('Chrome pronto.')).catch((e) => console.error('Falha ao abrir o Chrome:', e.message));
});

// Um erro inesperado numa loja (ou no próprio Node) nunca derruba o Mizan: registra e segue.
process.on('uncaughtException', (e) => console.error(new Date().toISOString(), 'erro inesperado (seguindo):', e?.message || e));
process.on('unhandledRejection', (e) => console.error(new Date().toISOString(), 'promessa rejeitada (seguindo):', e?.message || e));

for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { try { await (await ctxPromessa)?.close(); } catch {} process.exit(0); });
