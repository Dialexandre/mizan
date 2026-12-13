# Mizan 0.16.0-beta — busca inteligente: "era isto ou isto?"

**Pergunta quando a busca é ambígua.** Quando as ofertas que chegaram se dividem em grupos realmente diferentes, o Mizan pergunta qual deles você procura. A ordem é: tipo de produto, para quem (cão ou gato, masculino ou feminino, infantil), marca, modelo ("JBL Tune 520BT, 720BT ou 770NC?") e tamanho ("280 ml ou 250 ml?"). Cada opção mostra quantas ofertas tem, a faixa de preço e uma foto. Escolher filtra na hora; "Buscar mais deste" refaz a busca nas lojas só daquele grupo; "Ver tudo" desfaz. A pergunta só aparece quando a divisão existe nos resultados: dois grupos ou mais, cobrindo boa parte das ofertas. Nada é inventado.

**"Entendi: Celular. Era isso?"** Nomes de linha como galaxy, redmi e pixel são lidos como celular. Agora o app oferece na hora Relógio, Tablet, Fone e Notebook da mesma linha.

**"Você quis dizer…?"** Uma busca sem resultado com erro de digitação ("protetor solr", "furadera") sugere a grafia certa a partir dos termos das categorias.

**Alerta de preço fora do padrão.** Uma oferta nova que custa menos da metade do preço típico do mesmo modelo e tamanho, entre pelo menos 4 ofertas, ganha um aviso para conferir vendedor, modelo, tamanho e originalidade. O alerta não compara produtos diferentes e não marca loja oficial da marca. Em buscas reais, a regra anterior marcava errado o Mizuno Goya na loja oficial e fones baratos em "fone bluetooth"; a regra atual não marca nenhum dos dois.

**Mais lojas.** 21 lojas novas pela API pública VTEX: Davines (antes pelo navegador), Dermage, Extrafarma, Drogaleste, Max Titanium, Probiótica, Nutrify, Casa&Vídeo, Le Biscuit, Mondial, Quero-Quero, Telhanorte, Obabox, FARM Rio, Animale, Kipling, Vivara, Track&Field, New Balance, Fila e Under Armour. Agora são 54 lojas por API e 24 pelo navegador. O leitor da Centauro passa a usar os dados estruturados da página: 31 produtos em vez de 4, e sem o banner "Crianças Ano Novo". O captcha do Google Shopping vira "pedem login". Drogasil, Droga Raia e Sephora recusam leitura automática (Akamai "Access Denied") e aparecem como "Recusou leitura · abrir loja", sem tentativa de burlar o bloqueio.

Ofertas lidas pelas páginas passam a ter a Conferência Mizan (domínio do link e resposta recente). Ainda não foi testado num celular real.

# Mizan 0.15.0-beta — a busca entra nas lojas

A busca do app passa a abrir as lojas que não têm catálogo público: Mercado Livre, Amazon, Americanas, Carrefour, KaBuM!, Zoom, Pichau, Terabyte, Kalunga, O Boticário, Panvel, Leroy Merlin, MadeiraMadeira, Mobly, Havan, Nike, Centauro, Decathlon, Petz e Petlove. Antes, essas 25 lojas apareciam só no diretório e nunca eram consultadas. Três navegadores internos, sem ponte de JavaScript com a página, leem a busca da própria loja com o mesmo extrator do Mizan para PC. As lojas gerais sempre entram, as especializadas só na categoria delas, e cada produto passa pelo mesmo filtro de compatibilidade das APIs. Imagens não são baixadas nessas páginas.

Quando uma loja pede login ou confirmação de robô (o Mercado Livre faz isso sem conta), ela aparece em "pedem login" com o botão Entrar na loja. A loja abre dentro do Mizan, você entra uma vez, toca em Concluído e a busca roda de novo. A sessão fica no WebView do Mizan. Prazo da busca: 45 s.

Medição em 11/12/2026, num navegador com perfil de WebView Android e perfil limpo: 19 de 25 lojas trouxeram produtos. Mercado Livre pediu confirmação; Google Shopping, Drogasil, Droga Raia, Sephora e Davines não retornaram itens. Ainda não foi testado num celular real.

# Mizan 0.14.1-beta — camelinho e texto de desejos

