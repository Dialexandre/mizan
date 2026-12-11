# Evolução para inteligência de comparação e confiança

## Estado real do 0.6.0

O motor atual é uma base de regras explicável, não um modelo de machine learning treinado. Compara atributos que a fonte declarou e se abstém de afirmar equivalência de desempenho. Ausência de comentário, selo ou reclamação não vira evidência positiva. Não há nota universal de confiança ou probabilidade de atraso calculada sem dados.

Implementado: comparação lado a lado de até 3 ofertas, separação de vendedores do mesmo marketplace, GTIN com verificação de dígito, conflitos de atributos, custo por100ml quando defensável, busca de candidatos de outras marcas/modelos, atributos ausentes explícitos e painel de evidências. Comentários VTEX são consultados sob demanda por produto, somente quando o endpoint público responde; não são atribuídos automaticamente ao vendedor específico. Temas de comentários são triagem textual simples, não análise ML validada.

## Dados e avaliação antes de treinar

1. Contratar/autorizar fontes de catálogo, especificações, reviews e reputação. Registrar produto/SKU/GTIN, marketplace, sellerId e entidade jurídica/CNPJ quando confirmado. O sellerId só é único no contexto da plataforma.
2. Formar pares revisados em três grupos distintos: mesmo produto, candidato funcional e não comparável. Não usar proximidade de preço ou cliques como prova de equivalência. Verificar variantes, acessórios, bundles, condição, aplicabilidade e testes de desempenho.
3. Separar conjuntos de desenvolvimento e teste por família de produto/tempo, evitando vazamento de títulos quase iguais. Incluir exemplos adversariais e negativos difíceis (capas de Galaxy, refis, versões FE/Ultra, produtos veterinários e kits).
4. Avaliar precisão dos candidatos, abstenção/cobertura e erros críticos por categoria. `evaluate.mjs` é um avaliador do baseline de regras, não treinador nem evidência de performance real. Exige rótulos marcados como revisados. Exemplo: `node mobile/intelligence/evaluate.mjs caminho/pares-revisados.jsonl`.
5. Treinar e comparar recuperação semântica (bi-encoder) e reranqueador de pares (cross-encoder), preservando máscaras determinísticas de compatibilidade e identidade. Somente implantar se vencer o baseline nos dados reais e no conjunto retido. Recursos/latência do servidor e licença do modelo precisam de definição.
6. Para comparar desempenho, vincular benchmark/protocolo/unidade/versão do teste à variante correta. RAM, bateria, FPS, potência e preço sozinhos não comprovam performance equivalente.

## Feedback local

A tela de comparação aceita avaliação opcional e explícita, guarda apenas os produtos/atributos normalizados e o rótulo no aparelho (máximo200 registros), sem CEP, vendedor ou textos de comentários. Não envia automaticamente. Os rótulos têm `reviewed:false`; opinião de usuário não é tratada como verdade técnica. O botão de apagar remove esses registros. Treinamento/sincronização futura exigem consentimento e revisão separados.

## Confiança: contratos de evidência

Separar produto, vendedor, plataforma e entrega. Uma nota do produto não é nota do vendedor. Consulta RA deve resolver a entidade jurídica, não apenas nomes parecidos. Evidência externa precisa de fonte autorizada, vínculo de identidade, período, data e validade. A estrutura atual aceita evidência de vendedor vinculada à entidade e recente (30dias), mas nenhum provedor RA/ML está conectado.

RA Data Hub é distinto de conta comum ou API de atendimento/HugMe. Usuário esclareceu que ainda precisa criar acesso. Nenhum cadastro foi enviado, nenhuma chave foi coletada e nenhum scraping de reclamações foi implementado. Não colocar credenciais no APK. MercadoLivre exige aplicação/OAuth e permissões para dados específicos.

Uma futura análise de entregas precisa de eventos atribuídos ao mesmo vendedor, janela temporal e denominador de pedidos. Menções de atraso numa amostra de comentários não são uma taxa de atraso. Uma futura classificação de opiniões deve tratar negação, contexto, ambiguidade e incerteza; não declarar fraude a partir de texto isolado.

## Referências oficiais

- https://dados.reclameaqui.com.br/
- https://ra-api.hugme.com.br/
- https://developers.mercadolivre.com.br/pt_br/api-docs-pt-br/reputacao-de-vendedores
- https://developers.mercadolivre.com.br/pt_br/publicacao-de-produtos/opinioes-sobre-um-produto
- https://developers.vtex.com/docs/api-reference/reviews-and-ratings-api
- https://github.com/vtex/openapi-schemas/blob/master/VTEX%20-%20Reviews%20and%20Ratings%20API.json

## Pendências externas

Acesso a RA Data Hub e resolução de identidade; MercadoLivre autorizado; fontes de benchmarks; backend de evidências com cache e segredo seguro; base rotulada revisada, treinamento, avaliação/calibração e monitoramento. Sem esses passos, não anunciar ML treinado, reputação consultada ou equivalência comprovada.

## Treinador offline implementado no 0.7.0

`node mobile/intelligence/train.mjs pares-revisados.jsonl pasta-de-saida` treina regressão logística para relevância de pares (não desempenho físico nem confiabilidade). Exige no mínimo 500 pares revisados, 25 famílias e cobertura das duas classes. Recusa identidade de produto em famílias diferentes e pares duplicados. Divide por família, separando treino, calibração do limiar e teste; produz pesos, hash do conjunto, precisão/recall e matriz de confusão. O artefato não inclui títulos, vendedores ou comentários. Gate conservador de precisão de 98% e amostra mínima nas previsões positivas; mesmo aprovando, `productionEnabled:false` exige revisão externa e testes adicionais.

Não executamos treinamento de produção: ainda não há conjunto real revisado. O treinamento com dados sintéticos nos testes valida apenas o algoritmo e suas barreiras, não qualidade de um modelo comercial. O ranking do APK continua com regras explicáveis. Nenhum arquivo de modelo foi gerado ou instalado como se fosse validado. A separação por família depende da qualidade da anotação humana; não substitui auditoria do conjunto.
