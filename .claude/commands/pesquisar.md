---
description: Pesquisa profunda de produto no Brasil — candidatos, preços por loja, especificações, opiniões, imagens e veredito
argument-hint: <o que você quer comprar, orçamento, uso>
---

Pedido do usuário: **$ARGUMENTS**

Você vai fazer uma pesquisa de compra profunda, com foco no Brasil, e salvar o resultado no formato
descrito em `CLAUDE.md`. Responda e escreva tudo em português do Brasil. Siga as regras de ouro do
`CLAUDE.md` — principalmente: **nada de preço, nota ou URL inventada**.

## 1. Entender o pedido (1 minuto)
- Identifique: tipo de produto, orçamento, uso principal, restrições (voltagem 110/220, compatibilidade,
  tamanho, marca preferida/evitada).
- Se o pedido for um produto específico ("iPhone 16 128GB"), compare **onde comprar** esse produto e
  inclua 2–3 alternativas diretas que valham a comparação.
- Se faltar algo essencial e não der para assumir com bom senso, faça no máximo 2 perguntas. Senão,
  assuma, e registre a suposição em `contexto`.

## 2. Descobrir candidatos (3 a 6 produtos)
- Use WebSearch em fontes de review: brasileiras (Tecnoblog, Tecmundo, Canaltech, Olhar Digital,
  Zoom/Buscapé guias, canais de YouTube BR) e internacionais técnicas (RTINGS, GSMArena, NotebookCheck,
  Wirecutter etc., conforme a categoria).
- Mantenha só produtos **vendidos hoje no Brasil** por lojas com nota fiscal. Descarte modelo descontinuado
  sem estoque.
- Defina 4–7 `criterios` com `peso` 1–5 de acordo com o uso declarado (preço sempre é um critério:
  nota 10 = mais barato do grupo, proporcional para os outros).

## 3. Preços por loja (a parte que mais importa — faça com cuidado)
Para cada candidato, procure a página **do produto** (não da busca) em pelo menos 3 destas:
Mercado Livre, Amazon.com.br, Magalu, KaBuM!, Casas Bahia, Americanas, Fast Shop, loja oficial do
fabricante. Use WebSearch para achar as páginas e **`node scripts/pagina.mjs <url> [<url>...]`** para
abri-las: ele usa o Chrome real (Amazon, Mercado Livre e Magalu bloqueiam WebFetch) e devolve preço,
imagem, nota, nº de avaliações e vendedor já extraídos, além do texto completo em `.cache/paginas/`.
Passe várias URLs de uma vez. Se vier `bloqueado`, tente outra loja (ou peça ao usuário para rodar com
`VER=1` e resolver a verificação). Se vier `aviso` de página de busca, ache a página do produto.
WebFetch continua útil para reviews e sites de fabricante.
- Registre preço à vista/Pix, parcelado, frete, **quem vende de fato** (marketplace!), se é loja oficial,
  e `verificadoEm` = data de hoje.
- Confira que é **exatamente o mesmo modelo** (versão, memória, cor, voltagem). Variante diferente →
  observação ou descarta.
- Se a página não abriu ou o preço não apareceu: `preco: null` com `observacao` explicando. Nunca chute.
- Se achar, use Zoom/Buscapé para referência de histórico ("menor preço em 90 dias") em `referenciaPreco`.
  Preço muito abaixo do mercado em vendedor desconhecido → alerta de possível golpe.

## 4. Especificações técnicas
- Fonte primária: página oficial do fabricante. Use **as mesmas chaves** em todos os produtos
  (ex.: "Bateria", "Peso", "Garantia", "Voltagem"), com unidades. Inclua sempre "Garantia" e, quando
  fizer sentido, "Voltagem" e "Assistência técnica no Brasil".

## 5. Opiniões
- Nota e número de avaliações de compradores (Amazon / Mercado Livre / Magalu) — exatamente como na página.
- Reclame Aqui da marca (e da loja, se for pouco conhecida).
- 1–3 reviews especializados com link e veredito em uma frase.
- Resuma elogios e **reclamações recorrentes** (defeito que aparece em muitas avaliações vai para `contras`
  ou `alertas`).

## 6. Imagens
- Pegue a URL direta da imagem principal (CDN da loja ou do fabricante, https). Teste se a URL parece
  ser de imagem. Sem certeza → `null`.

## 7. Notas, veredito e checklist
- Dê notas 0–10 por critério, com `justificativaNotas` curta para as que não forem óbvias.
- `resumo`: resposta primeiro — o que comprar, por quanto e onde, em 2–4 frases.
- `recomendacao`: melhorGeral, custoBeneficio, premium (ou null). O melhorGeral deve ser o 1º do
  ranking com os pesos sugeridos; se você escolher outro, o `motivo` precisa dizer por quê (a interface
  mostra a diferença ao usuário).
- `armadilhas`: erros comuns nessa categoria (versão importada, modelo antigo com nome parecido,
  voltagem, kit sem acessório, garantia só do vendedor...).
- `checklist`: 5–8 itens para conferir na hora de pagar (vendedor, versão exata, voltagem, garantia,
  nota fiscal, frete/prazo, cupom/Pix, política de devolução de 7 dias).
- `fontes`: todas as páginas que você usou.

## 8. Salvar e publicar
1. Salve em `pesquisas/<AAAA-MM-DD>-<slug-curto>.json` (o `id` é o nome do arquivo sem `.json`).
2. Rode `node scripts/build.mjs`. Se der erro, corrija e rode de novo até passar. Leia os avisos: nota
   faltando ou produto sem preço verificado deve ser resolvido ou explicado.
3. `git add pesquisas docs/dados.js && git commit -m "pesquisa: <titulo>" && git push`.

## 9. Responder no chat
Curto: o veredito, uma tabela com produto × menor preço × loja × nota final, os 2–3 alertas mais
importantes, e o link `https://dialexandre.github.io/mizan/#/p/<id>` (o site atualiza ~1 min após o push).