Frase acima, camelinho original visível e descrição abaixo, em uma coluna. Revisão em mobile/UX-REVIEW-0.14.1.md.

# Mizan 0.14.0-beta — produtos mesmo sem promoção

Catálogo distingue preço regular, referência e preço ausente; busca ampla diversifica modelos e preserva os produtos antes dos filtros. Desejos recebe título e frase simples, com cabeçalho em linha própria. Revisão em mobile/UX-REVIEW-0.14.0.md.

# Mizan 0.13.1-beta — novos, usados e médias

Filtros de condição visíveis sem abrir refinamentos e médias separadas com contagem de ofertas. Condição não informada fica em grupo próprio; como novo é usado. Revisão em mobile/UX-REVIEW-0.13.1.md.

# Mizan 0.13.0-beta — cobertura e compra comparada

Android Galaxy corrigido, categorias só priorizam 33 catálogos, Trocafone com condição por SKU e resumo de preço/estado/evidências na mesma tela. Desejos com métricas em linhas próprias. Revisão: mobile/UX-REVIEW-0.13.0.md.

# Mizan 0.12.0-beta — busca por intenção

Lista de desejos alinhada; autocompletar opcional no início e resultados; maior/menor preço, faixa de valores e cor; power bank separado de fones e caixas de som. Detalhes em mobile/UX-REVIEW-0.12.0.md.

# Mizan 0.11.1-beta — revisão de UX e usabilidade

Busca editável nos resultados; filtros de orçamento/loja/foto e ordenação por preço; alteração de CEP em diálogo sem sair; interrupção com preservação de resultados; remoção individual da comparação e Voltar com contexto. Confirmação de remoção de desejo, estados vazios com recuperação, foco de teclado e link de pular conteúdo corrigidos. Novos resultados preservam os campos em edição e as atualizações são agrupadas. Sem anúncio-placeholder ou filtro acionável de reputação inexistente.

Revisão técnica reproduzível: `npm ci`, `node mobile/setup-test-deps.mjs`, `npm test`, `npm run review:ux`. O review usa Edge/Chrome/Chromium disponível (ou MIZAN_BROWSER_PATH), dados sintéticos e ponte Android simulada; grava relatório e capturas em output/ux-0.11.1. Não substitui teste em celular real ou estudo com usuários. Detalhes em `mobile/UX-REVIEW-0.11.1.md`.

Histórico anterior abaixo.

# Mizan 0.10.0-beta — qualidade da busca

Unidades equivalentes, filtros de caixa vazia/serviço/peça/amostra, cancelamento de buscas antigas e deadline de20s com resultados parciais. Busca usa pool próprio de4tarefas; frete/reviews/geocodificação usam pool separado de2. HTTP em andamento ainda depende do timeout/cooperar com interrupção. Segunda página VTEX apenas em primeira página cheia sem oferta compatível.

Fotos usam cache de falha por oferta na memória, inclusive na comparação, e rejeitam imagens menores que32px. Diagnóstico local e agregado em Meu Mizan, sem texto de consulta no snapshot/envio. Avaliação de regressão reproduzível: `node mobile/quality-evaluate.mjs` (base97327c5 disponível no Git); acrescentar `--live` faz consultas públicas e grava relatório em output. Não é teste independente de modelo nem de celular. Roteiro de aparelho em `mobile/TESTE-NO-CELULAR.md`.

Histórico anterior abaixo.

# Mizan 0.9.0-beta — identidade e descoberta

Nova camada visual local `docs/mobile/design.css`, biblioteca SVG `ui-icons.mjs`, mascote vetorial e identidade de ícone atualizados. A aba Lojas possui diretório pesquisável, logos locais (32) e distinção entre fontes de busca e atalhos sem catálogo. Planos permanece no topo via Grátis.

KS Cosméticos: conector `ks-html` lê apenas payload público Astro, sem executar scripts, e aceita um SKU disponível por produto quando não há variantes ambíguas. Testado parser Java com catálogo real, link e fotoHTTP200. Novos atalhos Shopee/SHEIN/Netshoes/AliExpress/StyleKorean não representam integração automática; YesStyle sinalizada por pausa de envios ao Brasil conforme fonte oficial consultada em10/12/2026.

Conferência Mizan limita-se a preço/título/origem/link/consistência dos dados; não é certificação de seller ou autenticidade. Relatório em `output/Mizan-0.9.0-visual-lojas-e-conferencia.txt`. Histórico anterior abaixo.

