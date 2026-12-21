# Preparação para Google Play — rascunho local

Nada foi enviado ao Google Play Console. Não houve criação de conta, pagamento, assinatura de contrato ou publicação. O APK disponível é beta/debug; um bundle release local também pode ser gerado para revisão técnica.

## Situação em 20/12/2026

- Chave de upload criada fora do repositório (`%USERPROFILE%\mizan-chave-upload`, alias `mizan-upload`, PKCS12, válida até 2054). SHA-256 do certificado: `0B:66:CF:30:75:96:25:37:96:E6:1D:7D:3E:09:83:D7:5D:68:29:76:9A:9D:2A:FB:AF:DD:FD:99:4D:1B:A5:FE`.
- Pipeline de publicação: `.github/workflows/play.yml` (testes → `.aab` assinado → envio à trilha escolhida). Passo a passo completo em `PUBLICAR.md`; respostas do Console em `respostas-console.md`.
- Política de privacidade: `docs/privacidade.html`, publicada em https://dialexandre.github.io/mizan/privacidade.html, com link nas configurações do app.
- Conta no Play Console: ainda não criada.

## Caminho recomendado

1. Validar o APK em aparelhos Android: lojas, login manual, verificação de loja, consumo de dados, cancelamento, créditos e alertas com o app fechado.
2. Criar/verificar a conta do titular no [Play Console](https://play.google.com/console/signup). A taxa informada pelo Google é **US$ 25 uma única vez pela conta**, não por app. Identidade, termos e pagamento devem ser concluídos pelo titular. Não é necessário pagar para continuar o desenvolvimento local.
3. Definir o identificador definitivo do app. `com.mizan.app` ainda é provisório; disponibilidade deve ser verificada no Console antes do primeiro envio.
4. Configurar uma chave de upload e assinar o Android App Bundle, com segredos fora do repositório. O projeto ainda não tem assinatura release. **O bundle não assinado não está pronto para envio.**
5. Preparar política de privacidade pública, contato de suporte, classificação indicativa, público-alvo e declaração Data safety, além de ícone, imagens e capturas reais do app.
6. Começar pelo teste interno. Para contas pessoais criadas após 13/11/2023, o Google informa que o acesso à produção exige teste fechado com pelo menos 12 participantes inscritos continuamente por 14 dias e posterior solicitação/aprovação de acesso à produção.

## Pontos que precisam de validação antes do envio

- As lojas não foram testadas num aparelho Android real. A auditoria de HTTP no computador não confirma compatibilidade com WebView.
- Revisar o enquadramento do navegador e as permissões/condições das fontes. A política do Google restringe certos apps que fornecem WebViews de sites sem permissão de seus responsáveis e apps destinados principalmente a tráfego de afiliados. Não presumir aprovação apenas por o APK compilar.
- Tirar da versão de lançamento qualquer promessa de recurso ainda indisponível. Pro, pacotes, vídeos recompensados e mercados fora do Brasil não estão integrados.
- Não preencher Data safety automaticamente como “nenhum dado coletado/compartilhado”: consultas são transmitidas às lojas, e páginas/recursos externos podem ter suas próprias práticas. Revisar o comportamento efetivo do app e dos recursos de terceiros.
- Verificar o identificador, a assinatura e o versionCode antes de reservar um app no Console; atualizações posteriores precisam preservar a identidade e as chaves adequadas.

## Arquivos

- `store-listings.json`: textos propostos em PT/EN, limitados ao que existe no beta.
- `data-review.md`: inventário técnico preliminar para a política e a declaração, sem substituir a revisão final.
- Bundle esperado após `gradle -p android bundleRelease`: `android/app/build/outputs/bundle/release/app-release.aab`. Sem configuração de signing, ele permanece não assinado.

## Fontes oficiais consultadas em 10/12/2026

- [Cadastro e taxa da conta](https://support.google.com/googleplay/android-developer/answer/6112435)
- [Testes para novas contas pessoais](https://support.google.com/googleplay/android-developer/answer/14151465)
- [Conteúdo obrigatório para revisão](https://support.google.com/googleplay/android-developer/answer/9859455)
- [Política de dados do usuário](https://support.google.com/googleplay/android-developer/answer/10144311)
- [WebViews e spam de afiliados](https://support.google.com/googleplay/android-developer/answer/9899034)
- [Imagens e capturas da loja](https://support.google.com/googleplay/android-developer/answer/9866151)
