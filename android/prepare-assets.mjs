import { javaProductRules } from './generate-product-rules.mjs';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { LOJAS_AO_VIVO, LOJAS_SO_ATALHO } from '../scripts/lojas-ao-vivo.mjs';
const root = dirname(fileURLToPath(import.meta.url));
const dest = resolve(root, 'app/build/generated/mizanAssets');
await mkdir(dest, { recursive: true });
await cp(resolve(root, '../docs'), dest, { recursive: true });
const registry = LOJAS_AO_VIVO.map((s) => ({
  accessMode: (s.nativeApi || s.api) ? 'catalogue' : 'page_reader',
  id: s.id, nome: s.nome, cat: s.cat, curada: !!s.curada, oficial: !!s.oficial, comparador: !!s.comparador,
  host: new URL(s.url('mizan')).hostname.replace(/^www\./, ''),
  url: s.url('mizannativequerytoken'), api: s.nativeApi || s.api || null, apiUrl: s.nativeApi ? s.url('mizannativequerytoken') : s.apiUrl?.('mizannativequerytoken') || null,
  slugQuery: ['kabum', 'centauro'].includes(s.id),
  extractor: `(${(s.extrair || LOJAS_AO_VIVO.find((l) => l.id === 'pichau').extrair).toString()})()`,
}));
await mkdir(resolve(dest, 'native'), { recursive: true });
const categories = await import('../scripts/categorias.mjs');
await writeFile(resolve(dest, 'native/stores.json'), JSON.stringify({ stores: registry, shortcuts: LOJAS_SO_ATALHO, categories: Object.entries(categories.CATEGORIAS).map(([id,c])=>({id,nome:c.nome,icone:c.icone,terms:c.termos})) }, null, 2));
const similarSource = (await readFile(resolve(root, '../scripts/similares.mjs'), 'utf8')).replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
await writeFile(resolve(dest, 'native/similar-helpers.js'), `(()=>{const CATEGORIAS=${JSON.stringify(categories.CATEGORIAS)};\n${similarSource}\nwindow.MizanSimilarHelpers={nicho,marcaDe};})();`);
const html = await readFile(resolve(dest, 'index.html'), 'utf8');
await writeFile(resolve(dest, 'index.html'), html.replace('<script src="lojas.js">', '<link rel="stylesheet" href="mobile/legacy.css"><script src="mobile/native-runtime.js"></script><script src="lojas.js">'));
console.log(`Android assets: ${registry.length} store adapters; desktop interface preserved.`);

const javaDest=resolve(root,'app/build/generated/mizanJava/com/mizan/app');
await mkdir(javaDest,{recursive:true});
await writeFile(resolve(javaDest,'ProductRules.java'),javaProductRules());