# Mizan 0.8.0-beta — análise da oferta

Análise expansível nos cartões: campos principais informados e ausentes, conflito entre título/ficha, preço por100ml quando defensável, desconto apenas sobre referência da fonte, data da consulta e lacunas de vendedor/frete. Sem notas fictícias. Voltagens fixas diferentes são incompatibilidade; mesmo volume não basta para declarar cosméticos comparáveis. Busca em inglês traduz termos de categoria para os catálogos brasileiros preservando marca/modelo/versão.

Conector RA Data Hub de servidor preparado em `mobile/providers/`, sem chave real, licença, hospedagem ou integração ativa no APK. Guia de acesso em `output/Mizan-acesso-Reclame-Aqui-e-conexoes.txt`. Não houve cadastro, contratação ou envio de mensagem.

Histórico anterior abaixo.

# Mizan 0.7.0-beta — entrega e fotos

Comparação de total com frete de até 12 ofertas por solicitação, cotações vinculadas ao CEP/SKU/seller/loja; três requisições simultâneas, sem presumir frete grátis em falha. Sugestão opcional de CEP com permissão de localização aproximada do Android e confirmação antes de salvar. Sem coordenadas persistidas ou rastreamento em segundo plano.

Recuperação de até cinco fotos do mesmo SKU, cache de catálogo só em memória (32 consultas/60s), autocomplete tolerante a um erro por palavra longa. Busca grátis no debug mantida. Leitor público experimental da Beleza na Web: HTTP 200 observado seguido de 403, sem garantia de cobertura nativa; não burla bloqueios. Sephora continua sem conector funcional.

Treinador offline em `mobile/intelligence/train.mjs`, com separação por família e gate de qualidade. Não há conjunto real revisado ou modelo de produção treinado; ranking do app continua por regras. Sem RA automático, cobrança, campanhas ou publicação. Detalhes em `output/Mizan-0.7.0-entrega-e-pendencias.txt`. Inventário de dados atualizado em `android/play/data-review.md`; textos de loja limitados a PT/EN. Histórico anterior abaixo.

# Mizan 0.6.0-beta — comparação e evidências

Comparação de até3ofertas, inclusive de vendedores diferentes na mesma página de marketplace. Tipo, características declaradas, diferenças, lacunas, GTIN informado e preço por100ml quando defensável. Ver alternativas por tipo/alguns atributos; a busca exata continua rigorosa e agora separa kits quando não solicitados.

Vendedores VTEX: preservar até4ofertas disponíveis de menor preço porSKU, até24ofertas porloja, com sellerId/nome, GTIN, productId e até40campos de especificação públicos. Confirme o vendedor no checkout: o link do produto não garante selecionar o seller mostrado. Ausência de evidência não equivale a loja ruim.

Painel Produto e vendedor: reputação e histórico de entrega não verificados quando não há fonte vinculada; busca manual por nome no RA não é consulta automática. Comentários públicos VTEX sob demanda pelo productId, máximo10 aprovados, sem nome/e-mail/ID de comprador no retorno. Pode falhar/estar indisponível: testesHTTP na Época eCreamy responderam404 para o endpoint de reviews; não foi afirmado que os comentários dessas lojas estão integrados. API/hospedagem/instalação variam porloja. Comentários do produto não comprovam reputação do vendedor nem taxa de entregas.

Feedback opcional guardado somente no aparelho, com exclusão disponível; não é dado verificado de treinamento. Nenhum modeloML foi treinado, nenhuma reputaçãoRA/ML foi conectada e nenhum desempenho equivalente foi inventado. Ver `../mobile/intelligence/README.md` para arquitetura e bloqueios.

Busca beta continua gratuita sem cota. Perfil de interesses e visual anterior preservados. Histórico abaixo descreve versões anteriores.

## Correção de relevância incluída no 0.5.0-beta

Busca principal, retorno dos catálogos e seleção de melhor preço dos alertas passam pelas mesmas regras conservadoras de produto/acessório. Regras-fonte: `docs/mobile/product-rules.mjs`; Java gerado via `android/generate-product-rules.mjs` e matcher nativo em `ProductMatcher.java`. O projeto registra o diretório de código gerado no Gradle.

