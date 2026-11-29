// Atalhos de busca: lojas e ferramentas que entregam no Brasil.
// {q} = termo com %20, {h} = termo com hífens (para lojas que usam slug na URL).
window.LOJAS = [
  { grupo: 'Lojas', nome: 'Mercado Livre', url: 'https://lista.mercadolivre.com.br/{h}' },
  { grupo: 'Lojas', nome: 'Amazon.com.br', url: 'https://www.amazon.com.br/s?k={q}' },
  { grupo: 'Lojas', nome: 'Magalu', url: 'https://www.magazineluiza.com.br/busca/{q}/' },
  { grupo: 'Lojas', nome: 'KaBuM!', url: 'https://www.kabum.com.br/busca/{h}' },
  { grupo: 'Lojas', nome: 'Americanas', url: 'https://www.americanas.com.br/busca/{h}' },
  { grupo: 'Lojas', nome: 'Casas Bahia', url: 'https://www.google.com/search?q=site%3Acasasbahia.com.br+{q}' },
  { grupo: 'Lojas', nome: 'Shopee', url: 'https://shopee.com.br/search?keyword={q}' },
  { grupo: 'Lojas', nome: 'AliExpress', url: 'https://pt.aliexpress.com/w/wholesale-{h}.html', aviso: 'importado: taxa e garantia' },
  { grupo: 'Comparar preço', nome: 'Google Shopping', url: 'https://www.google.com/search?tbm=shop&gl=br&hl=pt-BR&q={q}' },
  { grupo: 'Comparar preço', nome: 'Zoom', url: 'https://www.zoom.com.br/search?q={q}' },
  { grupo: 'Comparar preço', nome: 'Buscapé', url: 'https://www.buscape.com.br/search?q={q}' },
  { grupo: 'Comparar preço', nome: 'Pelando (promoções)', url: 'https://www.pelando.com.br/busca/{h}' },
  { grupo: 'Opiniões', nome: 'Reclame Aqui', url: 'https://www.reclameaqui.com.br/busca/?q={q}' },
  { grupo: 'Opiniões', nome: 'YouTube (review)', url: 'https://www.youtube.com/results?search_query={q}%20review%20pt-br' },
  { grupo: 'Opiniões', nome: 'Reddit', url: 'https://www.google.com/search?q=site%3Areddit.com+{q}' },
  { grupo: 'Opiniões', nome: 'Review técnico', url: 'https://www.google.com/search?q={q}+review+teste+(tecnoblog+OR+tecmundo+OR+canaltech+OR+rtings)' },
];
