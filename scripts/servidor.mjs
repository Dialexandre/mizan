// Servidor do Mizan no seu PC:  npm start  →  http://localhost:5180
// - serve a interface (docs/)
// - /api/buscar?q=...  busca AO VIVO nas lojas (Chrome real), enviando cada loja assim que responde (SSE)
// - aceita chamadas do site público (dialexandre.github.io) quando aberto neste mesmo PC
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { LOJAS_AO_VIVO, LOJAS_SO_ATALHO, buscarNaLoja } from './lojas-ao-vivo.mjs';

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

// traz a janela do Chrome do Mizan para a tela (login / "não sou robô") e devolve como escondê-la de novo
async function mostrarJanela(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  const { windowId } = await cdp.send('Browser.getWindowForTarget');
  await cdp.send('Browser.setWindowBounds', { windowId, bounds: { left: 80, top: 60, width: 1100, height: 820, windowState: 'normal' } });
  return { esconder: () => cdp.send('Browser.setWindowBounds', { windowId, bounds: { left: -3000, top: 0 } }) };
}

async function logado(ctx, loja) {
  if (!loja.login) return null;
  const cs = await ctx.cookies(`https://www.${loja.login.dominio}/`);
  return cs.some((c) => loja.login.cookies.includes(c.name) && c.value);
}

const cache = new Map(); // `${loja}|${termo}` → { quando, resultado }

async function buscar(loja, termo) {
  const chave = `${loja.id}|${termo.toLowerCase()}`;
  const c = cache.get(chave);
  if (c && Date.now() - c.quando < CACHE_MS) return { ...c.resultado, doCache: true };
  const ctx = await chrome();
  const r = await buscarNaLoja(ctx, loja, termo);
  r.verificadoEm = new Date().toISOString();
  if (r.ok) cache.set(chave, { quando: Date.now(), resultado: r });
  return r;
}

// ---------- HTTP ----------
function cors(req) {
  const o = req.headers.origin;
  return o && ORIGENS.has(o)
    ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Allow-Headers': '*', Vary: 'Origin' }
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
    res.end(JSON.stringify({ ok: true, lojas: LOJAS_AO_VIVO.map((l) => l.nome), soAtalho: LOJAS_SO_ATALHO, contas }));
    return;
  }

  // Entrar na SUA conta da loja dentro do Chrome do Mizan (uma vez; o login fica guardado no perfil).
  if (u.pathname === '/api/entrar') {
    const loja = LOJAS_AO_VIVO.find((l) => l.id === u.searchParams.get('loja') && l.login);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) });
    if (!loja) { res.end(JSON.stringify({ ok: false, erro: 'loja sem login' })); return; }
    let page, janela;
    try {
      const ctx = await chrome();
      if (await logado(ctx, loja)) { res.end(JSON.stringify({ ok: true, jaEstava: true })); return; }
      page = await ctx.newPage();
      janela = await mostrarJanela(ctx, page);
      await page.goto(loja.login.url, { waitUntil: 'domcontentloaded' });
      await page.bringToFront();
      const limite = Date.now() + 5 * 60 * 1000;
      while (Date.now() < limite && !(await logado(ctx, loja)) && !page.isClosed()) await page.waitForTimeout(1500);
      const ok = await logado(ctx, loja);
      for (const k of cache.keys()) if (k.startsWith(loja.id + '|')) cache.delete(k);
      res.end(JSON.stringify({ ok, erro: ok ? null : 'login não concluído (5 min)' }));
    } catch (e) {
      res.end(JSON.stringify({ ok: false, erro: e.message.split('\n')[0] }));
    } finally {
      await janela?.esconder().catch(() => {});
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
    let page, janela;
    try {
      const ctx = await chrome();
      page = await ctx.newPage();
      janela = await mostrarJanela(ctx, page);
      await page.goto(loja.url(termo), { waitUntil: 'domcontentloaded' });
      await page.bringToFront();
      const limite = Date.now() + 3 * 60 * 1000;
      while (Date.now() < limite && /account-verification|captcha|validateCaptcha/i.test(page.url())) await page.waitForTimeout(1000);
      const ok = !/account-verification|captcha|validateCaptcha/i.test(page.url());
      await page.waitForTimeout(1500);
      for (const k of cache.keys()) if (k.startsWith(loja.id + '|')) cache.delete(k);
      res.end(JSON.stringify({ ok, erro: ok ? null : 'tempo esgotado (3 min)' }));
    } catch (e) {
      res.end(JSON.stringify({ ok: false, erro: e.message.split('\n')[0] }));
    } finally {
      await janela?.esconder().catch(() => {});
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
    enviar('inicio', { termo, lojas: LOJAS_AO_VIVO.map((l) => l.nome), soAtalho: LOJAS_SO_ATALHO });
    const t0 = Date.now();
    await Promise.all(
      LOJAS_AO_VIVO.map(async (l) => {
        let r;
        try { r = await buscar(l, termo); } catch (e) { r = { loja: l.nome, id: l.id, ok: false, erro: e.message.split('\n')[0], itens: [] }; }
        if (aberto) enviar('loja', r);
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
  console.log(`⚖️  Mizan ligado em http://localhost:${PORTA}  (busca ao vivo: ${LOJAS_AO_VIVO.map((l) => l.nome).join(', ')})`);
  chrome().then(() => console.log('Chrome pronto.')).catch((e) => console.error('Falha ao abrir o Chrome:', e.message));
});

for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { try { await (await ctxPromessa)?.close(); } catch {} process.exit(0); });