Galaxy é tratado como celular quando não há indicação explícita de Buds/Watch/Tab/Book/acessório. Galaxy S24 não aceita capinha/película/peça, nem S24 FE/Plus/Ultra por omissão. Acessório pedido explicitamente continua pesquisável. Modelo, armazenamento, volume e voltagem pedidos são exigidos como tokens exatos; produtos usados/recondicionados ficam fora por padrão. Sem correspondência, mostrar menos ofertas ou nenhuma, em vez de completar com acessórios.

Fixture regressiva compartilhada e executada em Java/JavaScript, além de teste do ranking com capinha barata. São regras de catálogo, não garantia de interpretação perfeita de qualquer anúncio ou linguagem natural. Foto, preço e disponibilidade continuam dependendo da fonte.

# Mizan 0.5.0-beta — interesses e início pessoal

Seleção fixa de beleza substituída por interesses escolhidos pela pessoa: beleza, tecnologia, casa, moda, pets, esporte, infantil e mercado. Ordem manual, destaque fixado, seções do início configuráveis e adaptação opcional pelo uso. Sem escolhas, mostrar convite neutro para configurar.

Aprendizado desligado por padrão; quando autorizado, guardar apenas categoria/data de futuras buscas neste aparelho. Máximo 300 eventos válidos em 90 dias, peso com decaimento de 30 dias. Não guardar consulta neste contador nem enviar ao servidor. Revogar a opção apaga eventos. Não inferir por gênero/idade, não usar preferência para alterar preço, fonte, anúncios ou ranking de ofertas. Ainda não é perfil sincronizado entre aparelhos nem IA treinada.

Acessar: Meu Mizan > Personalizar. Pode ocultar seleção, desejos e dicas. Busca beta sem limite permanece ativa. Pesquisa de concorrentes e limites documentados em `../mobile/CONCORRENCIA-E-PERSONALIZACAO.md`.

Histórico de versões anteriores abaixo.

# Mizan 0.4.0-beta — busca grátis e novo visual

Busca gratuita sem cota diária no APK debug: `DAILY_SEARCH_LIMIT=-1`. A autoridade nativa não consome crédito; interface Grátis/Free, sem confirmação de custo. Atualização preserva dados e assinatura. Não libera compras nem recompensas. Build release e servidor preparatório mantêm a cota comercial anterior.

Visual editorial verde/creme/dourado, busca destacada, seção beleza ilustrada com vetor decorativo, cartões de produto e navegação flutuante. Fontes do sistema, sem import remoto. Fotos e preço anterior continuam vindos do catálogo, sem dados comerciais inventados.

Histórico de versões anteriores abaixo; detalhes atuais em `../mobile/MODELO-COMERCIAL.md`.

# Atualização 0.3.0-beta — cota ampliada e monetização híbrida

APK de testes: 1.000 buscas/dia, saldo usado preservado na atualização e mesma assinatura debug. O build release conserva 5/dia; não é desbloqueio pago seguro. Instalar a nova versão para receber a cota.

Tela Planos: teste comercial de 7 dias em preparação, passe, assinatura, pacotes e vídeo recompensado opcional indisponível até integração. Página inicial: espaço patrocinado e página Anuncie no Mizan. Suporte a criativos aprovados por datas, imagem/vídeo voluntário, sem autoplay e sem alterar o ranking. Não há campanha ativa, pagamento, recompensa ou cobrança automática.

Decisão comercial e pendências: `../mobile/MODELO-COMERCIAL.md`. O histórico abaixo descreve versões anteriores.

## Atualização comercial 0.2.1-beta

O modelo adotado passou a ser acesso pago ao app: passe de 7 dias, assinatura mensal e pacote de 30 buscas extras. Limites pagos são propostas (50/7 dias e 300/mês), preços não definidos e pagamento desativado. A tela Planos substitui as propostas antigas de anúncios/recompensas; o beta mantém suas 5 buscas gratuitas por dia. Afiliação com lojas suspensa. Ver `../mobile/MODELO-COMERCIAL.md`, que substitui as decisões comerciais anteriores abaixo.

# Mizan Android · beta 0.2.0

## Mudanças nesta versão

