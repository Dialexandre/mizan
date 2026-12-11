import { mkdir, writeFile } from 'node:fs/promises';
import { LOJAS_AO_VIVO, buscarNaLoja, buscarHtml } from '../scripts/lojas-ao-vivo.mjs';
const terms = { beleza: 'protetor solar', saude: 'protetor solar', casa: 'cafeteira', eletro: 'cafeteira', eletronicos: 'motorola', esporte: 'tenis', moda: 'camiseta', pet: 'racao', infantil: 'lego', mercado: 'cafe', ferramentas: 'furadeira', moveis: 'cadeira', escritorio: 'mouse', geral: 'fone jbl' };
const rows = []; let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < LOJAS_AO_VIVO.length) {
    const store = LOJAS_AO_VIVO[next++], query = terms[store.cat?.[0]] || 'fone jbl', started = Date.now();
    let result;
    try { result = store.api ? await buscarNaLoja(null, store, query) : await buscarHtml(store, query); }
    catch (e) { result = { ok: false, erro: e.message }; }
    const row = { id: store.id, store: store.nome, query, connector: store.api || 'html-or-browser', status: !result ? 'needs_connector' : result.ok && result.itens?.length ? 'returned_offers' : result.ok ? 'empty' : 'failed', items: result?.itens?.length || 0, ms: Date.now() - started, error: result?.erro || null, checkedAt: new Date().toISOString() };
    rows.push(row); console.log(`${row.store}: ${row.status} (${row.items})`);
  }
}));
rows.sort((a, b) => a.store.localeCompare(b.store));
await mkdir('output', { recursive: true });
await writeFile('output/store-audit.json', JSON.stringify({ environment: 'Developer machine, not a cloud datacenter. One category-specific query per store; a success does not establish uptime, variant correctness or permission for commercial reuse.', checkedAt: new Date().toISOString(), rows }, null, 2));
console.log(JSON.stringify(rows.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), {})));
