# ⚖️ Mizan · ميزان
**Pese antes de comprar.**

*Mizan* é "balança" em árabe: cada opção pesada com justiça, sem preço nem opinião inventada.

Central pessoal de pesquisa de compras, com foco no Brasil: pergunte por qualquer produto e receba
**veredito, preços por loja (com data), ranking ajustável, comparativo técnico, opiniões de compradores,
imagens, alertas e checklist** antes de comprar.

**🌐 Abrir: https://dialexandre.github.io/mizan/**

## Como usar

**Pesquisar algo novo** — abra o Claude Code nesta pasta e digite:

```
/pesquisar air fryer 5 litros até R$ 500, para família de 4
/pesquisar notebook para programar e jogar leve, até R$ 5.000
/pesquisar iPhone 16 128GB — onde está mais barato?
```

O Claude busca reviews, abre as páginas das lojas brasileiras, anota preço à vista/parcelado,
vendedor, frete, especificações oficiais, notas de compradores e Reclame Aqui, salva em
`pesquisas/` e atualiza a interface.

**Atualizar preços** antes de comprar: `/atualizar-precos <id>` (ou `todas`).

**Ver as pesquisas** — abra `docs/index.html` no navegador (funciona sem servidor), ou o
GitHub Pages do repositório se estiver ativo. Na interface:

- Busca no topo: procura nas pesquisas salvas e mostra atalhos para Mercado Livre, Amazon, Magalu,
  KaBuM!, Zoom, Buscapé, Google Shopping, Reclame Aqui, YouTube…, além do comando pronto para copiar.
- Em cada pesquisa: veredito → preços por loja (menor em verde) → ranking com **pesos que você ajusta**
  → especificações (com "mostrar só diferenças") → prós, contras, opiniões e alertas → checklist de compra.

## Instalação (uma vez)

Precisa de Node 18+ e Google Chrome instalado.

```
git clone https://github.com/Dialexandre/mizan.git
cd mizan
npm install
```

## Estrutura

```
pesquisas/           um JSON por pesquisa (fonte de verdade)
docs/                interface (index.html, app.js, style.css, lojas.js, dados.js gerado)
scripts/build.mjs    valida os JSON e gera docs/dados.js
scripts/pagina.mjs   abre páginas de loja no Chrome real e extrai preço/nota/vendedor/imagem
scripts/servir.mjs   servidor local opcional (http://localhost:5180)
.claude/commands/    /pesquisar e /atualizar-precos
CLAUDE.md            método e formato dos dados
```

Regra principal: **nada inventado**. Preço, nota e link que não foram verificados aparecem como
"não verificado". Preço sempre tem data — confira na loja antes de pagar.
