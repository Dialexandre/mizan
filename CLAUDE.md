# Mizan (ميزان) — pese antes de comprar — instruções para o Claude

Este repositório é uma central de pesquisa de compras **com foco no Brasil**. Cada pesquisa vira um
arquivo JSON em `pesquisas/`, e a interface em `docs/` (abre direto no navegador ou pelo GitHub Pages)
mostra veredito, preços por loja, ranking ponderado, especificações, opiniões e checklist de compra.

Sempre responder em **português do Brasil**.

## Comandos

- `/pesquisar <o que você quer>` — pesquisa profunda nova (ver `.claude/commands/pesquisar.md`).
- `/atualizar-precos <arquivo ou id>` — revisita as ofertas de uma pesquisa e guarda o histórico.
- `npm start` / `iniciar-mizan.cmd` — servidor local com a **busca ao vivo** (`scripts/servidor.mjs`). Lojas em
  `scripts/lojas-ao-vivo.mjs` (Chrome, VTEX, Shopify); categorias e roteamento em `scripts/categorias.mjs`.
  Loja nova VTEX/Shopify = uma linha na lista certa (teste antes a API pública).
  Extratores por loja em `scripts/lojas-ao-vivo.mjs`; teste no terminal com
  `node scripts/testar-busca.mjs "termo"`. Se uma loja mudar o site e parar de trazer itens, é ali que se corrige.
  Para achar candidatos no `/pesquisar`, a busca ao vivo é um bom ponto de partida:
  `curl -N "http://localhost:5180/api/buscar?q=termo"` (se o servidor estiver ligado).
- `node scripts/pagina.mjs <url> [...]` — abre páginas de loja no Chrome real e extrai preço, imagem,
  nota, avaliações e vendedor (Amazon, Mercado Livre e Magalu bloqueiam WebFetch). Primeira vez: `npm install`.
- `node scripts/build.mjs` — valida todos os JSON e regenera `docs/dados.js`. **Rodar sempre** depois de
  criar ou editar uma pesquisa; o build falha se o JSON estiver fora do formato.

## Regras de ouro (não negociáveis)

1. **Nunca inventar preço, nota, número de avaliações, especificação ou URL.** Se não deu para
   verificar, o campo fica `null` e isso aparece como "não verificado" na interface.
2. **Link de oferta aponta para a página do produto**, não para uma busca — e é a mesma versão/modelo
   comparado (cor, memória, voltagem). Se só achou busca, use `null` em `preco` e coloque a observação.
3. **Preço com data.** Todo preço leva `verificadoEm` (AAAA-MM-DD). Preço muda todo dia.
4. **Preferência Brasil:** lojas que entregam no Brasil com nota fiscal, garantia nacional e assistência
   técnica aqui. Importado (AliExpress, Shopee internacional) só entra marcado com alerta de taxa/garantia.
5. **Más notícias aparecem.** Reclamações recorrentes, defeitos conhecidos, loja com Reclame Aqui ruim,
   modelo antigo com nome parecido — tudo vai em `alertas`/`contras`, nunca escondido.
6. Imagens: URL direta de imagem (https, `.jpg/.png/.webp` ou CDN da loja/fabricante). Sem imagem
   confiável → `null`.

## Formato do arquivo (`pesquisas/AAAA-MM-DD-slug.json`)

```jsonc
{
  "id": "2026-11-28-fone-anc-ate-1000",      // = nome do arquivo sem .json
  "titulo": "Fone Bluetooth com cancelamento de ruído até R$ 1.000",
  "pedido": "texto original do pedido",
  "data": "2026-11-28",
  "categoria": "Áudio",
  "contexto": { "orcamento": "até R$ 1.000", "uso": "ônibus e home office", "restricoes": ["iPhone"] },
  "resumo": "Veredito em 2–4 frases: o que comprar e por quê (resposta primeiro).",
  "recomendacao": {
    "melhorGeral":    { "produto": "id-do-produto", "motivo": "..." },
    "custoBeneficio": { "produto": "id-do-produto", "motivo": "..." },
    "premium":        { "produto": "id-do-produto", "motivo": "..." }   // opcional / pode ser null
  },
  "criterios": [ { "id": "anc", "nome": "Cancelamento de ruído", "peso": 3 } ],   // peso 1–5
  "produtos": [
    {
      "id": "sony-wh-ch720n",
      "nome": "Sony WH-CH720N",
      "marca": "Sony",
      "modelo": "WH-CH720N",
      "imagem": "https://...jpg",
      "paginaOficial": "https://...",
      "resumo": "uma frase",
      "notas": { "anc": 7.5 },                 // 0–10 por critério (todas as chaves de criterios)
      "justificativaNotas": { "anc": "..." },  // opcional
      "especificacoes": { "Bateria": "35 h", "Peso": "192 g" },   // mesmas chaves em todos os produtos
      "ofertas": [
        {
          "loja": "Amazon.com.br",
          "preco": 699.9,                       // à vista / Pix (número) ou null
          "precoParcelado": 749.9,              // opcional
          "parcelas": "10x sem juros",          // opcional
          "frete": "Grátis Prime",              // opcional
          "vendedor": "Amazon",                 // quem vende de fato
          "lojaOficial": true,
          "url": "https://www.amazon.com.br/dp/...",
          "verificadoEm": "2026-11-28",
          "observacao": "opcional"
        }
      ],
      "historicoPrecos": [ { "data": "2026-11-28", "menor": 699.9, "loja": "Amazon.com.br" } ],
      "referenciaPreco": "Zoom: menor preço 90 dias R$ 649 (opcional)",
      "opinioes": {
        "nota": 4.6, "escala": 5, "avaliacoes": 3120,
        "fontes": ["Amazon.com.br", "Mercado Livre"],
        "resumo": "o que os compradores elogiam e criticam",
        "reviews": [ { "fonte": "Tecnoblog", "url": "https://...", "veredito": "..." } ]
      },
      "pros": ["..."],
      "contras": ["..."],
      "alertas": ["Versão importada sem garantia no Brasil em vendedores X"]
    }
  ],
  "armadilhas": ["erros comuns ao comprar esse tipo de produto"],
  "checklist": ["itens para conferir antes de clicar em comprar"],
  "fontes": [ { "titulo": "...", "url": "https://..." } ]
}
```
