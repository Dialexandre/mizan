# Inventário técnico preliminar de dados

Este documento auxilia a preparação da política de privacidade e do formulário Data safety. Não é uma política publicada ou uma declaração já enviada ao Google. Faltam a identidade e o contato público do responsável, além da validação em aparelho real.

## Armazenamento do Mizan no aparelho

- Desejos, consultas associadas, metas, horários, últimas ofertas e séries de preços.
- Alertas de preço e idioma selecionado.
- Saldo e reservas de créditos de teste, sem valor monetário.
- Histórico de buscas somente quando a pessoa ativa a opção nas configurações; a opção inicia desligada.
- Preferências das lojas que devem abrir no navegador integrado.

## Comunicações com terceiros

- As consultas de produtos são enviadas às lojas e fontes selecionadas por HTTPS. Esses terceiros recebem a requisição e os metadados normais de conexão, como endereço IP e User-Agent.
- Ao buscar, WebViews internos e invisíveis abrem a página de busca das lojas sem catálogo público e leem só os campos do produto (nome, preço, link, foto, nota, vendedor). O termo buscado vai para a loja, como em qualquer busca nela.
- O WebView abre páginas das lojas. Elas podem executar seus próprios recursos e práticas de dados, sujeitos às escolhas e configurações do usuário e às suas políticas.
- Imagens de produtos, fontes tipográficas e outros recursos da interface podem ser carregados de domínios externos. Revisar a necessidade de servir fontes localmente antes do lançamento.
- O aplicativo não possui servidor próprio de contas ou histórico nesta versão. Isso não equivale a ausência de comunicações com terceiros.

## Sessões e acesso

- As sessões de lojas pertencem ao WebView do Mizan, separadas do Chrome e de outros apps.
- O leitor de produtos não retorna campos de senha nem valores de cookies. Não há importação de histórico do navegador externo, serviço de acessibilidade ou permissão de leitura de outros aplicativos.
- O botão de apagar dados limpa desejos, preferências, dados WebStorage e cookies de lojas do Mizan, mediante confirmação nativa.
- Backup e transferência de dados estão desabilitados pela configuração do app; confirmar em testes de sistema.

## Permissões e SDKs

- Permissões diretas declaradas: internet, estado de rede, notificações e localização aproximada opcional (ACCESS_COARSE_LOCATION). WorkManager adiciona os componentes e permissões necessários ao agendamento; conferir o manifest mesclado da versão final.
- Notificações são locais e dependem dos checks compatíveis no aparelho. O módulo preparatório FCM do repositório não está integrado ao APK.
- Não há SDK de anúncios, Google Play Billing, login próprio ou analytics de produto integrado ao app nesta versão. Reavaliar as declarações quando isso mudar.

## Validação pendente

Inspecionar tráfego e comportamento das páginas e recursos externos em aparelho, confirmar retenção/remoção de dados e finalizar os formulários com o titular da conta. Declarações sobre dados processados somente no aparelho, dados transitórios e interações em WebViews devem seguir as definições atuais do Google e o comportamento medido.

## Atualização 0.7.0-beta

Localização aproximada somente ao tocar em Sugerir CEP e autorizar no Android. Uma consulta em primeiro plano, sem localização em segundo plano, sem persistir coordenadas ou devolvê-las ao JavaScript. Android Geocoder pode transmitir coordenadas ao provedor do sistema. A interface recebe apenas CEP/cidade/estado, e a pessoa precisa conferir e salvar o CEP. Sem resultado ou permissão, informar manualmente. Interromper ao sair do app e após 25 segundos.

CEP salvo localmente; ao pedir comparação de frete, transmitir às lojas das até 12 ofertas selecionadas, até 3 requisições simultâneas. Não enviar endereço completo. Simulações não criam pedido. Respostas são vinculadas ao CEP/SKU/vendedor/loja, expiram em uma hora; não interpretar falha como frete grátis.

Cache de catálogo exclusivamente em memória, no máximo 32 consultas e validade de 60 segundos; não estende data da fonte nem serve dados expirados quando a rede falha. Limpo pelo botão Apagar dados; não sincronizado com servidor. Fotos alternativas pertencem ao mesmo SKU, até 5 URLs HTTPS do catálogo. Preferências e feedback opcional de comparação permanecem locais.
