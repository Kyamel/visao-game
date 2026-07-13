# Arquitetura

## Principio central

O cliente nao e autoridade sobre score, colisao, duracao ou fim da run. O cliente joga, grava input log e envia o resumo final; o servidor reexecuta a mesma simulacao usando a `engine_version` salva na run.

## Stack e superficies

```text
SvelteKit
  -> app principal, paginas, APIs, auth e leaderboard

Phaser 3
  -> renderer do jogo e do replay

Engine compartilhada em TypeScript
  -> gameplay, replay e validacao deterministica

Cloudflare Workers + D1
  -> runtime principal e persistencia

Build only-game estatico
  -> /game offline, sem backend
```

## Regra de responsabilidade

```text
Engine calcula
Phaser renderiza
API orquestra
Banco persiste
```

## Fluxo real de uma run

```text
1. Cliente chama POST /api/run/start
2. Servidor cria a run em status `started` com seed, config e versao da engine
3. Cliente roda a engine localmente e grava apenas mudancas de input
4. Durante a run, o cliente envia `POST /api/run/:runId/chunks` a cada ~60s
5. Servidor valida apenas aquele trecho e salva checkpoint autoritativo
6. O cliente continua jogando e repetindo esse ciclo ate o fim
7. No game over, o cliente chama POST /api/run/submit com o log completo e o resumo final
8. Servidor reaproveita o ultimo checkpoint, simula so o trecho restante e compara claim x simulacao
9. Run vira `validated` ou `rejected`
10. Replay, ranks e leaderboard passam a usar o resultado validado
```

## Estados da run

```text
started -> validated
       \-> rejected
       \-> queued -> processing -> validated
                              \-> rejected
```

- `started`: run criada e ainda recebendo chunks, ou aguardando submit final
- `validated`: resultado oficial persistido
- `rejected`: submit recusado com `validation_error`
- `queued`: submit aceito, aguardando validacao
- `processing`: validacao em andamento

`validation_started_at` existe para permitir reprocessar jobs presos em `processing`.

Na pratica, novas runs tentam fechar de forma sincrona no `submit` final usando o ultimo checkpoint salvo. `queued/processing` continuam existindo como caminho de compatibilidade e fallback.

## Camadas do codigo

### `packages/visao-engine`

- runtime deterministico versionado
- `EngineDefinition`, `registry.ts` e `current.ts`
- sessoes de gameplay, replay e simulacao pura
- multiplas versoes historicas convivendo no repo

Hoje novas runs usam a versao ativa definida em `packages/visao-engine/src/current.ts`. Runs antigas continuam resolvendo a implementacao exata pelo registro.

### `packages/visao-game`

- cenas do Phaser
- HUD, pause, audio, sprites e overlays
- leitura do `EngineFrame` produzido pela engine
- exports de runtime e componentes Svelte consumidos pelo servidor

Phaser nao calcula score nem colisao. Ele so renderiza o frame atual e dispara efeitos visuais/sonoros.

### `src/lib/server`

- auth, sessao e identidade atual
- antiabuse e validacao de payload
- repositorios Drizzle/D1
- servicos de start, submit, leaderboard e validacao
- email e camada social

### `src/routes/(server)` e `src/routes/(server)/api`

- paginas da aplicacao principal
- endpoints HTTP consumidos pela UI e pelo jogo

### `src/routes/game`

- build estatico para `/game`
- usa `adapter-static`
- nao depende de backend nem D1
- nao herda o shell principal com header e footer

## Runtime deterministico versionado

O contrato central da engine fica em `packages/visao-engine/src/definition.ts`.

Cada versao registrada expoe:

- `engineVersion`
- `leaderboardVersion`
- `displayName`
- `replaySupported`
- `defaultConfig`
- `createSession(...)`
- `createReplaySession(...)`
- `simulate(...)`
- `simulateChunk(...)` quando a versao suporta retomada por checkpoint

Hoje a engine ativa para novas runs e `1.2.1`, mas o registro tambem mantem versoes antigas (`1.0.0`, `1.0.1`, `1.1.0`, `1.2.0`, `1.2.1`) para replay e validacao historica.

### O que torna a simulacao reproduzivel

Uma run reproduzivel depende de:

- `seed`
- `config`
- `engine_version`
- `inputs`

O cliente e o servidor executam a mesma regra de jogo. O servidor nao "corrige" o resultado do cliente com heuristica; ele re-simula do zero.

## Replay

Replay nao e video salvo. E re-simulacao deterministica.

### Como funciona

1. `GET /api/run/:runId/replay` busca a run validada
2. o endpoint resolve a engine pela `engine_version` salva
3. o endpoint devolve `seed`, `config`, `engineVersion`, `inputs`, `finalTick`, `score` e metadados publicos
4. `ReplayScene` resolve a mesma engine no cliente
5. o cliente re-simula localmente e renderiza o resultado

