// Servidor do Mizan no seu PC:  npm start  →  http://localhost:5180
// - serve a interface (docs/)
// - /api/buscar?q=...  busca AO VIVO nas lojas (Chrome real), enviando cada loja assim que responde (SSE)
// - aceita chamadas do site público (dialexandre.github.io) quando aberto neste mesmo PC
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { LOJAS_AO_VIVO, LOJAS_SO_ATALHO, buscarNaLoja } from './lojas-ao-vivo.mjs';
import { CATEGORIAS, lojasPara } from './categorias.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(RAIZ, 'docs');
const PERFIL = join(RAIZ, '.cache', 'chrome-perfil');
const PORTA = Number(process.env.PORT) || 5180;
const ORIGENS = new Set(['https://dialexandre.github.io', `http://localhost:${PORTA}`, `http://127.0.0.1:${PORTA}`]);
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const CACHE_MS = 10 * 60 * 1000;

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
        // não baixa imagens, fontes e vídeos: a busca fica bem mais rápida (as URLs das fotos continuam vindo)
        await ctx.route('**/*', (r) => (['image', 'font', 'media'].includes(r.request().resourceType()) ? r.abort() : r.continue()));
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
const MAX_ABAS = 7;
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
  // lojas com busca pública (VTEX/Shopify) não usam aba do Chrome: rápidas e sem fila
  const ctx = loja.api ? null : await chrome();
  const r = loja.api ? await buscarNaLoja(null, loja, termo) : await naFila(loja.id, () => comAba(() => buscarNaLoja(ctx, loja, termo)));
  r.verificadoEm = new Date().toISOString();
  if (r.ok) cache.set(chave, { quando: Date.now(), resultado: r });
  return r;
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
            resumo: e.resumo || null, // { menor, loja, url, imagem, nome, lojas, mediana }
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
    const { categorias, lojas } = todas ? { categorias: [], lojas: LOJAS_AO_VIVO } : lojasPara(termo, forcadas);
    enviar('inicio', { termo, categorias, lojas: lojas.map((l) => l.nome), soAtalho: LOJAS_SO_ATALHO, totalLojas: LOJAS_AO_VIVO.length });
    const t0 = Date.now();
    await Promise.all(
      lojas.map(async (l) => {
        let r;
        try { r = await buscar(l, termo); } catch (e) { r = { loja: l.nome, id: l.id, ok: false, erro: e.message.split('\n')[0], itens: [] }; }
        if (aberto) enviar('loja', { ...r, curada: !!l.curada, oficial: !!l.oficial, comparador: !!l.comparador });
      }),
    );
    console.log(`busca "${termo}" em ${Date.now() - t0} ms`);
    if (aberto) { enviar('fim', { ms: Date.now() - t0 }); res.end(); }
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
