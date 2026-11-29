// Valida todas as pesquisas em pesquisas/*.json e gera docs/dados.js
// Uso: node scripts/build.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'pesquisas');
const OUT = join(ROOT, 'docs', 'dados.js');

const erros = [];
const avisos = [];
const pesquisas = [];

const isUrl = (u) => typeof u === 'string' && /^https?:\/\//.test(u);
const isData = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

for (const arquivo of readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()) {
  const onde = (m) => `${arquivo}: ${m}`;
  let p;
  try {
    p = JSON.parse(readFileSync(join(DIR, arquivo), 'utf8'));
  } catch (e) {
    erros.push(onde(`JSON inválido — ${e.message}`));
    continue;
  }
  const id = basename(arquivo, '.json');
  if (p.id !== id) erros.push(onde(`"id" deve ser "${id}" (igual ao nome do arquivo)`));
  for (const campo of ['titulo', 'data', 'resumo']) if (!p[campo]) erros.push(onde(`falta "${campo}"`));
  if (p.data && !isData(p.data)) erros.push(onde('"data" deve ser AAAA-MM-DD'));
  if (!Array.isArray(p.criterios) || !p.criterios.length) erros.push(onde('falta "criterios"'));
  if (!Array.isArray(p.produtos) || p.produtos.length < 1) {
    erros.push(onde('falta "produtos"'));
    continue;
  }

  const idsProdutos = new Set(p.produtos.map((x) => x.id));
  const idsCriterios = (p.criterios || []).map((c) => c.id);
  for (const c of p.criterios || []) {
    if (!(c.peso >= 1 && c.peso <= 5)) erros.push(onde(`critério "${c.id}": peso deve ser 1–5`));
  }
  for (const [chave, r] of Object.entries(p.recomendacao || {})) {
    if (r && !idsProdutos.has(r.produto)) erros.push(onde(`recomendacao.${chave} aponta para produto inexistente "${r.produto}"`));
  }

  for (const prod of p.produtos) {
    const q = (m) => onde(`produto "${prod.id}": ${m}`);
    if (!prod.id || !prod.nome) erros.push(q('falta "id" ou "nome"'));
    if (prod.imagem != null && !isUrl(prod.imagem)) erros.push(q('"imagem" deve ser URL https ou null'));
    for (const c of idsCriterios) {
      const n = prod.notas?.[c];
      if (n == null) avisos.push(q(`sem nota para "${c}"`));
      else if (!(n >= 0 && n <= 10)) erros.push(q(`nota "${c}" fora de 0–10`));
    }
    for (const [i, o] of (prod.ofertas || []).entries()) {
      const qo = (m) => q(`oferta ${i + 1} (${o.loja}): ${m}`);
      if (!o.loja) erros.push(qo('falta "loja"'));
      if (o.preco != null && typeof o.preco !== 'number') erros.push(qo('"preco" deve ser número (ex.: 699.9) ou null'));
      if (o.preco != null && !isUrl(o.url)) erros.push(qo('preço sem URL da página do produto'));
      if (o.preco != null && !isData(o.verificadoEm)) erros.push(qo('preço sem "verificadoEm" (AAAA-MM-DD)'));
    }
    if (!(prod.ofertas || []).some((o) => o.preco != null)) avisos.push(q('nenhum preço verificado'));
  }

  // o 1º do ranking com os pesos sugeridos deveria ser o "melhor geral" — se não for, o motivo precisa explicar
  const somaPesos = (p.criterios || []).reduce((s, c) => s + c.peso, 0) || 1;
  const nota = (prod) => (p.criterios || []).reduce((s, c) => s + (prod.notas?.[c.id] ?? 0) * c.peso, 0) / somaPesos;
  const primeiro = [...p.produtos].sort((a, b) => nota(b) - nota(a))[0];
  const mg = p.recomendacao?.melhorGeral?.produto;
  if (mg && primeiro && primeiro.id !== mg) {
    avisos.push(onde(`ranking ponderado põe "${primeiro.id}" (${nota(primeiro).toFixed(1)}) em 1º, mas melhorGeral é "${mg}" — ajuste pesos/notas ou deixe o motivo explícito`));
  }

  pesquisas.push(p);
}

for (const a of avisos) console.warn('aviso:', a);
if (erros.length) {
  for (const e of erros) console.error('ERRO:', e);
  console.error(`\n${erros.length} erro(s). docs/dados.js NÃO foi atualizado.`);
  process.exit(1);
}

pesquisas.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
writeFileSync(
  OUT,
  `// Gerado por scripts/build.mjs — não editar à mão.\nwindow.PESQUISAS = ${JSON.stringify(pesquisas, null, 1)};\n`,
  'utf8',
);
console.log(`ok: ${pesquisas.length} pesquisa(s) → docs/dados.js`);
