// Shared catalogue rules. Android constants are generated from this exact source.
export const PRODUCT_RULES={
 replacements:[
  ['\\b(capa|capinha|pelicula|case|carregador|refil)([0-9])','$1 $2'],
  ['\\b(ultra|plus|pro|max|fe)([0-9])','$1 $2'],
  ['(\\d)[,.](\\d)','$1p$2'],
  ['\\bdavinis\\b','davines'],
  ['\\b(smartphones?|celulares?|cellphones?|mobile phone|phones?)\\b','celular'],
  ['\\b(capinhas?|capas?|cases?|covers?|phone cover)\\b','capa'],
  ['\\b(peliculas?|screen protector)\\b','pelicula'],
  ['\\b(chargers?)\\b','carregador'],
  ['\\b(headphones?|headsets?|fones? de ouvido|earbuds?)\\b','fone'],
  ['\\b(air fryer|fritadeira eletrica)\\b','airfryer'],
  ['([0-9])pro\\s*max\\b','$1 pro max'],
  ['\\bgalaxy([samf]\\d{1,3})','galaxy $1'],
  ['\\b(pro)\\s*(max)\\b','$1 $2'],
  ['\\b(iphone)\\s*(\\d{1,2})(pro|max|plus)\\b','$1 $2 $3'],
  ['\\b(iphone|galaxy|redmi|poco)(\\d)','$1 $2'],
  ['\\b([samfg])\\s+(\\d{1,3})\\b','$1$2'],
  ['\\b([samfg]\\d{1,3})(ultra|plus|fe)\\b','$1 $2'],
  ['\\b([a-z]\\d{1,3})\\s*\\+','$1 plus'],
  ['(\\d)\\s+(gb|tb|ml|kg|mah|hz|w|v|l|g)\\b','$1$2']
 ],
 bundle:'\\b(kit|combo|conjunto)\\b',
 stop:'^(de|da|do|das|dos|para|pra|com|e|o|a|os|as|em|no|na|um|uma|the|and|for|with|of)$',
 accessories:[
  ['guide','\\b(manual|guia|livro|curso|apostila|ebook)\\b'],
  ['case','\\b(capa|cover|bumper|skin|carcaca|estojo)\\b'],
  ['screen','\\b(pelicula|protetor de tela)\\b'],
  ['charger','\\b(carregador|fonte de alimentacao)\\b'],
  ['cable','\\b(cabo|cable|adaptador)\\b'],
  ['stand','\\b(suporte|holder)\\b'],
  ['strap','\\b(pulseira|strap|alca)\\b'],
  ['refill','\\b(refil|refill)\\b'],
  ['part','^(kit )?(tela|display|bateria|lente|conector|placa|flex|touch)\\b|\\b(peca de reposicao|pecas de reposicao|reposicao|ear pads|earpads|almofada|espuma|ponteiras)\\b']
 ],
 genericTokens:{phone:['celular'],headphones:['fone'],laptop:['notebook','laptop'],tablet:['tablet'],watch:['smartwatch']},
 kinds:[
  ['toy','\\b(brinquedo|miniatura|replica|dummy|maquete)\\b'],
  ['laptop','\\b(notebook|laptop|galaxy book|macbook)\\b'],
  ['speaker','\\b(caixa de som|caixa som|soundbar|speaker)\\b'],
  ['headphones','\\b(fone|buds[0-9]*|airpods?)\\b'],
  ['tablet','\\b(tablet|ipad|galaxy tab)\\b'],
  ['watch','\\b(smartwatch|galaxy watch|apple watch|relogio inteligente)\\b'],
  ['phone','\\b(celular|galaxy|iphone|redmi|poco|pixel|moto g[0-9]*)\\b']
 ],
 phoneEvidence:'\\b(celular|iphone|redmi|poco|pixel|moto g[0-9]*|galaxy ([samf][0-9]{1,3}|z (fold|flip)|note))\\b',
 model:'\\b([samfg][0-9]{1,3}|iphone [0-9]{1,2}|pixel [0-9]{1,2}|redmi (note )?[0-9]{1,2}|poco [a-z][0-9]{1,2})\\b',
 variants:['ultra','plus','pro','max','fe','lite','mini','edge'],
 used:'\\b(usado|usada|recondicionado|recondicionada|seminovo|seminova|refurbished|vitrine)\\b',
 compatibility:'\\b(compativel|compatible|para|for)\\b'
};