- Busca principal nativa com resultados progressivos. Consulta somente catálogos HTTPS disponíveis; não abre lojas nem divide a tela automaticamente. O navegador/comparador legado continua empacotado, mas não participa da busca principal.
- HTTP 200 e 206 aceitos: o catálogo da Época usa 206 e antes era descartado pelo Android.
- Fotos reais dos catálogos em cartões, priorizadas no resultado. Se a imagem estiver ausente ou falhar, informar explicitamente; não substituir pela foto de outro produto.
- Autocomplete local por marca/produto sem depender de histórico, tolerante a acentos e à grafia Davinis. Seleção de beleza com Davines, Kérastase, Redken, Wella, Truss, Olaplex e dermocosméticos; isso não constitui parceria ou ranking de popularidade.
- Apenas português e inglês na interface principal. Nome instalado e cabeçalho: Mizan. Árabe discreto no rodapé; mascote SVG redesenhado.
- CEP opcional salvo no aparelho e enviado somente à loja escolhida quando a pessoa solicita cálculo. Simulação VTEX para SKU e vendedor exatos; retorna frete e prazo fornecidos pela loja. Não pede GPS, não cria pedido e não altera carrinho. Estimativa deve ser confirmada no checkout. Outras lojas podem não oferecer cálculo.
- Links para explorar lojas não significam conta conectada nem conector funcional. Beleza na Web e Sephora bloquearam a consulta direta na rede de desenvolvimento; não são anunciadas como fontes integradas. Davines foi validada via catálogo da Época, não via API da marca.
- Modelo comercial adotado: comissão de afiliados paga pela loja ao Mizan, sem acréscimo ao preço do produto para o cliente. A ativação depende de programas de afiliados aprovados e integração real; nenhuma comissão está ativa no beta. Ver `../mobile/MODELO-COMERCIAL.md`.

## Validação em 10/12/2026

`npm test`: 10 testes passaram, sem skips. Teste de navegador Edge em 390×844: autocomplete, troca PT/EN e CEP sem erros JS. Renderização de busca testada com ponte Android simulada e dez produtos reais da Época com URLs de fotos; primeira foto carregada e imagem da tela revisada. Isso não substitui teste nativo no celular.

Consulta pública da Época: HTTP 206, dez produtos Davines. Simulação de entrega pública com SKU/vendedor da primeira oferta e CEP de referência 01310-100: HTTP 200, SLA retornado de 2 dias úteis e R$ 8,00. Exemplo de validação, não promessa de disponibilidade ou frete para outro endereço/produto.

Build: ferramentas já existentes em `.tooling`; `gradle -p android assembleDebug lintDebug`. Não depende de emulador Windows ARM. Instalar o APK atualizado no aparelho real para aceitar a experiência completa, especialmente loja externa, cancelamento, rede lenta, retorno ao app e entrega.

## Limites preservados

5 créditos locais por dia, 3 desejos, monitoramento periódico pelo Android, Brasil/BRL. Sem ofertas relevantes, reembolsar o crédito. Créditos não têm valor monetário. Pagamentos, Pro, anúncios e pacotes continuam indisponíveis. Não há fonte garantida para todas as lojas, nem promessa de prazo quando a loja não responder. Sessões, senhas e cookies de outros aplicativos não são importados.

A pasta de trabalho já continha alterações não commitadas e o projeto Android. Base Git: `9dfc474`, alinhada a origin/main no início. Nenhuma publicação de código no GitHub.


## Documentação anterior (beta 0.1; fluxo antigo)

# Mizan Android · primeira versão técnica

Aplicativo Android híbrido, com interface local em verde e dourado, portal árabe, balança e camelinho. A pesquisa aproveita os leitores e a interface do Mizan existente. **Não precisa de um PC nem de um servidor para pesquisar no modo no aparelho.** Não é ainda um lançamento comercial nem uma confirmação de compatibilidade de todas as lojas com Android WebView.

## Como funciona no celular

