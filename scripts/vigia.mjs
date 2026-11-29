// Vigia de preços: reconfere sozinho os favoritos (⭐) e as buscas recentes e avisa quando o preço CAI.
// Usa a MESMA inteligência da tela (docs/ao-vivo.js: relevância, tamanho, confiança, preço suspeito)
// e só as fontes rápidas (busca pública VTEX/Shopify e HTML direto) — não abre Chrome, não pesa no PC.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARQ = join(RAIZ, 'dados', 'vigia.json');

// carrega a inteligência do navegador dentro do Node
const ctxIA = { window: {}, location: { hostname: 'localhost', protocol: 'http:' }, localStorage: { getItem: () => null, setItem() {} }, console };
vm.createContext(ctxIA);
vm.runInContext(readFileSync(join(RAIZ, 'docs', 'ao-vivo.js'), 'utf8'), ctxIA);
const IA = ctxIA.window.MizanAoVivo;

let estado = { porTermo: {}, alertas: [], ultimaRodada: null };
try { estado = { ...estado, ...JSON.parse(readFileSync(ARQ, 'utf8')) }; } catch { /* primeira vez */ }
const salvar = async () => { try { await mkdir(dirname(ARQ), { recursive: true }); await writeFile(ARQ, JSON.stringify(estado, null, 1)); } catch {} };

export const vigia = () => estado;
export { IA };

// melhor oferta confiável para o termo, a partir dos resultados crus das lojas
export function melhorOferta(resultados, termo) {
  const parte = { termo, itens: [] };
  for (const r of resultados) for (const it of r?.itens || []) parte.itens.push(IA.prepararItem(it, r, termo));
  return IA.melhorDaParte(parte);
}

// confere um termo; `buscarRapido(loja, termo)` devolve o resultado da loja ou null; `lojas` = lojas rápidas da categoria
export async function conferir(termo, referencia, lojas, buscarRapido) {
  const res = (await Promise.all(lojas.map((l) => buscarRapido(l, termo).catch(() => null)))).filter((r) => r?.ok);
  const { melhor, lojas: comOferta } = melhorOferta(res, termo);
  const reg = (estado.porTermo[termo.toLowerCase()] ||= { termo, historico: [] });
  const quando = new Date().toISOString();
  if (!melhor) { reg.ultimaConferencia = quando; return null; }
  const atual = { preco: melhor.preco, loja: melhor.loja, url: melhor.url, imagem: melhor.imagem, nome: melhor.nome, quando, lojas: comOferta.length };
  const anterior = reg.ultimo;
  reg.historico = [...reg.historico, { preco: atual.preco, quando }].slice(-30);
  reg.ultimo = atual;
  reg.ultimaConferencia = quando;
  // referência = o menor preço que você já viu (busca completa ou conferência anterior)
  const ref = Math.min(...[referencia, anterior?.preco].filter((x) => x > 0));
  if (Number.isFinite(ref) && atual.preco <= ref * 0.97 && ref - atual.preco >= 2) {
    estado.alertas = [{ termo, de: ref, por: atual.preco, loja: atual.loja, url: atual.url, imagem: atual.imagem, nome: atual.nome, quando, lido: false },
      ...estado.alertas.filter((a) => a.termo.toLowerCase() !== termo.toLowerCase())].slice(0, 20);
  }
  return atual;
}

// uma rodada: favoritos + 3 buscas únicas mais recentes
export async function rodada(historico, lojasRapidasPara, buscarRapido) {
  const alvos = [
    ...historico.filter((h) => h.favorito),
    ...historico.filter((h) => !h.favorito && h.modo === 'unico').slice(0, 3),
  ].filter((h, i, a) => a.findIndex((x) => x.termo.toLowerCase() === h.termo.toLowerCase()) === i).slice(0, 12);
  for (const h of alvos) {
    try { await conferir(h.termo, h.resumo?.menor, lojasRapidasPara(h.termo), buscarRapido); } catch (e) { console.error('vigia:', h.termo, e.message); }
  }
  estado.ultimaRodada = new Date().toISOString();
  await salvar();
  return alvos.length;
}

export async function marcarLidos() { estado.alertas.forEach((a) => { a.lido = true; }); await salvar(); }
