// Gera docs/icone-512.png, docs/icone-192.png e assets/mizan.ico a partir de docs/icone.svg (usa o Chrome instalado).
// Uso: node scripts/gerar-icone.mjs
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(RAIZ, 'docs', 'icone.svg'), 'utf8');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const png = {};
for (const t of [16, 32, 48, 64, 128, 192, 256, 512]) {
  await page.setViewportSize({ width: t, height: t });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${t}" height="${t}" `)}</body></html>`);
  png[t] = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: t, height: t } });
}
await browser.close();

writeFileSync(join(RAIZ, 'docs', 'icone-512.png'), png[512]);
writeFileSync(join(RAIZ, 'docs', 'icone-192.png'), png[192]);

// ICO com imagens PNG embutidas (formato aceito pelo Windows Vista+)
const tamanhos = [16, 32, 48, 64, 128, 256];
const cab = Buffer.alloc(6 + 16 * tamanhos.length);
cab.writeUInt16LE(0, 0); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(tamanhos.length, 4);
let off = cab.length;
tamanhos.forEach((t, i) => {
  const e = 6 + 16 * i;
  cab.writeUInt8(t === 256 ? 0 : t, e); cab.writeUInt8(t === 256 ? 0 : t, e + 1);
  cab.writeUInt8(0, e + 2); cab.writeUInt8(0, e + 3);
  cab.writeUInt16LE(1, e + 4); cab.writeUInt16LE(32, e + 6);
  cab.writeUInt32LE(png[t].length, e + 8); cab.writeUInt32LE(off, e + 12);
  off += png[t].length;
});
mkdirSync(join(RAIZ, 'assets'), { recursive: true });
writeFileSync(join(RAIZ, 'assets', 'mizan.ico'), Buffer.concat([cab, ...tamanhos.map((t) => png[t])]));
console.log('ok: assets/mizan.ico, docs/icone-192.png, docs/icone-512.png');
