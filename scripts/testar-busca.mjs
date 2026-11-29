// Teste rápido da busca ao vivo sem a interface: node scripts/testar-busca.mjs "jbl tune 780nc"
import { chromium } from 'playwright-core';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOJAS_AO_VIVO, buscarNaLoja } from './lojas-ao-vivo.mjs';

const termo = process.argv.slice(2).join(' ') || 'jbl tune 780nc';
const ctx = await chromium.launchPersistentContext(join(dirname(fileURLToPath(import.meta.url)), '..', '.cache', 'chrome-perfil'), {
  channel: 'chrome', headless: false, locale: 'pt-BR', viewport: { width: 1366, height: 900 },
  args: ['--disable-blink-features=AutomationControlled', '--window-position=-3000,0'], ignoreDefaultArgs: ['--enable-automation'],
});
await ctx.route('**/*', (r) => (['image', 'font', 'media'].includes(r.request().resourceType()) ? r.abort() : r.continue()));
const t0 = Date.now();
const res = await Promise.all(LOJAS_AO_VIVO.map((l) => buscarNaLoja(ctx, l, termo)));
for (const r of res) {
  console.log(`\n== ${r.loja}: ${r.ok ? r.itens.length + ' itens' : 'FALHOU — ' + r.erro} (${r.ms} ms)`);
  for (const i of r.itens.slice(0, 4)) console.log(`  R$ ${i.preco} | ${i.nome?.slice(0, 60)} | nota ${i.nota} (${i.avaliacoes}) | ${i.vendedor || ''} | img:${i.imagem ? 'sim' : 'NÃO'}${i.patrocinado ? ' | patrocinado' : ''}`);
}
console.log(`\ntotal ${Date.now() - t0} ms`);
await ctx.close();
