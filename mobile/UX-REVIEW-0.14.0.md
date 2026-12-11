# Mizan 0.14.0-beta — catálogo de produtos, preço normal e variedade

11/12/2026. Base: b4fab5c (0.13.1).

## Busca

Preço normal não depende de promoção. O catálogo agora também pode informar uma variante sem oferta de compra ativa: preço regular disponível, preço de referência sem compra disponível, ou preço não informado. Referência não vira preço atual, ausência não vira zero, e itens sem preço de compra não entram nas médias ou na cotação de frete. VTEX e Shopify implementam essa distinção; adaptadores HTML continuam sujeitos ao que seus catálogos publicam.

A ordem ampla por Galaxy deixava modelos baratos antigos dominarem os primeiros lugares. Agora apresenta variedade por modelo, ordenando gerações apenas dentro da própria família; não afirma data de lançamento, condição nova ou qualidade superior. Há filtro de modelo com valores encontrados nos anúncios. O corte global dos 60 primeiros itens foi removido antes dos filtros; a interface renderiza 24 produtos e permite Mostrar mais. A busca ampla por celular verifica até duas páginas, com limites por fonte e prazo global preservado.

Novos, usados/recondicionados e condição não informada permanecem separados. Modelo recente não é sinônimo de produto novo. Médias são da amostra recebida após os filtros, excluem frete, preços apenas de referência e ausência de preço, e podem incluir modelos diferentes. Escolher um modelo ajuda a restringir a comparação, mas não certifica variantes ou estado.

## Desejos

Título da página: Seus desejos. Frase: Seus produtos salvos para acompanhar preços. Título de adicionar: Adicionar produto. Estado vazio: Nenhum produto salvo ainda. Cabeçalho da seção no início ocupa linha própria; link Ver todos fica abaixo. Títulos têm espaçamento normal e não competem com a ilustração do estado vazio.

## Validação

75 testes passaram, sem falhas ou skips. 19 fluxos de revisão automatizada passaram, com dados sintéticos e ponte Android simulada. Cobrem catálogo sem promoção, preço de referência, ausência de preço sem R$ 0,00, filtro de condição, lista de mais de 24 produtos, médias e título de Desejos.

A consulta pública real executou o Java DirectStores com utilitários Android simulados no computador e ordenação real da interface. Android Galaxy retornou 78 registros: 6 com preço regular sem desconto, 36 com desconto de referência da loja, 28 apenas com preço de referência e 8 sem preço. Modelos observados nos primeiros resultados incluíram Galaxy A57 e Galaxy S26 FE, conforme nomes publicados nas fontes; isso não certifica o anúncio ou a geração. Dados pontuais em Mizan-0.14.0-consultas-reais.json, sujeitos a alterações.

## Limites

Não houve teste em celular físico ou estudo com usuários nesta execução. Não há garantia de resultado para qualquer consulta ou de cobertura da web inteira. Lojas sem catálogo público integrado e reputação externa continuam com os limites informados na 0.13.0. Não houve treinamento de modelo de produção, inspeção de usados ou publicação na Play Store. Buscas continuam gratuitas.
