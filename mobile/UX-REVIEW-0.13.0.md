# Mizan 0.13.0-beta — cobertura e comparação de compra

11/12/2026, horário de Brasília. Base do trabalho: 3e98d87 (0.12.0).

## Problemas reproduzidos e correções

- A consulta Android Galaxy exigia a palavra Android em todos os títulos. Android agora indica plataforma e não um texto obrigatório, mantendo exclusão de iPhone, tablets e acessórios.
- Galaxy amplo recuperava luminárias, perfumes, tablets e capas antes dos celulares. A consulta enviada ao catálogo usa o tipo de produto; há uma tentativa semântica alternativa limitada, sem relaxar o filtro de identidade do produto.
- Categorias cortavam a lista de lojas: agora apenas priorizam a execução. Todos os 33 catálogos integrados entram na consulta; respostas chegam progressivamente, em até 6 tarefas simultâneas. O prazo global de 35 s encerra como parcial quando alguma fonte não responde. Não é garantia de tempo ou cobertura total da web.
- Trocafone integrado pelo catálogo público real, com SKU, preço, vendedor e condição dessa variante. O link conserva skuId. A condição excelente é declarada na fonte e não certificada pelo Mizan.
- Comparação na mesma tela: menor preço anunciado, menor usado excelente declarado e opção com mais informações. Modelos/estados distintos não viram uma comparação de desempenho ou qualidade comprovada. Filtro de condição distingue novo declarado, usado, usado excelente e não informado.
- Disponibilidade das fontes aparece separada de estoque: erro de catálogo não vira produto inexistente. Lojas só acessíveis pelo site continuam identificadas como externas, sem conexão inventada.
- Desejos: métricas em linhas próprias, título com mais espaço, metadados separados e ações empilhadas; sem texto espremido em colunas pequenas.

## Validação

67 testes passaram, sem skips, incluindo 110 casos de intenção em Java/JavaScript e teste da condição vinculada ao SKU. 16 fluxos de revisão automatizada passaram com dados sintéticos e ponte Android simulada.

Consulta real executou o próprio Java DirectStores, no computador, com utilitários Android simulados. Android Galaxy retornou 14 ofertas na WebContinental e 13 na Trocafone; a iByte respondeu sem oferta compatível. Resultado observado nesta execução, sujeito a estoque e disponibilidade futuros. Detalhes em Mizan-0.13.0-consultas-reais.json. Isso não é teste de rede ou instalação em aparelho Android físico.

## Limites importantes

58 lojas no registro, 33 com adaptadores de catálogo; as demais e os atalhos externos não foram convertidos em integrações. Reclame AQUI e plataformas que dependem de contrato/credenciais permanecem sem reputação conectada. Não houve bypass de bloqueio HTTP ou desafio de acesso. Não houve treinamento de modelo de produção, inspeção do aparelho usado, auditoria de vendedor ou publicação na Play Store. Buscas continuam gratuitas nesta beta.

## Reprodução

npm ci; node mobile/setup-test-deps.mjs; npm test; npm run review:ux. A verificação pública opcional é node mobile/review-native-live.mjs; requer JDK e acesso aos catálogos, sem credenciais.
