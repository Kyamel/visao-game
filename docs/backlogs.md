# Backlog

## Entregue

- Engine deterministica compartilhada entre cliente, replay e servidor
- Registry de multiplas versoes da engine
- Replay por input log em `/api/run/:runId/replay`
- Submit assincrono com fila no proprio banco (`queued`/`processing`)
- Polling de status em `/api/run/:runId/status`
- Leaderboard com indicacao de run pendente
- Historico do proprio usuario com runs pendentes
- Perfis de jogador, follow e followers
- Auth com sessao, verificacao de email e reset de senha
- Badge institucional por email principal verificado `@ufop.edu.br`
- Build standalone para `/game`

## Proximas evolucoes sugeridas

- Validacao incremental por chunk com checkpoint autoritativo no D1
- Compressao ou chunking real do input log no D1
- Observabilidade da fila de validacao (tempo medio, rejeicoes, stale claims)
- Fila externa dedicada se o volume justificar sair de `waitUntil` + D1
- Painel administrativo para moderacao, export e suporte
- Separar no futuro `leaderboard_version` de temporadas/regras competitivas, se isso deixar de acompanhar a `engine_version`

## Evolucao SaaS sugerida

- Extrair interfaces genericas de simulacao para um pacote interno de SDK deterministico
- Adaptar o Visao Game para consumir o SDK sem alterar comportamento
- Criar CLI experimental com `check`, `bundle` e `deploy`
- Definir artifact JS imutavel por hash e manifest de build
- Projetar sandbox de execucao server-side sem `eval` no processo principal
- Generalizar runs, checkpoints, replay e leaderboards para multi-tenant
