# Mizan 0.13.1-beta — condição visível e médias separadas

11/12/2026. Base: 0e17739, versão 0.13.0.

O filtro de condição estava dentro do painel fechado de refinamentos. Agora Todos, Novos e Usados são botões visíveis, acompanhados da contagem de ofertas. Não informada fica em uma linha própria. O filtro avançado de usados excelentes continua disponível e sincronizado com os botões.

A tela mostra média aritmética e tamanho da amostra de anúncios novos e usados, em reais. Usados inclui recondicionados. As médias respeitam os demais filtros, sem desaparecer quando a pessoa escolhe apenas uma condição. Não incluem frete, não representam preço médio de mercado e podem incluir modelos diferentes. Não há cálculo inventado de economia entre modelos ou estados diferentes.

Ofertas sem condição declarada ficam fora de ambas as médias. Se não há novos declarados, a tela explica que as ofertas sem informação continuam no filtro próprio. Nenhum item vira novo por ausência da palavra usado. Como novo é tratado como usado.

Validação: 70 testes, sem falhas ou skips; 17 fluxos de revisão de interface, com dados sintéticos e ponte Android simulada. Botões acessíveis sem abrir filtros avançados; seleção de novos/usados/não informada/todos; médias independentes da seleção; sem rolagem horizontal em 320/360/390px. Não houve validação em celular físico nesta execução.

Busca nos catálogos e integrações da 0.13.0 preservadas. Estado é declaração da fonte, não inspeção ou certificação do Mizan. Buscas continuam gratuitas.
