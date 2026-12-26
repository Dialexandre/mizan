# Mizan Pro — cadastro da assinatura no Play Console

O app já está pronto para a assinatura (Google Play Billing 8.3.0). Falta só cadastrá-la no Console,
**com o app criado e depois do primeiro .aab enviado** (a Play só libera "Assinaturas" quando o app
tem um pacote com a biblioteca de faturamento).

## 1. Perfil de comerciante
Console › Configuração › Perfil para pagamentos (conta de comerciante). Precisa estar ativo para vender.

## 2. Criar o produto
Console › **Monetizar com o Google Play › Produtos › Assinaturas › Criar assinatura**

| Campo | Valor |
|---|---|
| ID do produto | `mizan_pro` (precisa ser exatamente este — o app procura por ele) |
| Nome | Mizan Pro |

## 3. Plano básico
**Adicionar plano básico**

| Campo | Valor |
|---|---|
| ID do plano básico | `mensal` |
| Tipo | Renovação automática |
| Período de faturamento | 1 mês |
| Período de carência | 7 dias (padrão) |
| Preço | Brasil: **R$ 9,99** (os outros países: deixar a Play converter ou desativar) |

Ativar o plano básico.

## 4. Oferta do mês grátis
No plano `mensal` › **Adicionar oferta**

| Campo | Valor |
|---|---|
| ID da oferta | `mes-gratis` |
| Qualificação | Aquisição de novos clientes — "Nunca teve este produto" |
| Fase | Teste sem custo financeiro · **1 mês** |

Ativar a oferta. A Play só mostra o mês grátis para quem nunca assinou; para os outros o app
mostra "Assinar o Mizan Pro" com o preço normal.

## 5. Testar sem pagar
Console › Configuração › **Teste de licença**: adicionar o seu Gmail. Compras dessa conta são de
teste (nada é cobrado, e a renovação "mensal" acontece a cada 5 minutos).

## O que o app faz
- Grátis: 5 buscas por dia, 3 desejos.
- Pro: buscas ilimitadas, até 30 desejos.
- Ao abrir o app, confere na Play se a assinatura está ativa; compra nova é reconhecida na hora
  (sem isso a Play estorna em 3 dias).
- Cancelar/trocar cartão: botão "Gerenciar assinatura" abre a página da Google Play.
- Não há servidor: o Mizan não recebe dados de pagamento.
