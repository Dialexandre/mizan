# Revisão de UX e usabilidade — Mizan 0.11.1-beta

Data: 10/12/2026, horário de Brasília.

## Escopo e método

Revisão técnica heurística e verificação automatizada dos fluxos, com inspeção visual no Edge. Dados sintéticos e ponte Android simulada no roteiro automatizado; capturas complementares com dados de catálogo público e fotos reais, sem atestar disponibilidade futura. Não houve estudo com usuários nem validação em aparelho físico. É uma versão beta, não um certificado de acessibilidade ou aprovação comercial.

## Problemas e correções

| Problema observado | Correção implementada |
|---|---|
| Busca exigia voltar ao início para editar | Campo editável nos resultados e proteção contra intenções simultâneas. |
| Atualizações podiam roubar texto e foco | Campos de edição preservados; atualizações do catálogo agrupadas. |
| Controle insuficiente de preço e escopo | Ordenação por preço, orçamento, loja e fotos com limpeza explícita. |
| Alterar CEP removia a pessoa do contexto | Diálogo de CEP, erro no campo e atualização da entrega na mesma tela. |
| Filtros prometiam dados de reputação ausentes | Sem filtro acionável quando nenhuma oferta tem evidência externa. |
| Voltar da comparação perdia o contexto | Voltar retorna à busca; remoção individual preserva a seleção restante. |
| Bandeja da comparação cobria telas não relacionadas | Bandeja restrita à tela de resultados. |
| Remoção de desejo podia ocorrer por toque acidental | Diálogo com cancelamento como ação inicial e confirmação explícita. |
| Sem resultado podia parecer uma falha sem saída | Mensagens específicas e ações de editar/limpar para recuperar. |
| Busca lenta sem controle claro | Interromper preserva ofertas já recebidas e informa o estado correto. |
| Pular conteúdo acionava o roteador | Foco no conteúdo sem mudar a rota; navegação com aria-current. |
| Cabeçalhos e conteúdo promocional vazio competiam com produtos | Cabeçalho compacto e anúncios somente quando houver campanha ativa. |

## Roteiro automatizado executado

1. **Layout e navegação por teclado** — Sem rolagem horizontal em320/360/390/600/768; pular para conteúdo não altera rota.
2. **Busca progressiva preserva edição** — O campo mantém texto e foco enquanto chegam novas ofertas.
3. **Filtros e recuperação** — Preço, orçamento, loja e fotos combinam; limpar filtros recupera todas as ofertas; reputação indisponível não vira filtro vazio.
4. **Entrega no contexto da busca** — CEP inválido recebe erro no campo; CEP válido salva sem sair e total com frete ordena as ofertas cotadas.
5. **Comparação e retorno** — Voltar retorna aos resultados; remoção individual preserva seleção restante; bandeja não cobre outras telas.
6. **Diretório sem resultado** — Estado vazio e botão para limpar busca funcionam.
7. **Remoção de desejo** — Cancelamento preserva o desejo; exclusão exige confirmação.
8. **Busca vazia** — Mensagem orienta revisar produto e oferece edição no próprio contexto.
9. **Interrupção** — Interromper preserva resultados parciais e informa o estado correto.
10. **Buscas simultâneas** — Somente a intenção mais recente inicia consulta após confirmação assíncrona.
11. **PT/EN e diálogos** — Rótulos de resultados/entrega traduzidos; Escape fecha diálogo.
12. **Integridade da interface** — Sem erros JS nos fluxos avaliados e sem overflow horizontal nos resultados.
13. **Rota sem sessão** — Resultados sem busca anterior mostram recuperação, sem tela em branco.

Resultado: 13 fluxos passaram, sem erros JavaScript capturados. Layout verificado em320/360/390/600/768px, PT/EN, teclado, estados vazios, cancelamento e entrega. Testes unitários/regressivos:57 passaram, sem skips; matcher Android e JavaScript executados nos mesmos87casos.

## Limites para lançamento

- Nenhum aparelho Android acessível pelo ADB; instalação, rede lenta real, permissões e retomada ainda precisam de teste físico.
- Não houve teste com pessoas representativas do público, leitor de tela Android ou bateria de aparelhos.
- Reclame AQUI, catálogos autorizados ainda pendentes e pagamentos/anúncios não foram ativados.
- Modelo de aprendizado de produção não foi treinado/validado; esta versão aperfeiçoa o modelo de interação e as regras de busca.
- APK debug distribuído para teste, mantendo buscas gratuitas; não houve publicação na Play Store.

## Reprodução

```sh
npm ci
node mobile/setup-test-deps.mjs
npm test
npm run review:ux
```

Os JARs de teste são públicos, verificados por SHA256 e guardados em .tooling, ignorado pelo Git. O review grava JSON/capturas em output/ux-0.11.1; são artefatos de teste. A variável MIZAN_BROWSER_PATH permite selecionar o navegador instalado.

## Correção 0.11.1

A execução no Chromium Linux identificou uma corrida no evento toggle do painel de filtros. O estado aberto agora é lido do DOM antes da atualização; eventos de elementos removidos são ignorados.
