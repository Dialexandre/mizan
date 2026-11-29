// "Comparar com outras marcas": descobre o nicho de um produto já buscado e encontra as melhores
// alternativas de OUTRAS marcas na mesma faixa de preço, só em lojas confiáveis.
import { CATEGORIAS } from './categorias.mjs';

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const MARCAS = [
  // eletrônicos
  'jbl', 'sony', 'samsung', 'apple', 'xiaomi', 'redmi', 'poco', 'motorola', 'lg', 'philips', 'edifier', 'qcy', 'haylou', 'baseus', 'anker', 'soundcore', 'bose', 'sennheiser', 'audio-technica', 'beats', 'skullcandy', 'jabra', 'huawei', 'honor', 'realme', 'oneplus', 'nokia', 'asus', 'acer', 'dell', 'lenovo', 'hp', 'positivo', 'vaio', 'microsoft', 'logitech', 'razer', 'hyperx', 'redragon', 'corsair', 'steelseries', 'havit', 'multilaser', 'intelbras', 'tp-link', 'mercusys', 'amazfit', 'garmin', 'mibro', 'kindle', 'amazon', 'echo', 'tcl', 'aoc', 'gigabyte', 'msi', 'kingston', 'sandisk', 'seagate', 'western digital', 'wd', 'gopro', 'dji', 'canon', 'nikon', 'fujifilm', 'epson', 'brother', 'nintendo', 'playstation', 'xbox', 'pulse', 'elg', 'c3tech', 'knup', 'kaidi', 'lehmox', 'aiwa', 'mondial', 'philco', 'britania', 'semp', 'toshiba', 'hisense',
  // eletro / casa
  'brastemp', 'consul', 'electrolux', 'arno', 'oster', 'walita', 'black+decker', 'black decker', 'wap', 'cadence', 'midea', 'gree', 'elgin', 'springer', 'agratto', 'fischer', 'tramontina', 'polishop', 'nespresso', 'dolce gusto', 'tres', 'three', 'cuisinart', 'kitchenaid', 'hamilton beach', 'nks', 'lenoxx', 'agratto', 'esmaltec', 'atlas', 'continental', 'fogatti', 'suggar', 'venax', 'itatiaia', 'colormaq', 'panasonic', 'karcher', 'electrolux', 'rayovac', 'tefal', 'rochedo', 'brinox', 'oxford', 'mor', 'ventisol', 'britania', 'eos', 'gaabor', 'kabum', 'dreame', 'roborock', 'ecovacs', 'irobot', 'roomba',
  // ferramentas
  'bosch', 'makita', 'dewalt', 'vonder', 'stanley', 'skil', 'tramontina pro', 'einhell', 'black and decker', 'hammer', 'worx',
  // beleza / saúde
  'la roche-posay', 'la roche posay', 'la roche', 'cerave', 'vichy', 'nivea', 'neutrogena', 'bioderma', 'isdin', 'eucerin', 'avene', 'episol', 'mantecorp', 'adcos', 'principia', 'sallve', 'creamy', 'oceane', 'boticario', 'o boticario', 'natura', 'eudora', 'avon', 'loreal', "l'oreal", 'garnier', 'dove', 'pantene', 'elseve', 'tresemme', 'siage', 'kerastase', 'wella', 'redken', 'davines', 'lowell', 'truss', 'joico', 'alfaparf', 'keune', 'amend', 'salon line', 'skala', 'inoar', 'cadiveu', 'clinique', 'lancome', 'shiseido', 'olay', 'payot', 'granado', 'mustela', 'johnson', "johnson's", 'bepantol', 'sundown', 'banana boat', 'australian gold', 'darrow', 'anasol', 'cetaphil', 'effaclar', 'simple', 'vult', 'ruby rose', 'mac', 'maybelline', 'max love', 'dailus', 'quem disse berenice', 'malbec', 'lily', 'egeo', 'carolina herrera', 'paco rabanne', 'dior', 'chanel', 'calvin klein', 'hugo boss', 'azzaro', 'lattafa', 'centrum', 'lavitan', 'growth', 'max titanium', 'integralmedica', 'probiotica', 'black skull', 'dux', 'essential nutrition', 'vitafor', 'optimum nutrition', 'gsuplementos',
  // moda / esporte
  'nike', 'adidas', 'puma', 'mizuno', 'asics', 'olympikus', 'fila', 'new balance', 'under armour', 'hoka', 'on running', 'reebok', 'skechers', 'vans', 'converse', 'havaianas', 'hering', 'osklen', 'reserva', 'insider', 'lacoste', 'levis', "levi's", 'tommy hilfiger', 'calvin klein', 'oakley', 'ray-ban', 'kipling', 'samsonite', 'decathlon', 'kalenji', 'quechua', 'domyos', 'caloi', 'oggi', 'track & field',
  // pet
  'golden', 'premier', 'premier pet', 'royal canin', 'pedigree', 'whiskas', 'purina', 'pro plan', 'dog chow', 'cat chow', 'n&d', 'farmina', 'guabi', 'biofresh', 'special dog', 'magnus', 'quatree', 'gran plus', 'hills', 'bravecto', 'nexgard', 'simparic',
  // infantil
  'lego', 'mattel', 'barbie', 'hot wheels', 'hasbro', 'nerf', 'estrela', 'fisher price', 'fisher-price', 'squishmallows', 'squishmallow', 'jazwares', 'ty', 'beanie boos', 'sunny', 'candide', 'cotiplas', 'polly', 'mga', 'lol', 'funko', 'pokemon', 'playmobil', 'galzerano', 'burigotto', 'chicco', 'kiddo', 'infanti', 'safety 1st', 'zip toys', 'roma', 'pupee', 'baby alive', 'multikids',
  // mercado
  'nestle', 'pilao', '3 coracoes', 'tres coracoes', 'melitta', 'nescafe', 'starbucks', 'lor', "l'or", 'omo', 'ype', 'comfort', 'downy', 'neve', 'personal',
];
const MARCAS_SET = new Set(MARCAS.map(norm));
// marcas mais longas primeiro ("la roche posay" antes de "la roche")
const MARCAS_ORD = [...MARCAS_SET].sort((a, b) => b.length - a.length);

