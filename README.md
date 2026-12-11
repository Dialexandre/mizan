# ⚖️ Mizan · ميزان

## Android beta · no próprio celular

A versão em [`android/`](android/README.md) pesquisa catálogos HTTPS em segundo plano no próprio aparelho, com resultados progressivos, fotos, comparação de até três ofertas e frete por CEP nas fontes compatíveis. O beta 0.11.1 inclui interface PT/EN, mascote vetorial, diretório de lojas com 32 logos locais, personalização opcional e catálogo de beleza coreana. As buscas no APK debug são gratuitas e ilimitadas. Desejos, alertas e tendências dependem das fontes e do histórico disponível; a execução completa ainda precisa de validação em aparelho real. A exploração externa de uma loja não significa integração automática ou conta conectada.

Veja [como compilar e testar](android/README.md) e a [revisão de UX e usabilidade](mobile/UX-REVIEW-0.14.0.md). Pagamentos, anúncios reais e novos países permanecem como propostas indisponíveis no beta. O motor desktop descrito abaixo continua disponível.
**Pese antes de comprar.**

*Mizan* é "balança" em árabe: cada opção pesada com justiça, sem preço nem opinião inventada.

Central pessoal de pesquisa de compras com foco no Brasil, em duas camadas:

1. **Busca ao vivo em 54 lojas:** digite e veja na hora preço, foto, nota e vendedor. O Mizan reconhece a
   categoria (beleza, farmácia, casa, pet…) e consulta as lojas certas. O mesmo produto aparece agrupado
   entre as lojas, com o menor preço em destaque.
2. **Pesquisa profunda com o Claude:** veredito, comparativo técnico, opiniões, alertas e checklist,
   salvos e publicados.

## Ligar (no seu PC)

