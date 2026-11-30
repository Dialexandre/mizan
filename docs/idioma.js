// 🌐 Idiomas: Português (padrão), English, Español.
// Traduz a interface por frases (texto, placeholder e dicas) sem tocar em nomes de produtos e marcas,
// e converte buscas em inglês/espanhol para o português das lojas brasileiras.
(() => {
  let lang = 'pt';
  try { lang = localStorage.getItem('mizan:lang') || ((navigator.language || 'pt').slice(0, 2)); } catch {}
  if (!['pt', 'en', 'es'].includes(lang)) lang = 'pt';
  document.documentElement.lang = { pt: 'pt-BR', en: 'en', es: 'es' }[lang];

  // [português, english, español]
  const FRASES = [
    // topo / geral
    ['Buscar', 'Search', 'Buscar'],
    ['ميزان · pese antes de comprar', 'ميزان · weigh before you buy', 'ميزان · pesa antes de comprar'],
    ['Busque ao vivo: jbl tune 780nc · compare: a, b, c · combine: a + b', 'Live search: jbl tune 780nc · compare: a, b, c · bundle: a + b', 'Busca en vivo: jbl tune 780nc · compara: a, b, c · combina: a + b'],
    ['Preços mudam todo dia — confira na loja antes de pagar. ·', 'Prices change every day — check the store before paying. ·', 'Los precios cambian a diario — verifica en la tienda antes de pagar. ·'],
    ['⏱ Desempenho das lojas', '⏱ Store performance', '⏱ Rendimiento de las tiendas'],
    ['· Pesquisas profundas com', '· Deep research with', '· Investigación a fondo con'],
    ['no Claude Code.', 'in Claude Code.', 'en Claude Code.'],
    ['← Início', '← Home', '← Inicio'], ['← Todas as pesquisas', '← All research', '← Todas las investigaciones'],
    ['Carregando…', 'Loading…', 'Cargando…'], ['Voltar', 'Back', 'Volver'], ['Copiar', 'Copy', 'Copiar'],
    // início
    ['O que você quer comprar hoje?', 'What do you want to buy today?', '¿Qué quieres comprar hoy?'],
    ['Digite no topo.', 'Type at the top.', 'Escribe arriba.'],
    ['responde se tem, se o preço é bom e se pode comprar.', 'tells you if it’s available, if the price is good and if it’s safe to buy.', 'responde si hay, si el precio es bueno y si se puede comprar.'],
    ['mostra gráficos, todas as lojas e opções.', 'shows charts, every store and options.', 'muestra gráficos, todas las tiendas y opciones.'],
    ['Suas buscas', 'Your searches', 'Tus búsquedas'],
    ['filtrar histórico…', 'filter history…', 'filtrar historial…'],
    ['Carregando histórico…', 'Loading history…', 'Cargando historial…'],
    ['Pesquisas profundas (com o Claude)', 'Deep research (with Claude)', 'Investigación a fondo (con Claude)'],
    ['Nenhuma pesquisa profunda ainda', 'No deep research yet', 'Aún no hay investigaciones a fondo'],
    ['Use /pesquisar no Claude Code.', 'Use /pesquisar in Claude Code.', 'Usa /pesquisar en Claude Code.'],
    ['Buscar de novo', 'Search again', 'Buscar de nuevo'], ['🔀 Outras marcas', '🔀 Other brands', '🔀 Otras marcas'],
    ['sem oferta confiável', 'no trusted offer', 'sin oferta confiable'],
    ['hoje', 'today', 'hoy'], ['ontem', 'yesterday', 'ayer'], ['agora', 'now', 'ahora'],
    ['Todas', 'All', 'Todas'], ['comparação', 'comparison', 'comparación'], ['combinação', 'bundle', 'combinación'],
    ['Suas buscas vão aparecer aqui, com foto, menor preço e se o preço caiu ou subiu desde a última vez.', 'Your searches will show up here, with photo, lowest price and whether the price dropped or rose since last time.', 'Tus búsquedas aparecerán aquí, con foto, precio más bajo y si el precio bajó o subió desde la última vez.'],
    // busca
    ['Ao vivo nas lojas', 'Live in the stores', 'En vivo en las tiendas'],
    ['Já pesquisado a fundo', 'Already researched in depth', 'Ya investigado a fondo'],
    ['Pesquisa profunda com o Claude', 'Deep research with Claude', 'Investigación a fondo con Claude'],
    ['Abrir direto nas lojas', 'Open directly in the stores', 'Abrir directo en las tiendas'],
    ['Lojas', 'Stores', 'Tiendas'], ['Comparar preço', 'Compare prices', 'Comparar precios'], ['Opiniões', 'Reviews', 'Opiniones'],
    ['⚡ Rápida', '⚡ Quick', '⚡ Rápida'], ['🔍 Completa', '🔍 Full', '🔍 Completa'],
    ['mudar categoria', 'change category', 'cambiar categoría'],
    ['(categoria escolhida por você)', '(category chosen by you)', '(categoría elegida por ti)'],
    ['Verificando se o Mizan está ligado no seu PC…', 'Checking whether Mizan is running on your PC…', 'Verificando si Mizan está encendido en tu PC…'],
    ['Tem?', 'Available?', '¿Hay?'], ['Preço bom?', 'Good price?', '¿Buen precio?'], ['Pode comprar?', 'Safe to buy?', '¿Se puede comprar?'],
    ['Procurando nas lojas…', 'Searching the stores…', 'Buscando en las tiendas…'],
    ['Não encontrei esse modelo', 'I couldn’t find this model', 'No encontré este modelo'],
    ['Aguardando preços…', 'Waiting for prices…', 'Esperando precios…'], ['Sem preço para avaliar', 'No price to evaluate', 'Sin precio para evaluar'],
    ['Avaliando…', 'Evaluating…', 'Evaluando…'], ['Nada seguro encontrado', 'Nothing safe found', 'Nada seguro encontrado'],
    ['Sim, em', 'Yes, in', 'Sí, en'], ['lojas confiáveis', 'trusted stores', 'tiendas confiables'], ['loja confiável', 'trusted store', 'tienda confiable'],
    ['Sim:', 'Yes:', 'Sí:'],
    ['Pode: loja grande, com nota fiscal e garantia', 'Yes: large retailer, with invoice and warranty', 'Sí: tienda grande, con factura y garantía'],
    ['Pode: loja oficial, com nota fiscal e garantia', 'Yes: official store, with invoice and warranty', 'Sí: tienda oficial, con factura y garantía'],
    ['Não recomendo: só há vendedores desconhecidos. Veja a busca completa.', 'Not recommended: only unknown sellers. See the full search.', 'No lo recomiendo: solo hay vendedores desconocidos. Mira la búsqueda completa.'],
    ['Depende do tamanho: há várias embalagens. Escolha uma abaixo para comparar igual com igual.', 'Depends on the size: there are several package sizes. Pick one below to compare like with like.', 'Depende del tamaño: hay varios envases. Elige uno abajo para comparar igual con igual.'],
    ['Só 1 oferta, sem base para comparar', 'Only 1 offer, nothing to compare with', 'Solo 1 oferta, sin base para comparar'],
    ['Melhor opção agora', 'Best option right now', 'Mejor opción ahora'], ['Outras opções:', 'Other options:', 'Otras opciones:'],
    ['🔀 Comparar com outras marcas', '🔀 Compare with other brands', '🔀 Comparar con otras marcas'],
    ['Lojas consultadas', 'Stores checked', 'Tiendas consultadas'],
    ['Menor preço agora', 'Lowest price now', 'Precio más bajo ahora'], ['Preço típico (mediana)', 'Typical price (median)', 'Precio típico (mediana)'],
    ['Abrir o mais barato ↗', 'Open the cheapest ↗', 'Abrir el más barato ↗'],
    ['Menor preço por loja', 'Lowest price per store', 'Precio más bajo por tienda'], ['Onde cada oferta cai', 'Where each offer lands', 'Dónde cae cada oferta'],
    ['Menor preço de cada produto', 'Lowest price of each product', 'Precio más bajo de cada producto'],
    ['melhor oferta em loja confiável · clique para abrir', 'best offer in a trusted store · click to open', 'mejor oferta en tienda confiable · clic para abrir'],
    ['mais barato', 'cheapest', 'más barato'], ['Ordenar', 'Sort', 'Ordenar'], ['mais relevante', 'most relevant', 'más relevante'],
    ['menor preço', 'lowest price', 'precio más bajo'], ['mais bem avaliado', 'best rated', 'mejor valorado'],
    ['só o que bate com a busca', 'only exact matches', 'solo lo que coincide'], ['só lojas confiáveis', 'trusted stores only', 'solo tiendas confiables'],
    ['Ver ↗', 'View ↗', 'Ver ↗'], ['Usar', 'Use', 'Usar'], ['patrocinado', 'sponsored', 'patrocinado'],
    ['✓ Loja conhecida', '✓ Known store', '✓ Tienda conocida'], ['✓ Grande varejo', '✓ Major retailer', '✓ Gran minorista'],
    ['🏷 Oficial', '🏷 Official', '🏷 Oficial'], ['Parceiro', 'Partner seller', 'Vendedor asociado'], ['⚠ Desconhecida', '⚠ Unknown', '⚠ Desconocida'],
    ['ver no Reclame Aqui', 'check on Reclame Aqui', 'ver en Reclame Aqui'], ['⚠ preço suspeito', '⚠ suspicious price', '⚠ precio sospechoso'],
    ['⚠ Muito abaixo da média das lojas — confira vendedor, modelo e se não é usado/falsificado.', '⚠ Far below the stores’ average — check seller, model and that it isn’t used/counterfeit.', '⚠ Muy por debajo del promedio — revisa vendedor, modelo y que no sea usado/falsificado.'],
    ['⚡ Há versões 127V e 220V aqui: confira a voltagem da sua casa antes de comprar.', '⚡ There are 127V and 220V versions here: check your home’s voltage before buying.', '⚡ Hay versiones de 127V y 220V: revisa el voltaje de tu casa antes de comprar.'],
    ['Comparativo', 'Comparison', 'Comparativa'], ['Produto', 'Product', 'Producto'], ['Menor preço', 'Lowest price', 'Precio más bajo'],
    ['Loja', 'Store', 'Tienda'], ['Nota', 'Rating', 'Nota'], ['Preço', 'Price', 'Precio'],
    ['não achado em loja confiável', 'not found in a trusted store', 'no encontrado en tienda confiable'],
    ['🧺 Combinação mais barata', '🧺 Cheapest bundle', '🧺 Combinación más barata'], ['Total (lojas diferentes)', 'Total (different stores)', 'Total (tiendas distintas)'],
    ['frete pode somar em cada loja', 'shipping may add up per store', 'el envío puede sumarse en cada tienda'], ['Tudo numa loja só:', 'All in one store:', 'Todo en una sola tienda:'],
    ['Troque qualquer item clicando em “Usar” na lista de cada produto abaixo.', 'Swap any item by clicking “Use” in each product list below.', 'Cambia cualquier artículo con “Usar” en la lista de cada producto abajo.'],
    ['Quer ver gráficos, todas as ofertas e trocar itens? Use 🔍 Completa.', 'Want charts, every offer and item swapping? Use 🔍 Full.', '¿Quieres gráficos, todas las ofertas y cambiar artículos? Usa 🔍 Completa.'],
    ['Nenhum resultado bate exatamente com o modelo digitado — mostrando os mais parecidos.', 'No result exactly matches the model you typed — showing the closest ones.', 'Ningún resultado coincide exactamente con el modelo — mostrando los más parecidos.'],
    ['🔌 Busca ao vivo desligada', '🔌 Live search is off', '🔌 Búsqueda en vivo apagada'], ['Tentar de novo', 'Try again', 'Intentar de nuevo'],
    ['Lojas', 'Stores', 'Tiendas'],
    // categorias
    ['Beleza', 'Beauty', 'Belleza'], ['Saúde e farmácia', 'Health & pharmacy', 'Salud y farmacia'], ['Eletrônicos', 'Electronics', 'Electrónica'],
    ['Eletrodomésticos', 'Home appliances', 'Electrodomésticos'], ['Casa', 'Home', 'Hogar'], ['Móveis', 'Furniture', 'Muebles'],
    ['Ferramentas e construção', 'Tools & DIY', 'Herramientas y construcción'], ['Moda', 'Fashion', 'Moda'], ['Esporte', 'Sports', 'Deporte'],
    ['Pet', 'Pets', 'Mascotas'], ['Infantil', 'Kids', 'Infantil'], ['Mercado', 'Groceries', 'Supermercado'], ['Escritório e papelaria', 'Office & stationery', 'Oficina y papelería'],
    // barra lateral
    ['🔔 Preço caiu', '🔔 Price dropped', '🔔 Bajó de precio'], ['⭐ Monitorados', '⭐ Watched', '⭐ Vigilados'],
    ['🔥 Descontos das suas buscas', '🔥 Deals from your searches', '🔥 Descuentos de tus búsquedas'], ['✨ Talvez você goste', '✨ You may like', '✨ Te puede gustar'],
    ['🕘 Recentes', '🕘 Recent', '🕘 Recientes'], ['🏠 Mais buscados na casa', '🏠 Most searched at home', '🏠 Más buscado en casa'], ['✨ Para você', '✨ For you', '✨ Para ti'],
    ['Nenhuma queda ainda. Favorite (☆) uma busca e o Mizan confere o preço sozinho a cada 3 h.', 'No drops yet. Star (☆) a search and Mizan will check the price by itself every 3 h.', 'Aún no hay bajadas. Marca (☆) una búsqueda y Mizan revisará el precio solo cada 3 h.'],
    ['Ligue o Mizan no PC para ver alertas de preço, descontos e recomendações aqui.', 'Turn Mizan on at your PC to see price alerts, deals and recommendations here.', 'Enciende Mizan en tu PC para ver alertas de precio, descuentos y recomendaciones aquí.'],
    ['aguardando 1ª conferência', 'waiting for first check', 'esperando la 1ª revisión'],
    ['A primeira conferência automática roda 2 min depois de ligar o Mizan.', 'The first automatic check runs 2 min after Mizan starts.', 'La primera revisión automática corre 2 min después de encender Mizan.'],
    ['de', 'from', 'de'], ['por', 'to', 'a'],
    // comparar marcas
    ['💰 Mais barato', '💰 Cheapest', '💰 Más barato'], ['⭐ Mais bem avaliado', '⭐ Best rated', '⭐ Mejor valorado'], ['🧰 Mais recursos no anúncio', '🧰 Most features listed', '🧰 Más funciones en el anuncio'],
    ['sua busca', 'your search', 'tu búsqueda'], ['sua', 'yours', 'tuya'], ['mesmo preço', 'same price', 'mismo precio'],
    ['Ver na loja ↗', 'View in store ↗', 'Ver en la tienda ↗'], ['Todas as lojas', 'All stores', 'Todas las tiendas'],
    ['Preço lado a lado', 'Price side by side', 'Precio lado a lado'], ['Diferenças técnicas', 'Technical differences', 'Diferencias técnicas'],
    ['Quer ver tudo ao vivo, com todas as ofertas de cada um?', 'Want to see it all live, with every offer for each?', '¿Quieres verlo todo en vivo, con todas las ofertas de cada uno?'],
    ['⚖️ Comparar ao vivo', '⚖️ Compare live', '⚖️ Comparar en vivo'],
    ['Procurando alternativas de outras marcas no mesmo nicho e faixa de preço, só em lojas confiáveis…', 'Looking for other brands in the same niche and price range, trusted stores only…', 'Buscando otras marcas en el mismo nicho y rango de precio, solo en tiendas confiables…'],
    ['Recursos lidos do título dos anúncios. “—” = o anúncio não informa (não quer dizer que não tenha). Linhas destacadas = os produtos diferem.', 'Features read from the listing titles. “—” = the listing doesn’t say (it doesn’t mean it lacks it). Highlighted rows = the products differ.', 'Funciones leídas del título de los anuncios. “—” = el anuncio no lo indica (no significa que no lo tenga). Filas destacadas = los productos difieren.'],
    ['Sem notas de compradores nas lojas consultadas', 'No buyer ratings in the stores checked', 'Sin notas de compradores en las tiendas consultadas'],
    // atributos
    ['Cancelamento de ruído', 'Noise cancelling', 'Cancelación de ruido'], ['Bateria', 'Battery', 'Batería'], ['Tipo', 'Type', 'Tipo'], ['Multiponto', 'Multipoint', 'Multipunto'],
    ['Resistência à água', 'Water resistance', 'Resistencia al agua'], ['Capacidade', 'Capacity', 'Capacidad'], ['Potência', 'Power', 'Potencia'], ['Voltagem', 'Voltage', 'Voltaje'],
    ['Armazenamento', 'Storage', 'Almacenamiento'], ['Tela', 'Screen', 'Pantalla'], ['Tamanho', 'Size', 'Tamaño'], ['Processador', 'Processor', 'Procesador'], ['Sem fio', 'Wireless', 'Inalámbrico'],
    // placar
    ['🏆 Melhor escolha para você', '🏆 Best choice for you', '🏆 Mejor elección para ti'], ['🏆 Placar Mizan', '🏆 Mizan scoreboard', '🏆 Marcador Mizan'],
    ['Lado a lado', 'Side by side', 'Lado a lado'], ['Priorizar:', 'Prioritize:', 'Priorizar:'], ['⚖️ Equilibrado', '⚖️ Balanced', '⚖️ Equilibrado'],
    ['💰 Preço', '💰 Price', '💰 Precio'], ['⭐ Avaliação', '⭐ Rating', '⭐ Valoración'], ['🧰 Recursos', '🧰 Features', '🧰 Funciones'],
    ['Avaliação', 'Rating', 'Valoración'], ['Recursos', 'Features', 'Funciones'], ['Confiança', 'Trust', 'Confianza'], ['pts', 'pts', 'pts'],
    ['é a sua busca', 'it’s your search', 'es tu búsqueda'],
    ['Pontuação de 0 a 100. Avaliação = nota × quantidade de avaliações (4,9 com 3 votos vale menos que 4,7 com 800). Sem avaliações de compradores, conta como neutro (50). Recursos = o que o anúncio informa.',
      'Score from 0 to 100. Rating = stars × number of reviews (4.9 with 3 votes counts less than 4.7 with 800). Without buyer reviews it counts as neutral (50). Features = what the listing states.',
      'Puntuación de 0 a 100. Valoración = nota × cantidad de reseñas (4,9 con 3 votos vale menos que 4,7 con 800). Sin reseñas de compradores cuenta como neutro (50). Funciones = lo que dice el anuncio.'],
    // desempenho
    ['Lojas medidas', 'Stores measured', 'Tiendas medidas'], ['Respondem em menos de 2 s', 'Respond in under 2 s', 'Responden en menos de 2 s'], ['Pausadas agora', 'Paused now', 'Pausadas ahora'],
    ['Leitura', 'Method', 'Lectura'], ['Tempo mediano', 'Median time', 'Tiempo mediano'], ['Sucesso', 'Success', 'Éxito'], ['Com resultado', 'With results', 'Con resultados'], ['Buscas', 'Searches', 'Búsquedas'],
    ['⚡ busca pública', '⚡ public search', '⚡ búsqueda pública'], ['🔎 comparador', '🔎 comparison site', '🔎 comparador'], ['🌐 Chrome', '🌐 Chrome', '🌐 Chrome'], ['pausada', 'paused', 'pausada'],
  ];
  // frases com números/valores: [regex, inglês, espanhol]
  const PADROES = [
    [/^⏱ 1º resultado em$/, '⏱ 1st result in', '⏱ 1er resultado en'],
    [/^· completa em$/, '· done in', '· completa en'], [/^completa em$/, 'done in', 'completa en'],
    [/^· buscando há$/, '· searching for', '· buscando hace'], [/^⏱ buscando há$/, '⏱ searching for', '⏱ buscando hace'],
    [/^· (\d+)\/(\d+) lojas ·$/, '· $1/$2 stores ·', '· $1/$2 tiendas ·'], [/^ofertas$/, 'offers', 'ofertas'],
    [/^· lojas lentas ficaram para a próxima \(já em cache\)$/, '· slow stores left for next time (already cached)', '· las tiendas lentas quedan para la próxima (ya en caché)'],
    [/^· consultando (\d+) de (\d+) lojas$/, '· checking $1 of $2 stores', '· consultando $1 de $2 tiendas'],
    [/^🌐 Todas as (\d+) lojas \(mais lento\)$/, '🌐 All $1 stores (slower)', '🌐 Las $1 tiendas (más lento)'],
    [/^(\d+)% abaixo$/, '$1% below', '$1% por debajo'], [/^do típico \((R\$\s?[\d.,]+)\)$/, 'the typical price ($1)', 'del precio típico ($1)'],
    [/^Normal: o típico é (R\$\s?[\d.,]+)$/, 'Normal: typical is $1', 'Normal: el típico es $1'],
    [/^Só em loja desconhecida \((\d+)\)$/, 'Only in unknown stores ($1)', 'Solo en tiendas desconocidas ($1)'],
    [/^Comprar n[ao] (.+) ↗$/, 'Buy at $1 ↗', 'Comprar en $1 ↗'],
    [/^entre (\d+) ofertas que batem com a busca$/, 'across $1 matching offers', 'entre $1 ofertas que coinciden'],
    [/^mesmo modelo em (\d+) lojas$/, 'same model in $1 stores', 'mismo modelo en $1 tiendas'],
    [/^(\d+) lojas$/, '$1 stores', '$1 tiendas'], [/^(\d+) ofertas$/, '$1 offers', '$1 ofertas'],
    [/^há (\d+) min$/, '$1 min ago', 'hace $1 min'], [/^há (\d+) h$/, '$1 h ago', 'hace $1 h'], [/^há (\d+) dias$/, '$1 days ago', 'hace $1 días'],
    [/^conferido (.+)$/, 'checked $1', 'revisado $1'], [/^Última conferência automática: (.+)$/, 'Last automatic check: $1', 'Última revisión automática: $1'],
    [/^▼ caiu (.+) desde (.+)$/, '▼ dropped $1 since $2', '▼ bajó $1 desde $2'], [/^▲ subiu (.+) desde (.+)$/, '▲ rose $1 since $2', '▲ subió $1 desde $2'],
    [/^(\d+) ofertas da marca$/, '$1 offers from this brand', '$1 ofertas de la marca'],
    [/^Nicho$/, 'Niche', 'Nicho'], [/^· (\d+) marcas analisadas em lojas confiáveis · ⏱ (.+)$/, '· $1 brands analyzed in trusted stores · ⏱ $2', '· $1 marcas analizadas en tiendas confiables · ⏱ $2'],
    [/^Venceu por (.+)\.$/, 'Won for: $1.', 'Ganó por: $1.'],
    [/^Ver n[ao] (.+) ↗$/, 'View at $1 ↗', 'Ver en $1 ↗'],
    [/^no$/, 'at', 'en'],
    [/^💡 Achei mais barato:$/, '💡 Found it cheaper:', '💡 Encontré más barato:'],
    [/^\(antes (.+)\)$/, '(was $1)', '(antes $1)'],
    [/^na$/, 'at', 'en'],
    [/^· faixa (.+) · (\d+) marcas analisadas em lojas confiáveis · ⏱ (.+)$/, '· range $1 · $2 brands analyzed in trusted stores · ⏱ $3', '· rango $1 · $2 marcas analizadas en tiendas confiables · ⏱ $3'],
    [/^\(a sua busca já é a mais barata\)$/, '(your search is already the cheapest)', '(tu búsqueda ya es la más barata)'],
    [/^🔀 Outras marcas para “(.+)”$/, '🔀 Other brands for “$1”', '🔀 Otras marcas para “$1”'],
    [/^✏️ Não achei$/, '✏️ I couldn’t find', '✏️ No encontré'], [/^em loja confiável\. Você quis dizer:$/, 'in a trusted store. Did you mean:', 'en tienda confiable. ¿Quisiste decir:'],
    [/^você quis dizer\?$/, 'did you mean?', '¿quisiste decir?'], [/^você já buscou$/, 'you searched this', 'ya lo buscaste'],
    [/^Descartei (\d+) oferta\(s\) com preço bom demais para ser verdade \(risco de golpe, usado ou falsificado\)\.$/, 'Discarded $1 offer(s) priced too good to be true (scam, used or counterfeit risk).', 'Descarté $1 oferta(s) con precio demasiado bueno (riesgo de estafa, usado o falsificado).'],
    [/^⚠ Descartei (\d+) oferta\(s\) com preço bom demais para ser verdade \(risco de golpe, usado ou falsificado\)\.$/, '⚠ Discarded $1 offer(s) priced too good to be true (scam, used or counterfeit risk).', '⚠ Descarté $1 oferta(s) con precio demasiado bueno (riesgo de estafa, usado o falsificado).'],
    [/^(\d+) oferta\(s\) de lojas desconhecidas ou vendedores parceiros escondidas$/, '$1 offer(s) from unknown stores or partner sellers hidden', '$1 oferta(s) de tiendas desconocidas o vendedores asociados ocultas'],
    [/^📏 Os preços misturam tamanhos diferentes\. Para comparar igual com igual, escolha um:$/, '📏 Prices mix different sizes. To compare like with like, pick one:', '📏 Los precios mezclan tamaños distintos. Para comparar igual con igual, elige uno:'],
  ];

  const idx = { en: 1, es: 2 }[lang];
  const dic = new Map(idx ? FRASES.map((f) => [f[0], f[idx]]) : []);
  const pads = idx ? PADROES.map((p) => [p[0], p[idx]]) : [];

  function traduzTexto(s) {
    const t = s.trim();
    if (!t || !/[a-zà-ú]/i.test(t)) return null;
    let r = dic.get(t);
    if (r == null) for (const [re, sub] of pads) if (re.test(t)) { r = t.replace(re, sub); break; }
    if (r == null) { // "🔌 Eletrodomésticos": emoji/símbolo na frente de uma frase conhecida
      const m = t.match(/^([^\p{L}\p{N}]+)\s*(.+)$/u);
      if (m && dic.has(m[2])) r = `${m[1].trim()} ${dic.get(m[2])}`;
    }
    return r == null ? null : s.replace(t, r);
  }

  const ORIG = new WeakMap();
  function traduzNo(raiz) {
    if (!idx) return;
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement?.closest('script,style,textarea,code,.sem-traducao') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const nos = [];
    while (w.nextNode()) nos.push(w.currentNode);
    for (const n of nos) {
      if (ORIG.has(n) && ORIG.get(n) === n.nodeValue) continue;
      const r = traduzTexto(n.nodeValue);
      if (r != null && r !== n.nodeValue) { n.nodeValue = r; ORIG.set(n, r); }
    }
    const els = raiz.querySelectorAll ? raiz.querySelectorAll('[placeholder],[title],[data-tip]') : [];
    for (const el of els) for (const a of ['placeholder', 'title']) {
      const v = el.getAttribute(a); const r = v && traduzTexto(v);
      if (r) el.setAttribute(a, r);
    }
  }

  // ---------- busca em inglês/espanhol → português das lojas ----------
  const BUSCA = [
    // inglês
    ['noise cancelling headphones', 'fone cancelamento de ruido'], ['wireless earbuds', 'fone bluetooth'], ['earbuds', 'fone bluetooth'], ['headphones', 'fone de ouvido'], ['headset', 'headset'],
    ['cell phone', 'celular'], ['smartphone', 'celular'], ['phone', 'celular'], ['laptop', 'notebook'], ['television', 'tv'], ['air fryer', 'air fryer'],
    ['refrigerator', 'geladeira'], ['fridge', 'geladeira'], ['stove', 'fogao'], ['microwave', 'micro-ondas'], ['washing machine', 'maquina de lavar'],
    ['robot vacuum', 'robo aspirador'], ['vacuum cleaner', 'aspirador'], ['vacuum', 'aspirador'], ['coffee maker', 'cafeteira'], ['blender', 'liquidificador'],
    ['sunscreen', 'protetor solar'], ['conditioner', 'condicionador'], ['moisturizer', 'hidratante'], ['lipstick', 'batom'], ['makeup', 'maquiagem'], ['hair dryer', 'secador de cabelo'],
    ['dog food', 'racao cachorro'], ['cat food', 'racao gato'], ['cat litter', 'areia de gato'], ['toy', 'brinquedo'], ['plush', 'pelucia'], ['doll', 'boneca'], ['stroller', 'carrinho de bebe'],
    ['running shoes', 'tenis de corrida'], ['sneakers', 'tenis'], ['shoes', 'sapato'], ['t-shirt', 'camiseta'], ['backpack', 'mochila'], ['jacket', 'jaqueta'], ['dress', 'vestido'],
    ['office chair', 'cadeira de escritorio'], ['gaming chair', 'cadeira gamer'], ['chair', 'cadeira'], ['desk', 'escrivaninha'], ['couch', 'sofa'], ['mattress', 'colchao'],
    ['cordless drill', 'parafusadeira'], ['drill', 'furadeira'], ['keyboard', 'teclado'], ['printer', 'impressora'], ['speaker', 'caixa de som'], ['charger', 'carregador'], ['phone case', 'capa celular'],
    ['watch', 'relogio'], ['wireless', 'sem fio'], ['coffee', 'cafe'], ['vitamins', 'vitamina'], ['protein', 'whey'],
    // espanhol
    ['audifonos', 'fone de ouvido'], ['auriculares', 'fone de ouvido'], ['inalambrico', 'sem fio'], ['inalambricos', 'sem fio'], ['movil', 'celular'], ['portatil', 'notebook'],
    ['freidora de aire', 'air fryer'], ['freidora', 'air fryer'], ['nevera', 'geladeira'], ['refrigeradora', 'geladeira'], ['estufa', 'fogao'], ['microondas', 'micro-ondas'],
    ['lavadora', 'maquina de lavar'], ['aspiradora', 'aspirador'], ['cafetera', 'cafeteira'], ['licuadora', 'liquidificador'], ['protector solar', 'protetor solar'], ['bloqueador solar', 'protetor solar'],
    ['champu', 'shampoo'], ['acondicionador', 'condicionador'], ['crema hidratante', 'hidratante'], ['labial', 'batom'], ['maquillaje', 'maquiagem'], ['secador de pelo', 'secador de cabelo'],
    ['comida para perro', 'racao cachorro'], ['croquetas', 'racao'], ['comida para gato', 'racao gato'], ['juguete', 'brinquedo'], ['peluche', 'pelucia'], ['muneca', 'boneca'],
    ['zapatillas para correr', 'tenis de corrida'], ['zapatillas', 'tenis'], ['zapatos', 'sapato'], ['playera', 'camiseta'], ['remera', 'camiseta'], ['silla gamer', 'cadeira gamer'], ['silla', 'cadeira'],
    ['escritorio', 'escrivaninha'], ['colchon', 'colchao'], ['taladro', 'furadeira'], ['raton', 'mouse'], ['impresora', 'impressora'], ['altavoz', 'caixa de som'], ['bocina', 'caixa de som'],
    ['parlante', 'caixa de som'], ['cargador', 'carregador'], ['funda', 'capa'], ['reloj inteligente', 'smartwatch'], ['reloj', 'relogio'], ['cafe', 'cafe'],
  ];
  const BUSCA_ORD = BUSCA.sort((a, b) => b[0].length - a[0].length);
  const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function traduzirBusca(q) {
    if (lang === 'pt') return q;
    let t = ` ${semAcento(q)} `;
    const usados = [];
    for (const [de, para] of BUSCA_ORD) {
      const re = new RegExp(`(?<=\\s)${de.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s)`, 'g');
      if (re.test(t)) { t = t.replace(re, `\u0001${usados.length}\u0001`); usados.push(para); }
    }
    t = t.replace(/\u0001(\d+)\u0001/g, (_, i) => usados[+i]).trim().replace(/\s+/g, ' ');
    return usados.length ? t : q;
  }

  // ---------- seletor de idioma no topo ----------
  function montarSeletor() {
    const topo = document.querySelector('.topo');
    if (!topo || document.getElementById('idioma')) return;
    const s = document.createElement('div');
    s.id = 'idioma';
    s.className = 'idioma';
    s.innerHTML = ['pt', 'en', 'es'].map((l) => `<button class="${l === lang ? 'on' : ''}" data-lang="${l}" title="${{ pt: 'Português', en: 'English', es: 'Español' }[l]}">${l.toUpperCase()}</button>`).join('');
    topo.appendChild(s);
    s.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lang]');
      if (!b) return;
      try { localStorage.setItem('mizan:lang', b.dataset.lang); } catch {}
      location.reload();
    });
  }

  function iniciar() {
    montarSeletor();
    if (!idx) return;
    traduzNo(document.body);
    let pendente = false;
    new MutationObserver(() => {
      if (pendente) return;
      pendente = true;
      setTimeout(() => { pendente = false; traduzNo(document.body); }, 30); // (rAF pausa com a janela em segundo plano)
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  window.MizanIdioma = { lang, traduzirBusca, traduzTexto };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
