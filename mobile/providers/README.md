# RA Data Hub — integração de servidor preparada

Documentação consultada: https://dados.reclameaqui.com.br/ e https://solucoes.reclameaqui.com.br/data-hub . Nenhuma conta ou contratação realizada; sem credencial real ou teste de produção. A conta comum não equivale a acesso Data Hub.

Copiar os nomes de variáveis de `.env.example` para ambiente protegido; não inserir valores reais no APK, docs ou Git. `node --env-file=.env mobile/providers/check-ra.mjs` imprime apenas prontidão, sem chave. `node --env-file=.env mobile/providers/check-ra.mjs lookup short-name` faz uma consulta explícita de empresa; verificar custo/licença antes. Não há leitura automática de `.env` nem endpoint público implantado.

`RaDataHub.reputation(binding)` exige `RA_DISPLAY_LICENSED`/displayLicensed, lista contratada de company IDs e vínculo administrativo revisado: storeId, sellerId, companyId, cnpj, identityConfirmed e sourceUrl da empresa no RA. Não aceitar esses vínculos de um cliente não confiável. O nome do seller sozinho não comprova CNPJ. Uma página RA pode representar um grupo; confirmar escopo antes de atribuir a um vendedor específico.

O adaptador usa Authentication e GET company / POST reputation (consulta), período 180 dias; cache de 24h por empresa, preserva checkedAt/data_extracao, recusa identidade incorreta/dados >30dias. Extrai indicadores agregados, sem textos ou identidades de reclamantes e sem taxa inventada de falha de entrega. Não realiza descoberta automática de empresas; a allowlist limita abrangência de consultas.

Próximos passos obrigatórios: validar resposta real e licença, vincular vendedor/empresa, implantar backend com autenticação, controles de abuso e limites contratuais, integrar uma URL HTTPS ao APK e testar no aparelho. O adaptador local não equivale a um serviço já conectado ao Mizan.