**Ícone ⚖️ Mizan na Área de Trabalho e no menu Iniciar**: abre em janela própria e liga o servidor se precisar.
Para recriar ou remover: `scriptsiar-atalhos.ps1` (ou `-Remover`). Alternativas: `iniciar-mizan.cmd` ou `npm start` (http://localhost:5180).

A busca ao vivo roda no seu computador porque as lojas bloqueiam buscas feitas direto de sites.
O site público **https://dialexandre.github.io/mizan/** também usa a busca ao vivo quando é aberto
no mesmo PC com o Mizan ligado. Na primeira vez, o Chrome pode pedir permissão para "acessar
dispositivos da rede local": aceite. Desligado, ele mostra as pesquisas salvas e os atalhos das lojas.

## No celular, de qualquer lugar

O PC continua sendo quem busca nas lojas, porque elas bloqueiam servidores na nuvem. O celular chega até
ele pela rede privada do **Tailscale**: criptografada, nada fica exposto na internet.

1. No celular, instale o app **Tailscale** e entre com a **mesma conta** do PC.
2. Abra **http://&lt;nome-do-pc&gt;.&lt;sua-rede&gt;.ts.net**, o endereço que `tailscale serve status` mostra
   no PC, e use "Adicionar à tela inicial", que vira o app ⚖️ Mizan.

No PC, o Mizan liga sozinho ao entrar no Windows, sem janela (`scripts\autoiniciar.ps1`; para
desfazer, use `-Remover`). O PC precisa estar ligado e sem suspender. Para desligar o Mizan, use `desligar-mizan.cmd`.
A publicação na rede privada foi feita uma vez com `tailscale serve --bg --http=80 5180`; para desfazer,
use `tailscale serve --http=80 off`.

## Dois modos

- **⚡ Rápida** (padrão): três respostas diretas, **Tem? · Preço bom? · Pode comprar?**, mais a melhor
  opção com foto e o botão "Comprar". Na mesma tela aparecem as outras opções e o aviso de "subiu/caiu desde a última busca".
- **🔍 Completa**: gráfico **menor preço por loja**, mapa de **onde cada oferta cai** (com o preço típico),
  todas as ofertas agrupadas, selo de confiança, voltagem e alerta de preço suspeito.

O modo escolhido fica lembrado.

## Lojas (54 ao vivo, escolhidas pela categoria)

O Mizan reconhece a categoria pelo que você digita, seja o produto ou a marca: "protetor solar la roche" é
🧴 Beleza, "ração golden" é 🐾 Pet, "furadeira bosch" é 🔧 Ferramentas. Ele consulta as **lojas gerais
sempre** e as **especializadas da categoria**. Dá para trocar a categoria ou pedir "todas as lojas" na tela.

| Categoria | Lojas |
|---|---|
| Gerais (sempre) | Mercado Livre, Amazon, Americanas, Carrefour + comparadores **Google Shopping** e **Zoom** (trazem Magalu, Casas Bahia, Fast Shop, Ponto…) |
| 📱 Eletrônicos | KaBuM!, Pichau, Terabyte, Kalunga, iByte, Motorola, Philco, Britânia, WebContinental |
| 🔌 Eletro / 🏠 Casa | Brastemp, Consul, Arno, Oster, Britânia, Philco, Polishop, WebContinental, KaBuM!, Havan, Leroy Merlin, MadeiraMadeira |
| 🛋️ Móveis · 🔧 Ferramentas | MadeiraMadeira, Mobly, Leroy Merlin |
| 🧴 Beleza | O Boticário, Beleza na Web, Época Cosméticos, Sallve, Océane, Creamy, Polishop + farmácias |
| 💊 Saúde / farmácia | Drogasil, Droga Raia, Panvel, Pague Menos, Drogaria São Paulo, Pacheco, Venancio, Farmácias App |
| 👕 Moda · 👟 Esporte | Insider, C&A, Hering, Osklen, Nike, Centauro, Decathlon, Mizuno, Asics, Olympikus |
| 🐾 Pet | Petz, Petlove, Cobasi |
| 🧸 Infantil · 🛒 Mercado | Ri Happy, PBKids · Atacadão |

São 30 lojas lidas pela **busca pública oficial** das plataformas VTEX e Shopify, rápidas e sem abrir navegador,
e 24 pelo Chrome real. Natura, Sephora, Netshoes, Zattini, Magalu e Casas Bahia bloqueiam leitura automática;
parte delas aparece pelos comparadores.

Cada oferta recebe um selo: 🏷 Oficial (loja da marca) · ✓ Loja conhecida · Parceiro (vendedor terceiro) · ⚠ Desconhecida.
**"Só lojas confiáveis"** vem ligado por padrão.

**Comparar igual com igual:** o Mizan exige o tamanho e a especificação que você digitar (50ml ≠ 125ml,
15kg ≠ 3kg, 5L ≠ 4L, 128GB ≠ 256GB). Se você não digitar e houver embalagens misturadas, ele avisa e
mostra botões "40g · 50ml · 200ml" para refinar com um clique. Preço suspeito é medido dentro do mesmo tamanho.

## Rápido como buscador

- **1º resultado em menos de 1 s.** As 30 lojas de busca pública (VTEX e Shopify) e o modo HTML (KaBuM!, Zoom
  e Nike) respondem sem abrir navegador e entram em toda busca. Só o resto usa o Chrome.
- **Espera inteligente:** o Mizan lê cada página assim que os produtos aparecem, sem pausa fixa.
  Rastreadores, anúncios e chats das lojas são bloqueados.
- **Prazo de 12 s:** uma loja lenta não segura a busca. Ela fica marcada 🐢 e o resultado dela vai para o cache.
- **Medição:** ⏱ cronômetro em cada busca (1º resultado e tempo total). A página **Desempenho** (link no rodapé)
  mostra o tempo mediano e o sucesso de cada loja. As rápidas pegam aba antes, e as instáveis são pausadas por 30 min.
- Medido em 4 buscas: busca completa de 13–18 s caiu para **7–11 s**, com o dobro de lojas.

## Para você (barra lateral 🔔)

- **🔔 Preço caiu:** favorite (☆) uma busca e o **vigia** confere sozinho a cada 3 h, sem Chrome e com a mesma
  inteligência da tela. Avisa só quando o preço **cai**. O botão ↻ confere na hora.
- **⭐ Monitorados · 🔥 Descontos das suas buscas · ✨ Talvez você goste · 🕘 Recentes · 🏠 Mais buscados na casa**
  ("casa" = buscas feitas no Mizan pelo PC e pelos celulares da sua rede Tailscale. O Mizan **não** monitora a internet da casa).
- No celular, a barra vira uma gaveta aberta pelo 🔔, que mostra a contagem de alertas novos.

## 🔀 Comparar com outras marcas

Em qualquer busca já feita (botão **🔀 Outras marcas** no histórico, ou **Comparar com outras marcas** no resultado):

1. Descobre o **nicho** do produto ("fone jbl tune 520bt" → *fone bluetooth*, "squishmallow" → *pelúcia*,
   "t rex 3 pro" → *smartwatch*, "iphone 16" → *celular*).
2. Busca **outras marcas** nesse nicho, na **mesma faixa de preço** (−45% a +70%), só em lojas confiáveis,
   da **mesma categoria** ("casaco de pelúcia" não conta como pelúcia) e **sem acessórios** (capa, película, cabo…).
3. Escolhe a melhor oferta de cada marca (nota × número de avaliações, perto do seu preço).
4. Mostra o comparativo: 💰 mais barato · ⭐ mais bem avaliado · 🧰 mais recursos, cartões lado a lado com diferença de
   preço, gráfico e **tabela de diferenças técnicas** (ANC, Bluetooth, bateria, tipo, capacidade, potência, voltagem,
   armazenamento, RAM, tela, processador, FPS, tamanho…) **lidas dos próprios anúncios**. "—" = o anúncio não informa.
5. **⚖️ Comparar ao vivo** roda todos lado a lado em todas as lojas.

Exemplo real: air fryer Mondial 5 L (R$ 251,75) → **Philco 4 L R$ 197,09, ★4,8 com 898 avaliações**, Oster 6 L,
Philips Walita 6,2 L, Elgin 12 L, cada um com capacidade e voltagem na tabela.

## 🌐 Português · English · Español

Seletor **PT · EN · ES** no topo: a interface inteira muda de idioma (nomes de produtos e marcas ficam como estão).
Em EN/ES dá para **buscar no seu idioma**: "freidora de aire philco" → *air fryer philco*, "audifonos inalambricos sony"
→ *fone de ouvido sem fio sony*, "running shoes nike" → *tenis de corrida nike*. O Mizan mostra como buscou.

## Corretor

Errou o nome? "squishmallow aquisolote" → **"você quis dizer: squishmallow axolote"**. Funciona ao digitar e quando
a busca não acha nada. Outros exemplos: geladera → geladeira, neutrojena → neutrogena.

## Assistente e histórico

- Enquanto você digita: sugestões com **correção de erro** (✏️ "geladera brastem" → geladeira brastemp),
  **autocompletar de modelo** (🔎 "jbl tun 780" → jbl tune 780nc) e as suas buscas anteriores (🕘).
  Use ↑ ↓ Enter, ou Tab para aceitar a sugestão.
- **Suas buscas** na tela inicial: foto, menor preço, loja, ★ favoritos e "▼ caiu / ▲ subiu desde…".
  Fica salvo no PC (`dados/historico.json`, fora do GitHub) e aparece também no celular.

## Como buscar

| Você digita | O que acontece |
|---|---|
| `jbl tune 780nc` | **Mesmo produto em todas as lojas**: ofertas agrupadas, menor preço, preço típico, economia, alerta de preço suspeito |
| `jbl tune 780nc, soundcore space one, sony wh-ch720n` | **Similares lado a lado**: tabela com o melhor preço, a loja e a nota de cada um |
| `mouse logitech g305 + teclado k380 + webcam c920` | **Combinação**: total mais barato entre lojas e melhor total **numa loja só** (um frete). Clique em "Usar" para trocar um item |

Dicas: marca + modelo dá o melhor resultado. "Só o que bate com a busca" esconde acessórios e
modelos parecidos. Anúncios **patrocinados** vêm marcados. Preço muito abaixo da média gera alerta,
pois pode ser golpe, produto usado ou falsificação.

**Mercado Livre bloqueando?** Entre **uma vez** na sua conta dentro do Chrome do Mizan: dois cliques em
`entrar-mercadolivre.cmd`, ou o botão "👤 entrar com minha conta" que aparece na busca. O login fica
guardado no perfil do Mizan (`.cache/chrome-perfil`, que nunca vai para o GitHub), e as buscas passam a
sair como você logado (o chip mostra 👤). Se ainda pedir "não sou robô", use o outro botão: a janela
vem para a frente e você resolve.
**Magalu e Casas Bahia** bloqueiam qualquer busca automática, por isso aparecem só como atalho.

## Pesquisa profunda (Claude Code nesta pasta)

```
/pesquisar air fryer 5 litros até R$ 500, para família de 4
/pesquisar notebook para programar e jogar leve, até R$ 5.000
/atualizar-precos <id>      (antes de comprar)
```

O Claude lê reviews, abre as páginas das lojas (`scripts/pagina.mjs`), anota preço, vendedor,
frete, especificações oficiais e opiniões, salva em `pesquisas/` e publica no site.

## Instalação (uma vez)

Precisa de Node 18+ e do Google Chrome.

```
git clone https://github.com/Dialexandre/mizan.git
cd mizan
npm install
```

## Estrutura

```
iniciar-mizan.cmd           liga tudo com dois cliques (ou só abre, se já estiver ligado)
desligar-mizan.cmd          desliga o servidor e o Chrome dele
entrar-mercadolivre.cmd     entra na sua conta do ML no Chrome do Mizan (uma vez)
scripts/autoiniciar.ps1     liga o Mizan sozinho ao entrar no Windows (-Remover desfaz)
scripts/servidor.mjs        servidor local: interface + busca ao vivo (/api/buscar, /api/verificar)
scripts/lojas-ao-vivo.mjs   como ler cada loja (Mercado Livre, Amazon, KaBuM!, Americanas)
scripts/testar-busca.mjs    testa as lojas no terminal: npm run testar-busca -- "termo"
scripts/pagina.mjs          abre uma página de produto no Chrome real e extrai os dados
scripts/build.mjs           valida as pesquisas e gera docs/dados.js
docs/                       interface (app.js, ao-vivo.js, style.css, lojas.js, dados.js)
pesquisas/                  um JSON por pesquisa profunda
.claude/commands/           /pesquisar e /atualizar-precos
```

Regra principal: **nada inventado**. Preço, nota e link não verificados aparecem como
"não verificado". Preço sempre tem data. Confira na loja antes de pagar.
