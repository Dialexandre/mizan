---
description: Revisita as ofertas de uma pesquisa salva, atualiza preços e guarda o histórico
argument-hint: <id ou arquivo da pesquisa | "todas">
---

Pesquisa a atualizar: **$ARGUMENTS** (se for "todas", faça para cada arquivo em `pesquisas/`).

Siga as regras de ouro do `CLAUDE.md`. Para cada produto da pesquisa:

1. Abra todas as `ofertas[].url` de uma vez com `node scripts/pagina.mjs <url> <url> ...` (Chrome real;
   devolve preço, vendedor, nota e imagem extraídos). Atualize `preco`, `precoParcelado`,
   `parcelas`, `frete`, `vendedor` e `verificadoEm` = hoje. Se a oferta sumiu ou mudou de modelo,
   `preco: null` e `observacao` dizendo o que aconteceu.
2. Procure rapidamente 1–2 lojas novas com preço melhor (Mercado Livre, Amazon.com.br, Magalu, KaBuM!,
   Casas Bahia, Zoom/Google Shopping) e adicione se forem do mesmo modelo e vendedor confiável.
3. Acrescente ao `historicoPrecos` uma entrada `{ "data": hoje, "menor": <menor preço>, "loja": ... }`
   (não apague as antigas).
4. Se o preço mudou a nota do critério de preço, recalcule essas notas. Se a recomendação mudar por causa
   do preço, atualize `resumo`/`recomendacao` e diga isso explicitamente.

Depois: `node scripts/build.mjs`, commit (`precos: <titulo> <data>`) e push.
No chat: tabela antes × depois por produto, e se agora é uma boa hora para comprar.