// "OEM", "genérico", "importado"… = produto sem marca: não entra no comparativo de marcas
const SEM_MARCA = /^(oem|generic[oa]?|generico|importad[oa]|outros?|outras|sem marca|n\/?a|marca|nao disponivel|nao informad[oa]|diversos|variad[oa]s?|unbranded|no brand)$/;

export function marcaDe(nome, marcaInformada) {
  if (marcaInformada) {
    const m = norm(marcaInformada).trim();
    // marca informada genérica → tenta pelo nome do produto (abaixo)
    if (m && !SEM_MARCA.test(m) && !/nao disponivel|generic|sem marca/.test(m)) return m;
  }
  const n = ` ${norm(nome).replace(/[^a-z0-9&+'-]/g, ' ').replace(/\s+/g, ' ')} `;
  let melhor = null, pos = 1e9;
  for (const m of MARCAS_ORD) {
    const i = n.indexOf(` ${m} `);
    if (i >= 0 && i < pos) { melhor = m; pos = i; }
  }
  return melhor;
}

// linhas/modelos famosos não são "tipo de produto" (T-Rex é linha do Amazfit; o tipo é smartwatch)
const LINHAS = new Set(['t rex', 't-rex', 'galaxy', 'redmi', 'poco', 'moto g', 'motorola edge', 'airpods', 'kindle', 'alexa', 'echo dot', 'chromecast', 'fire tv', 'playstation', 'ps5', 'xbox', 'nintendo', 'switch', 'gopro', 'macbook', 'ipad', 'iphone', 'apple watch', 'galaxy watch', 'mi band', 'huawei watch', 'polar', 'centrum', 'lavitan', 'bravecto', 'nexgard', 'simparic', 'nespresso', 'dolce gusto', 'karcher', 'lego', 'barbie', 'hot wheels', 'nerf', 'playmobil', 'funko', 'pokemon', 'beyblade', 'polly', 'lol surprise', 'monster high', 'stitch', 'bluey', 'peppa', 'patrulha canina', 'play-doh', 'play doh', 'squishmallow', 'squishmallows', 'beanie boo', 'beanie boos', 'boneca zip', 'insider', 'hering', 'osklen', 'reserva', 'havaianas', 'levis', 'lacoste', 'rtx', 'ryzen', 'intel core', 'logitech', 'razer', 'hyperx', 'jbl', 'gamer']);
// tipos de produto = termos das categorias que não são marca nem linha
const TIPOS = [...new Set(Object.values(CATEGORIAS).flatMap((c) => c.termos).map(norm).filter((t) => !MARCAS_SET.has(t) && !LINHAS.has(t)))].sort((a, b) => b.length - a.length);
const QUALIF = ['bluetooth', 'sem fio', 'over-ear', 'over ear', 'on-ear', 'on ear', 'in-ear', 'tws', 'gamer', 'facial', 'corporal', 'infantil', 'kids', 'masculino', 'feminino', 'caes', 'cachorro', 'gatos', 'gato', 'filhote', 'adulto', 'portatil', '5g', 'anc', 'cancelamento de ruido', 'frost free', 'inverter', 'duplex', 'corrida', 'mecanico', 'mecanica'];

// nicho = tipo de produto (+ até 2 características) tirado da busca e do nome do produto encontrado
export function nicho(termo, nomeRef = '') {
  const t = ` ${norm(termo)} `;
  const r = ` ${norm(nomeRef).replace(/[^a-z0-9 -]/g, ' ').replace(/\s+/g, ' ')} `;
  const LINHA_TIPO = [[/\b(iphone|galaxy [asmz]\d|galaxy s|redmi|poco|moto g|motorola edge|pixel)\b/, 'celular'], [/\b(airpods|galaxy buds|redmi buds)\b/, 'fone bluetooth'],
    [/\bmacbook\b/, 'notebook'], [/\bipad\b/, 'tablet'], [/\bkindle\b/, 'leitor de livros digitais'], [/\b(apple watch|galaxy watch|mi band|huawei watch|t ?-?rex|amazfit)\b/, 'smartwatch'],
    [/\b(ps5|playstation|xbox|nintendo switch)\b/, 'console'], [/\b(squishmallows?|beanie boos?)\b/, 'pelucia'], [/\b(lego|barbie|hot wheels|nerf|playmobil|funko|polly)\b/, 'brinquedo'],
    [/\b(nespresso|dolce gusto)\b/, 'cafeteira'], [/\b(chromecast|fire tv)\b/, 'streaming'], [/\b(echo dot|alexa)\b/, 'caixa de som inteligente']];
  const tipo = TIPOS.find((x) => t.includes(` ${x} `)) || TIPOS.find((x) => r.includes(` ${x} `))
    || LINHA_TIPO.find(([re]) => re.test(t) || re.test(r))?.[1] || null;
  if (!tipo) return null;
  const quals = QUALIF.filter((q) => !tipo.includes(q) && (t.includes(` ${q} `) || r.includes(` ${q} `))).slice(0, 2);
  return [tipo, ...quals].join(' ').replace(/\bover ear\b/, 'over-ear').replace(/\bon ear\b/, 'on-ear');
}
