// Reconhece a categoria do que foi digitado (produto ou marca) para consultar as lojas certas.
// "protetor solar" → beleza + saúde (farmácias); "air fryer" → eletro; "ração" → pet...
import { LOJAS_AO_VIVO } from './lojas-ao-vivo.mjs';

export const CATEGORIAS = {
  beleza: { nome: 'Beleza', icone: '🧴', termos: ['protetor solar', 'filtro solar', 'perfume', 'colonia', 'body splash', 'maquiagem', 'batom', 'base liquida', 'corretivo', 'rimel', 'mascara de cilios', 'delineador', 'sombra', 'blush', 'po compacto', 'shampoo', 'condicionador', 'mascara capilar', 'creme', 'hidratante', 'serum', 'skincare', 'sabonete', 'desodorante', 'esmalte', 'secador de cabelo', 'chapinha', 'prancha de cabelo', 'modelador', 'escova secadora', 'barbeador', 'aparador de barba', 'depilador', 'niacinamida', 'retinol', 'acido hialuronico', 'vitamina c facial', 'protetor labial', 'demaquilante', 'tonico facial', 'agua micelar', 'oleo capilar', 'tintura', 'gloss',
    'boticario', 'natura', 'la roche', 'cerave', 'vichy', 'nivea', 'loreal', 'eudora', 'malbec', 'lily', 'egeo', 'kerastase', 'wella', 'avon', 'neutrogena', 'bioderma', 'episol', 'principia', 'sallve', 'creamy', 'oceane', 'mac', 'ruby rose', 'vult', 'dior', 'chanel', 'carolina herrera', 'paco rabanne', 'calvin klein', 'davines', 'lowell', 'truss', 'redken', 'joico', 'alfaparf', 'keune', 'senscience', 'amend', 'siage', 'elseve', 'tresemme', 'pantene', 'dove', 'garnier', 'skala', 'salon line', 'inoar', 'cadiveu', 'clinique', 'lancome', 'shiseido', 'olay', 'adcos', 'payot', 'isdin', 'eucerin', 'bepantol', 'mustela'] },
  saude: { nome: 'Saúde e farmácia', icone: '💊', termos: ['remedio', 'medicamento', 'vitamina', 'suplemento', 'whey', 'creatina', 'colageno', 'omega 3', 'termometro', 'medidor de pressao', 'aparelho de pressao', 'oximetro', 'inalador', 'nebulizador', 'fralda', 'dipirona', 'paracetamol', 'ibuprofeno', 'dorflex', 'curativo', 'preservativo', 'teste de gravidez', 'multivitaminico', 'probiotico', 'melatonina', 'alcool em gel', 'glicosimetro', 'centrum', 'lavitan', 'pre treino', 'proteina', 'band aid', 'soro fisiologico', 'repelente', 'absorvente', 'escova de dente', 'creme dental', 'fio dental', 'enxaguante'] },
  eletronicos: { nome: 'Eletrônicos', icone: '📱', termos: ['celular', 'smartphone', 'iphone', 'galaxy', 'redmi', 'poco', 'moto g', 'motorola edge', 'notebook', 'laptop', 'macbook', 'ipad', 'tablet', 'fone', 'headset', 'earbuds', 'airpods', 'caixa de som', 'jbl', 'smartwatch', 'apple watch', 'relogio inteligente', 'amazfit', 't rex', 't-rex', 'garmin', 'galaxy watch', 'mi band', 'smart band', 'huawei watch', 'polar', 'smart tv', 'televisao', 'monitor', 'mouse', 'teclado', 'ssd', 'hd externo', 'pendrive', 'memoria ram', 'placa de video', 'processador', 'rtx', 'ryzen', 'intel core', 'console', 'playstation', 'ps5', 'xbox', 'nintendo', 'switch', 'camera', 'gopro', 'drone', 'kindle', 'carregador', 'power bank', 'roteador', 'alexa', 'echo dot', 'chromecast', 'fire tv', 'impressora', 'webcam', 'microfone', 'soundbar', 'projetor', 'cadeira gamer', 'gamer', 'logitech', 'razer', 'hyperx', 'dell', 'lenovo', 'acer', 'asus', 'samsung', 'xiaomi', 'apple', 'sony', 'lg', 'philips'] },
  eletro: { nome: 'Eletrodomésticos', icone: '🔌', termos: ['geladeira', 'refrigerador', 'fogao', 'cooktop', 'forno eletrico', 'micro-ondas', 'microondas', 'maquina de lavar', 'lavadora', 'lava e seca', 'lava-loucas', 'lava loucas', 'ar condicionado', 'ventilador', 'aspirador', 'robo aspirador', 'air fryer', 'airfryer', 'fritadeira', 'liquidificador', 'batedeira', 'cafeteira', 'nespresso', 'dolce gusto', 'sanduicheira', 'panela eletrica', 'mixer', 'processador de alimentos', 'purificador', 'bebedouro', 'ferro de passar', 'freezer', 'depurador', 'coifa', 'climatizador', 'secadora', 'adega', 'torradeira', 'grill', 'chaleira eletrica', 'brastemp', 'consul', 'electrolux', 'mondial', 'arno', 'oster', 'britania', 'philco', 'midea', 'wap', 'black decker', 'tramontina', 'polishop'] },
  casa: { nome: 'Casa', icone: '🏠', termos: ['panela', 'jogo de panelas', 'frigideira', 'talheres', 'faqueiro', 'copo', 'prato', 'toalha', 'lencol', 'edredom', 'travesseiro', 'colchao', 'cortina', 'tapete', 'organizador', 'luminaria', 'lampada', 'decoracao', 'vaso', 'utensilio', 'garrafa termica', 'pote', 'tabua', 'jogo de cama', 'cabide', 'varal', 'lixeira'] },
  moveis: { nome: 'Móveis', icone: '🛋️', termos: ['sofa', 'cama', 'cama box', 'guarda-roupa', 'guarda roupa', 'armario', 'mesa', 'cadeira', 'escrivaninha', 'rack', 'estante', 'poltrona', 'comoda', 'painel para tv', 'criado-mudo', 'criado mudo', 'banqueta', 'puff', 'cabeceira', 'mesa de jantar', 'escritorio'] },
  ferramentas: { nome: 'Ferramentas e construção', icone: '🔧', termos: ['furadeira', 'parafusadeira', 'serra', 'esmerilhadeira', 'lixadeira', 'alicate', 'martelo', 'chave de fenda', 'jogo de chaves', 'caixa de ferramentas', 'tinta', 'torneira', 'chuveiro', 'ducha', 'piso', 'porcelanato', 'escada', 'lavadora de alta pressao', 'karcher', 'trena', 'nivel a laser', 'compressor', 'cortador de grama', 'bosch', 'makita', 'dewalt', 'vonder'] },
  moda: { nome: 'Moda', icone: '👕', termos: ['camiseta', 'camisa', 'calca', 'jeans', 'vestido', 'saia', 'blusa', 'jaqueta', 'moletom', 'casaco', 'bermuda', 'short', 'cueca', 'calcinha', 'sutia', 'pijama', 'meia', 'bolsa', 'mochila', 'carteira', 'bone', 'oculos de sol', 'roupa', 'sandalia', 'chinelo', 'sapato', 'bota', 'sapatenis', 'tenis', 'polo', 'regata', 'cinto', 'insider', 'hering', 'osklen', 'reserva', 'havaianas', 'levis', 'lacoste'] },
  esporte: { nome: 'Esporte', icone: '👟', termos: ['tenis de corrida', 'tenis corrida', 'corrida', 'academia', 'bicicleta', 'bike', 'haltere', 'anilha', 'esteira', 'bola', 'chuteira', 'raquete', 'natacao', 'oculos de natacao', 'yoga', 'tapete de yoga', 'camping', 'barraca', 'legging', 'top esportivo', 'squeeze', 'patins', 'skate', 'kettlebell', 'corda de pular', 'nike', 'adidas', 'mizuno', 'asics', 'olympikus', 'puma', 'under armour', 'fila', 'new balance', 'hoka'] },
  pet: { nome: 'Pet', icone: '🐾', termos: ['racao', 'petisco', 'areia de gato', 'areia para gato', 'coleira', 'caminha pet', 'cama pet', 'arranhador', 'cachorro', 'gato', 'antipulgas', 'bravecto', 'nexgard', 'simparic', 'golden', 'premier pet', 'royal canin', 'pedigree', 'whiskas', 'tapete higienico', 'comedouro', 'bebedouro pet', 'brinquedo pet'] },
  infantil: { nome: 'Infantil', icone: '🧸', termos: ['brinquedo', 'lego', 'boneca', 'barbie', 'hot wheels', 'carrinho de bebe', 'bebe conforto', 'cadeirinha', 'berco', 'mamadeira', 'chupeta', 'quebra-cabeca', 'quebra cabeca', 'jogo de tabuleiro', 'pelucia', 'patinete', 'velotrol', 'playmobil', 'nerf', 'fisher price', 'baba eletronica', 'squishmallow', 'squishmallows', 'beanie boo', 'beanie boos', 'boneca zip', 'polly', 'lol surprise', 'monster high', 'pokemon', 'funko', 'beyblade', 'massinha', 'play-doh', 'play doh', 'slime', 'stitch', 'patrulha canina', 'peppa', 'bluey', 'barbie', 'kit de pulseira', 'miçanga', 'micanga', 'perolas de pulseira', 'artesanato'] },
  mercado: { nome: 'Mercado', icone: '🛒', termos: ['cafe', 'capsula', 'azeite', 'arroz', 'feijao', 'leite', 'chocolate', 'cerveja', 'vinho', 'refrigerante', 'biscoito', 'sabao em po', 'sabao liquido', 'amaciante', 'detergente', 'papel higienico', 'agua mineral', 'acucar', 'oleo de soja', 'macarrao', 'atacado'] },
  escritorio: { nome: 'Escritório e papelaria', icone: '📎', termos: ['caderno', 'caneta', 'papel sulfite', 'cartucho', 'toner', 'grampeador', 'agenda', 'calculadora', 'mochila escolar', 'estojo', 'lapis', 'marca texto', 'post-it', 'fichario'] },
};

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// pontua cada categoria; termo mais longo pesa mais (evita "gato" ganhar de "areia de gato" etc.)
export function detectarCategorias(termo) {
  const t = ` ${norm(termo).replace(/[^a-z0-9 -]/g, ' ').replace(/\s+/g, ' ')} `;
  const pontos = {};
  for (const [id, c] of Object.entries(CATEGORIAS)) {
    for (const k of c.termos) if (t.includes(` ${k} `) || t.includes(` ${k}s `)) pontos[id] = (pontos[id] || 0) + k.length;
  }
  const ord = Object.entries(pontos).sort((a, b) => b[1] - a[1]);
  if (!ord.length) return [];
  // fica com a principal e as que chegam perto dela
  return ord.filter(([, p]) => p >= ord[0][1] * 0.5).map(([id]) => id).slice(0, 3);
}

// lojas para a busca: sempre as gerais + as da(s) categoria(s); sem categoria, gerais + KaBuM! + Havan
export function lojasPara(termo, forcadas) {
  const cats = forcadas?.length ? forcadas : detectarCategorias(termo);
  // beleza também em farmácia e vice-versa; eletro também em casa
  const amplia = { beleza: ['saude'], saude: ['beleza'], eletro: ['casa'], esporte: ['moda'] };
  const alvo = new Set(cats.flatMap((c) => [c, ...(amplia[c] || [])]));
  let lojas = LOJAS_AO_VIVO.filter((l) => l.cat.includes('geral') || l.cat.some((c) => alvo.has(c)));
  if (!cats.length) lojas = LOJAS_AO_VIVO.filter((l) => l.cat.includes('geral') || ['kabum', 'havan'].includes(l.id));
  return { categorias: cats.map((c) => ({ id: c, ...CATEGORIAS[c], termos: undefined })), lojas };
}
