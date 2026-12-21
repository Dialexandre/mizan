# Publicar o Mizan na Google Play — passo a passo

Pipeline: `.github/workflows/play.yml` roda os testes, gera o `.aab` assinado com a chave de upload e envia para a trilha escolhida da Play Store.

Marcação: **[você]** só o titular da conta pode fazer · **[Claude]** pode ser feito aqui.

## 1. Chave de upload no GitHub (uma vez) — feito em 21/12/2026

A chave já existe em `%USERPROFILE%\mizan-chave-upload` (faça uma cópia de segurança). No PowerShell:

1. **[você]** `gh auth login` → GitHub.com → HTTPS → entrar pelo navegador.
2. **[você]** Mandar a chave e a senha para os secrets:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\mizan-chave-upload\mizan-upload.p12")) | gh secret set MIZAN_UPLOAD_KEYSTORE_B64 -R Dialexandre/mizan
Get-Content "$env:USERPROFILE\mizan-chave-upload\senha.txt" -Raw | gh secret set MIZAN_UPLOAD_PASSWORD -R Dialexandre/mizan
```

## 2. Conta no Play Console (uma vez)

3. **[você]** https://play.google.com/console/signup → conta **pessoal** → taxa de US$ 25 → verificação de identidade (documento; pode levar dias) → verificar um celular Android pelo app Play Console.

## 3. Criar o app no Console (uma vez)

4. **[você]** Criar app: nome "Mizan — pese antes de comprar", idioma padrão Português (Brasil), App, Gratuito.
5. **[você + Claude]** Preencher "Configurar o app" com as respostas prontas em `respostas-console.md` (gerado pelo Claude): política de privacidade `https://dialexandre.github.io/mizan/privacidade.html`, acesso ao app (sem login), anúncios (não), classificação de conteúdo, público-alvo (18+ recomendado), segurança dos dados, app de notícias (não), categoria Compras.
6. **[você + Claude]** Página da loja: textos de `store-listings.json`, ícone 512×512, imagem de destaque 1024×500 e pelo menos 2 capturas de tela de celular.
7. **[você]** Na primeira vez, subir manualmente o `.aab` (artefato `mizan-play-bundle-*` do Actions) em **Testar → Teste interno**. A Play ativa a "Assinatura de apps do Google Play" e registra a chave de upload. (SHA-256 esperado do certificado: `12:E1:B6:4E:0F:71:70:8F:AE:30:7D:FE:7D:15:49:26:0F:1D:97:CE:BD:F9:00:8D:F9:E1:40:56:F0:65:B1:A1`.)

## 4. Envio automático (uma vez)

8. **[você]** Google Cloud Console → criar uma conta de serviço → gerar chave JSON. No Play Console → Usuários e permissões → convidar o e-mail da conta de serviço com permissão de lançar apps (só para o Mizan).
9. **[você]** `gh secret set PLAY_SERVICE_ACCOUNT_JSON -R Dialexandre/mizan < caminho\da\chave.json` e apagar o JSON do PC.

A partir daí: GitHub → Actions → **Publicar na Google Play** → Run workflow → trilha `internal`/`alpha`/`beta`/`production`. Use `draft` enquanto o app nunca foi publicado e `completed` depois. Uma tag `v*` envia direto para o teste interno.

## 5. Teste fechado e produção (conta pessoal nova)

10. **[você]** Trilha **Teste fechado (alpha)** com pelo menos **12 testadores** inscritos por **14 dias seguidos**. Lista de e-mails no Console; cada pessoa aceita o convite pelo link.
11. **[você]** Depois dos 14 dias: Painel → **Solicitar acesso à produção** (perguntas sobre o teste). Aprovado, rodar o pipeline com a trilha `production`.

## Antes de abrir ao público

- Limite de 5 buscas por dia na versão release (`DAILY_SEARCH_LIMIT`), sem forma de comprar mais: decidir.
- Risco de política: leitura de páginas de lojas em WebView sem autorização delas. Considerar uma versão só com as lojas de catálogo público se a revisão reprovar.
- Testar num celular real (lojas, login do Mercado Livre, alertas).