Os checkpoints de validacao nao substituem o replay. O replay continua sendo reconstruido a partir da concatenacao dos `run_input_chunks` persistidos.

### Garantias

- replay so existe para run `validated`
- replay so abre se `replaySupported = true`
- uma versao antiga pode continuar reproduzivel mesmo que nao seja mais a engine ativa

## Validacao incremental e fallback assincrono

O projeto agora usa dois caminhos de validacao:

### Caminho principal

- `POST /api/run/:runId/chunks` valida trechos curtos durante a run
- cada chunk salva:
  - inputs crus para replay
  - checkpoint autoritativo em `run_validation_checkpoints`
  - progresso em `runs.last_validated_chunk_index` e `runs.last_validated_tick`
- `POST /api/run/submit` reaproveita o checkpoint mais recente e simula apenas a cauda final

Um detalhe importante do contrato incremental: cada chunk informa `initialButtons`, ou seja, o estado efetivo dos botoes no `fromTick`. Isso evita divergencia quando um botao continua pressionado atravessando a fronteira entre dois chunks.

### Caminho legado / fallback

O projeto nao usa Cloudflare Queues nem Workers KV para a fila de validacao.

Se a run ainda estiver em fluxo antigo ou algum submit cair no caminho assíncrono, a fila continua sendo o proprio estado da tabela `runs`, com estes mecanismos:

- `POST /api/run/submit` pode retornar `queued`
- `platform?.ctx.waitUntil(...)` tenta iniciar o processamento em background
- `GET /api/run/:runId/status` pode disparar novo processamento
- `GET /api/leaderboard` e `GET /api/player/:playerId/runs` tambem podem dar um "empurrao" nas runs pendentes exibidas ao usuario

Nesse caso, `processRunValidationService(...)` ainda:

1. tenta dar claim atomico da run (`queued` ou `processing` stale)
2. carrega inputs de `run_input_chunks`
3. resolve a engine pela `engine_version`
4. roda checks de sanidade do score e duracao
5. re-simula a run
6. compara o claim do cliente com a simulacao oficial
7. persiste score oficial, duracao oficial, hash final e kill stats
8. marca a run como `validated` ou `rejected`

### Antiabuse atual

- limite de `20` starts por minuto por IP hash
- limite de `20` submits por minuto por IP hash
- hash do token de submit
- comparacao deterministica do resultado final

## Leaderboards e ranking

### Modos competitivos

- `arcade`: runs anonimas validadas + melhor run validada de cada conta autenticada
- `ranked`: melhor run validada por conta autenticada
- `institutional`: subconjunto autenticado com email principal verificado `@ufop.edu.br`

### Regras atuais

- so runs `validated` contam para ranking
- o ranking autenticado deduplica por conta, nao por versao
- o endpoint `/api/leaderboard` ainda aceita filtro opcional por `version` para listar recortes
- o calculo de rank em `/api/leaderboard/me` usa a posicao atual da run/conta sem filtrar por versao

### Pendencias visiveis na UI

O usuario autenticado pode ver as proprias runs `queued` ou `processing` em:

- leaderboard (`pendingEntries`)
- historico em `/player/:playerId/runs`, quando o perfil e o proprio usuario
- tela de fim de partida, que faz polling em `/api/run/:runId/status`

Runs pendentes nao expoem replay nem compartilhamento.

## Auth, identidade e camada social

O modelo atual separa claramente:

- conta autenticada (`accounts`, `account_credentials`, `account_emails`, `auth_sessions`)
- run anonima
- perfil publico e sistema de follow

Isso permite:

- jogar sem login no modo arcade
- manter perfil, historico e ranking por conta
- adicionar badge institucional a partir do email principal verificado

## Persistencia

### Banco principal

O runtime principal usa `Cloudflare D1`, tanto em producao quanto no desenvolvimento local via `wrangler` proxy.

### Tabelas principais

- `accounts`
- `account_credentials`
- `account_emails`
- `auth_sessions`
- `known_login_devices`
- `email_verification_tokens`
- `password_reset_tokens`
- `runs`
- `run_input_chunks`
- `run_validation_checkpoints`
- `account_follows`
- `account_kill_stats`
- `failed_login_attempts`
- `rate_limit_attempts`

### Fonte de verdade do schema

- `src/lib/server/db/schema.ts`
- `drizzle/`

## Rotas tecnicas mais importantes

- `POST /api/run/start`
- `POST /api/run/:runId/chunks`
- `POST /api/run/submit`
- `GET /api/run/:runId/status`
- `GET /api/run/:runId/replay`
- `GET /api/leaderboard`
- `GET /api/leaderboard/me`
- `GET /api/player/:playerId/runs`

## Leituras relacionadas

- `docs/api.md`
- `docs/chunked-validation.md`
- `docs/database.md`
- `docs/leaderboards.md`
