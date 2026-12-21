export const QUERY_RULES={
 greeting:'^(?:(?:ola|oi|bom dia|boa tarde|boa noite|por gentileza)[,!]\\s*)+',
 courtesy:'\\b(?:por favor|por gentileza|se puder|obrigado|obrigada)\\b',
 noAds:'\\b(?:sem anuncios?|sem patrocinio|sem publicidade|without ads|no ads)\\b',
 trust:'\\b(?:de loja confiavel|em loja confiavel|loja confiavel|de vendedor confiavel|from a trusted store)\\b',
 sealed:'\\b(?:embalagem lacrad[oa]|lacrad[oa]|sealed|lacre intacto|embalagem inviolada)\\b',
 aliases:[['\\bnotbook\\b','notebook'],['\\bsansung\\b','samsung']],
 money:'(?:r\\$\\s*)?(\\d+(?:[.,]\\d{3})*(?:[.,]\\d{1,2})?)\\s*(?:reais|brl|contos?)?',
 maxPrefix:'\\b(?:ate|no maximo|up to|under)\\s*',
 minPrefix:'\\b(?:a partir de|no minimo|acima de|at least|over)\\s*',
 rangePrefix:'\\b(?:entre|between)\\s*',
 exclude:'\\b(?:sem|exceto|menos|without|excluding|nao quero)\\s+(.+?)(?=\\s+(?:com|ate|no maximo|a partir de|entre)\\b|$)',
 filler:'\\b(?:to procurando|tou procurando|gostaria de comprar|gostaria de|queria comprar|queria|para dar de presente|pra dar de presente|para presente|pra presente|eu quero|quero|comprar|estou procurando|procuro|preciso de|me mostre|busco|um|uma|por favor|i want to|i want|buy|looking for|show me|please)\\b',
 cheapest:'\\b(?:mais barato|mais barata|menor preco|barato|barata|cheapest|lowest price)\\b',
 best:'\\b(?:melhor|melhores|best)\\b',
 newCondition:'\\b(?:novo|nova|novos|novas|lacrado|lacrada|new|sealed)\\b',
 usedCondition:'\\b(?:usado|usada|usados|usadas|seminovo|seminova|recondicionado|recondicionada|refurbished|used|como novo)\\b',
 anyCondition:'\\b(?:novo ou usado|novos ou usados|new or used)\\b'
};
