# Respostas propostas para "Configurar o app" no Play Console

Rascunho baseado no código da versão 0.16.0 e em `data-review.md`. Quem envia é o titular da conta e responde pelas declarações: revise cada item antes de enviar.

## Política de privacidade
`https://dialexandre.github.io/mizan/privacidade.html`

## Acesso ao app
"Todas as funcionalidades estão disponíveis sem acesso especial." (O app não tem login próprio. O login opcional em lojas é da própria loja.)

## Anúncios
Não, o app não contém anúncios.

## Classificação de conteúdo (questionário IARC)
- Categoria: Utilitários, produtividade, comunicação ou outros.
- Violência, sexo, linguagem, drogas, jogos de azar: não.
- Interação entre usuários / conteúdo gerado por usuários: não.
- Compartilha localização com outros usuários: não.
- Compras digitais: não.
- O app abre páginas de lojas (navegador). Responder "sim" se perguntar sobre acesso irrestrito à internet/navegador.
- Resultado esperado: Livre / 3+ (pode variar por causa do navegador).

## Público-alvo
- Faixa etária: **18 anos ou mais** (o app leva a compras em lojas online). Isso evita as exigências da política para famílias.
- O app não é atraente para crianças: sim.

## App de notícias / saúde / financeiro / governo
Não para todos. Não é app de empréstimo nem de serviços financeiros.

## Segurança dos dados (Data safety) — proposta
Base: o app não tem servidor próprio, analytics nem anúncios. O que sai do aparelho vai para as lojas e serviços que a pessoa está usando.

- **O app coleta ou compartilha algum dos tipos de dados exigidos?** Sim (por prudência, pelos itens abaixo).
- **Os dados são criptografados em trânsito?** Sim (HTTPS).
- **Usuários podem pedir exclusão?** Sim: Configurações → "Apagar dados e sessões do Mizan", ou desinstalar.

| Tipo de dado | Coletado | Compartilhado | Por quê | Observação |
|---|---|---|---|---|
| Histórico de pesquisa no app | Sim | Sim (com as lojas consultadas) | Funcionalidade do app | Transmitido a cada busca; não fica conosco. Opcional? Não (a busca exige enviar o termo). |
| Localização aproximada | Sim | Não | Funcionalidade (sugerir CEP) | Opcional, só ao tocar em "Sugerir CEP"; processada de forma transitória pelo Android. |
| Endereço (CEP) | Sim | Sim (lojas, para cotar frete) | Funcionalidade do app | Opcional. |
| Navegação na web / interações no app | Não | Não | — | Páginas das lojas abertas pela pessoa seguem as políticas delas. |
| Identificadores do dispositivo, contatos, fotos, e-mail, pagamentos | Não | Não | — | — |

Pontos a conferir antes de enviar: as definições atuais do Google para "dados transitórios" e "transferência iniciada pelo usuário" podem permitir declarar o histórico de pesquisa como não compartilhado. Na dúvida, declarar a mais.

## Categoria e contato
- Categoria: **Compras**.
- Tags: comparação de preços, compras.
- E-mail de contato: o do titular (aparece publicamente na loja). Site: `https://dialexandre.github.io/mizan/`.

## Permissões sensíveis
Nenhuma exige formulário: o app usa localização aproximada só em primeiro plano, internet, estado de rede e notificações.