1. A interface e os leitores são incluídos no APK. A pesquisa aciona o código nativo por uma ponte com origem restrita a `https://appassets.androidplatform.net` e somente no frame principal.
2. Os 30 conectores de catálogos públicos VTEX/Shopify usam HTTPS no próprio aparelho, selecionados pela categoria do produto, com até quatro requisições simultâneas. A opção de consultar todas também está preservada. A conectividade real pode variar por loja, rede, CEP e versão do site.
3. Até quatro lojas escolhidas por busca abrem sequencialmente num **WebView visível**, dentro do Mizan. O padrão é Mercado Livre, Amazon, KaBuM! e Zoom. É possível trocar nas configurações. Reutilizamos os extratores de produtos do projeto original, não um navegador remoto.
4. A pessoa pode entrar na loja e resolver verificações na própria página. O Mizan não coleta campos de senha, não importa cookies do Chrome e não resolve CAPTCHA automaticamente. Cookies ficam no armazenamento privado do WebView deste app; não são enviados a outro servidor.
5. Os resultados voltam ao comparador original: relevância, variantes, confiança, notas quando fornecidas, gráficos, modo rápido/completo, produtos similares e combinações. A comparação entre marcas usa os mesmos helpers de marca/nicho e duas pesquisas, com custo explícito.
6. O botão ✓ tenta ler os produtos da página; → pula a loja. Ao sair do aplicativo, a navegação automatizada para. Uma loja incompatível com WebView pode continuar exigindo conector oficial ou feed de parceiro.

**Chrome / outros navegadores:** Custom Tabs compartilham o login do navegador, mas não fornecem acesso genérico ao DOM das lojas. Não existe uma API normal para um app controlar abas e ler histórico/cookies de outros apps. O navegador próprio do Mizan é a alternativa implementada aqui. Alguns provedores de login podem recusar WebView; nesse caso não há promessa de importar a sessão de um navegador externo.

## Alertas, horários e histórico

- Três desejos, com consulta a cada 6, 12 ou 24 horas no Free.
- WorkManager roda em segundo plano, somente com internet e bateria suficiente; o sistema pode adiar a execução. Não é relógio exato.
- O worker usa somente catálogos HTTPS diretos. **Não abre navegador escondido quando o app está fechado.** A cobertura dos alertas pode ser menor que a cobertura de uma busca interativa.
- Notificações Android locais para meta de preço ou queda de pelo menos 3% e R$ 2 do mesmo título/variante, com intervalo mínimo de seis horas por desejo. A pessoa precisa permitir notificações. O serviço deve ser testado em aparelho real, incluindo Doze e reinício.
- Histórico de buscas é opcional, desligado inicialmente. Desejos, observações e alertas ficam privados no aparelho. Compartilhar um link apenas preenche o campo; a busca precisa ser confirmada. Esta versão não interpreta automaticamente o produto de qualquer URL.
- Tendência linear indicativa de sete dias: pelo menos sete dias observados distribuídos em 14 dias, mesma moeda e mesmo título/variante, dados recentes, filtro de instabilidade e faixa heurística. Não promete prever promoções. Uma troca de título/variante reinicia a série.
- Pesquisas profundas já salvas continuam na biblioteca. Criar uma pesquisa profunda nova com Claude, correção remota de digitação e métricas históricas por loja ainda não têm serviço Android equivalente; o autocompletar do beta usa somente o histórico local permitido.
- Apagar dados exige confirmação nativa e limpa histórico, desejos e sessões do navegador. O backup Android está desabilitado.

## Free, Pro e anúncios

O beta disponibiliza cinco créditos de pesquisa por dia UTC, três desejos e Brasil/BRL em PT, EN e ES. Um produto usa um crédito; uma combinação de três usa três. Sem ofertas, o crédito é devolvido. Há confirmação de custo e saldo visível. Os créditos locais não possuem valor monetário e **não servem como mecanismo antifraude de pagamentos**.

Pro, pacotes e vídeo recompensado aparecem como **propostas indisponíveis**, sem cobrança e sem simular anúncio assistido. Hipóteses iniciais: Pro R$ 14,90/mês, 300 créditos, 30 desejos e checks a partir de uma hora; pacotes 30/R$ 4,90 e 100/R$ 12,90; vídeo opcional +2 créditos, máximo três/dia. É necessário validar custo das fontes antes de fechar os valores. As configurações pagas não são desbloqueadas neste APK.

Antes de comercializar: contas e consentimento sincronizados, ledger no servidor, verificação de compras Google Play e RTDN, idempotência de recompensas com verificação do provedor, IDs de anúncios, exclusão/exportação de conta, suporte e política de privacidade final. Não colocar segredos de pagamento no APK. Os módulos em `mobile/core.mjs` e `mobile/push.mjs` são preparação para uma futura camada de servidor; não são um serviço publicado ou integrado ao APK.

