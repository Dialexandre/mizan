# Atualização vigente — 0.4.0-beta

O usuário liberou buscas gratuitas sem limite diário nesta versão de testes. O debug usa `DAILY_SEARCH_LIMIT=-1`, campo `unlimited:true` e saldo diário nulo. `LocalState.reserve` retorna ticket gratuito sem consumir cota nem escrever reserva. A interface mostra Grátis/Free, não pede confirmação de custo e não exige vídeo ou assinatura. Planos e teste comercial continuam propostas inativas. A cota do build release e do servidor preparatório permanece 5/dia: esta liberação é específica do beta distribuído ao usuário. Não modifica limites de rede ou disponibilidade das lojas.

Novo visual editorial em verde, creme e dourado, com tipografia do sistema (sem baixar fontes externas), ilustração vetorial decorativa na seção beleza, navegação flutuante, fotos reais e preço anterior apenas quando informado pela fonte. O árabe permanece discreto no rodapé.

Instalar o APK novo sobre o anterior, sem apagar dados. A busca principal e a comparação legado respeitam o modo gratuito. Não há cobrança, recompensa ou campanha ativa.

O histórico abaixo documenta decisões de versões anteriores e é substituído por esta seção quando houver conflito.

# Modelo comercial híbrido — atualizado em 10/12/2026

## Decisão vigente

O Mizan terá teste gratuito por dias, passe/assinatura/pacotes de buscas e publicidade identificada. Afiliação com lojas não é requisito e permanece suspensa.

- Teste comercial proposto: 7 dias, sem cobrança automática e sem exigir cartão no início. Sua ativação e controle de prazo no servidor ainda não estão implementados; o beta não bloqueia ao final de sete dias.
- Passe: 7 dias e 50 buscas no período, pagamento único.
- Assinatura: 300 buscas por período mensal, renovação e cancelamento informados antes da compra.
- Pacote: 30 buscas extras, sem assinatura; validade final ainda a definir.
- Vídeo recompensado opcional: proposta de 2 buscas extras por conclusão validada, até 3 vezes por dia. Sem anúncio disponível, não oferecer conclusão falsa nem conceder saldo.
- Cartões e vídeos patrocinados: venda de espaço às marcas, independente do ranking e do preço dos produtos.

Preços e limites comerciais continuam propostos. A UI e o catálogo não efetuam cobrança ou concedem benefício pago. Não prometer buscas ilimitadas.

## Cota ampliada para teste do proprietário

O APK debug 0.3.0-beta foi configurado com 1.000 buscas diárias usando `BuildConfig.DAILY_SEARCH_LIMIT`, na autoridade nativa `LocalState`. O saldo já usado no dia é preservado; o aumento passa a valer ao instalar a nova versão por cima da anterior. Não exige apagar dados. Esta é uma versão para o usuário testar, não uma conta paga nem uma exceção autenticada por usuário.

O build release continua com limite gratuito de 5 buscas/dia. O catálogo preparatório do servidor continua com esse limite. A prévia visual mostra a cota do APK de testes, mas não executa buscas reais. Distribuir este APK dá a qualquer instalador a mesma cota beta — não vender esse saldo local como entitlement seguro.

## Publicidade implementada

`docs/mobile/advertising.mjs`: campanhas locais revisadas, com identificação do anunciante, destino HTTPS, datas de início/fim e criativos. Formatos: cartão patrocinado, vídeo curto até 30s e conteúdo voluntário até 60s. Campanhas fora do período, sem aprovação ou sem contrato confirmado não aparecem. Nenhuma campanha está configurada. A revisão deve conferir também a duração real do arquivo antes de preencher os metadados.

A página inicial tem área Patrocinado e página Anuncie no Mizan. Sem campanha, mostra honestamente que o espaço está disponível, sem inventar marcas parceiras. Vídeos próprios só carregam sob demanda, com controles e sem autoplay. Nenhum rastreamento, faturamento, CPM, alcance ou conversão foi simulado. A venda exige negociação e contrato fora desta interface.

A área de vídeo recompensado está desativada e não usa os vídeos patrocinados para conceder buscas. Para ativá-la, integrar provedor (ex.: AdMob), consentimentos aplicáveis, callback de recompensa validado no servidor e transações idempotentes, com limite diário e saldo por usuário. O app não concede recompensa por temporizador, clique ou fechar a tela.

## Cobrança real pendente

Google Play Console e produtos com preços finais; Play Billing; backend autenticado para verificar compras; ledger de saldo/assinatura por usuário; idempotência, datas confiáveis, expiração, estornos, cancelamento e restauração. Testar compras reais de teste antes de habilitar os botões. Não guardar chaves privadas no APK.

## Referências oficiais consultadas

- https://developer.android.com/google/play/billing/backend
- https://developer.android.com/google/play/billing/integrate
- https://developers.google.com/admob/android/rewarded
- https://developers.google.com/admob/android/ssv
- https://support.google.com/admob/answer/7313578

## Histórico

0.2.0: busca e imagens; 0.2.1: planos propostos; 0.3.0: beta ampliado e estrutura de publicidade/teste comercial. As decisões anteriores de comissão de loja e de acesso pago sem anúncios foram substituídas por esta decisão híbrida. Nenhum programa de afiliados foi ativado.