América Latina é uma fase futura: conectores, moeda, frete, impostos e cadastro por mercado. Trocar o idioma não muda o país nem disponibiliza lojas que ainda não foram integradas. O beta inteiro consulta Brasil. Não vender Pro prometendo países ainda indisponíveis.

## Gerar e testar

Requisitos: Node 24, JDK 17 ou superior, Android SDK 36 e Gradle 8.13. Android Studio pode instalar o SDK e sincronizar `android/`. O script `android/build-local.ps1 -AcceptAndroidSdkLicense` instala ferramentas portáteis verificadas por checksum em `.tooling/` e compila; só passe esse parâmetro após aceitar os termos do SDK. Nenhum teste em aparelho Android é presumido pelo sucesso da compilação.

```powershell
npm run test:mobile
npm run android:assets
gradle -p android assembleDebug lintDebug
```

APK esperado: `android/app/build/outputs/apk/debug/app-debug.apk`. O projeto tem workflow GitHub Actions `.github/workflows/android.yml` para gerar esse artefato, mas ele precisa ser enviado ao repositório e executado; não foi publicado automaticamente. A distribuição final precisa de assinatura release e teste de instalação. O beta usa o applicationId provisório `com.mizan.app`.

```powershell
npm run preview:android
# http://localhost:5182/mobile/
```

A prévia é de interface e identifica sua limitação: o navegador desktop não executa a ponte Android. Os cinco créditos mostrados nela são de demonstração visual. Não inventa ofertas ou preços. O motor desktop original continua disponível por `npm start`.

## Evidência das lojas

`output/store-audit.json` registra a auditoria de uma consulta por loja, executada em 10/12/2026 no computador de desenvolvimento: 28 retornaram ofertas, quatro vazias, uma falhou, 21 requerem outro conector. Isso verifica respostas HTTP aqui; não atesta relevância de todos os itens, disponibilidade em nuvem ou sucesso em Android. As 54 funções de leitura são empacotadas; o suporte efetivo depende dos testes abaixo.

Roteiro de aceitação em aparelho real:

- Instalar, escolher lojas e pesquisar dois modelos com versões/voltagens distintas. Confirmar fonte, data, preço à vista, parcelas, frete e link final de cada oferta.
- Testar login manual no WebView e uma verificação de loja. Confirmar que senha/cookies nunca aparecem nos eventos de resultados. Bloqueios devem ser apresentados, sem contorno automático.
- Testar troca de app no meio da consulta, voltar, cancelar e pesquisar novamente. Verificar devolução de créditos e ausência de abas executando em segundo plano.
- Testar combinações, comparação de marcas, prioridade de ranking e pesquisas profundas já salvas. Nova pesquisa profunda com Claude continua sendo fluxo externo; não há um modelo de IA hospedado neste beta.
- Permitir/negar notificações; criar meta; testar worker com condições controladas, Doze e rede indisponível. Confirmar duplicação suprimida e histórico da mesma variante.
- Trocar PT/EN/ES; testar compartilhamento de texto/link, apagar dados, sessão de loja e acessibilidade/tamanho de fonte.

## Referências técnicas consultadas

- [Custom Tabs](https://developer.chrome.com/docs/android/custom-tabs/overview)
- [WebViewCompat / origem da ponte](https://developer.android.com/reference/androidx/webkit/WebViewCompat)
- [CookieManager](https://developer.android.com/reference/android/webkit/CookieManager)
- [Restrições de segundo plano](https://developer.android.com/develop/background-work/background-tasks/bg-work-restrictions)
- [WorkManager periódico](https://developer.android.com/reference/androidx/work/PeriodicWorkRequest)
- [AGP 8.13](https://developer.android.com/build/releases/agp-8-13-0-release-notes)
- [Amazon Creators API](https://affiliate-program.amazon.com/creatorsapi/docs/) — alternativa futura, sujeita a requisitos do programa.
- [Mercado Livre API](https://developers.mercadolivre.com.br/en_us/items-and-searches) — acesso e permissões devem ser aprovados/validados; token não garante busca irrestrita de terceiros.
- [Feeds de parceiros Awin](https://help.awin.com/developers/docs/downloading-a-list-of-your-product-feeds) — alternativa futura para lojas incompatíveis.
