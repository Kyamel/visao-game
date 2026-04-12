# API

## Rotas expostas hoje

### Runs

| Metodo | Rota                     | Descricao                                             |
| ------ | ------------------------ | ----------------------------------------------------- |
| `POST` | `/api/run/start`         | inicia uma run e devolve seed/config/versao           |
| `POST` | `/api/run/submit`        | salva inputs e enfileira a validacao                  |
| `GET`  | `/api/run/:runId/status` | consulta o estado da validacao e pode reativar a fila |
| `GET`  | `/api/run/:runId/replay` | replay de run validada                                |

### Leaderboard e perfil

| Metodo   | Rota                         | Descricao                                             |
| -------- | ---------------------------- | ----------------------------------------------------- |
| `GET`    | `/api/leaderboard`           | leaderboard `arcade`, `ranked` ou `institutional`     |
| `GET`    | `/api/leaderboard/me`        | ranks atuais de uma run validada                      |
| `GET`    | `/api/player/:playerId`      | perfil publico                                        |
| `GET`    | `/api/player/:playerId/runs` | historico; inclui pendentes quando o perfil e do dono |
| `POST`   | `/api/follow`                | seguir conta                                          |
| `DELETE` | `/api/follow`                | deixar de seguir                                      |
| `GET`    | `/api/following`             | contas seguidas                                       |
| `GET`    | `/api/followed`              | seguidores                                            |

### Auth

| Metodo   | Rota                               | Descricao                      |
| -------- | ---------------------------------- | ------------------------------ |
| `POST`   | `/api/auth/register`               | cadastro                       |
| `POST`   | `/api/auth/login`                  | login com username ou email    |
| `POST`   | `/api/auth/logout`                 | logout da sessao atual         |
| `GET`    | `/api/auth/session`                | sessao autenticada atual       |
| `POST`   | `/api/auth/verify-email`           | reenviar verificacao           |
| `GET`    | `/api/auth/confirm`                | confirmar email                |
| `POST`   | `/api/auth/password-reset/request` | solicitar reset de senha       |
| `POST`   | `/api/auth/password-reset/confirm` | concluir reset                 |
| `GET`    | `/api/auth/devices`                | listar dispositivos conhecidos |
| `DELETE` | `/api/auth/devices/:deviceId`      | remover dispositivo            |
| `GET`    | `/api/auth/sessions`               | listar sessoes                 |
| `DELETE` | `/api/auth/sessions/:sessionId`    | encerrar sessao                |

## Contratos importantes

### `POST /api/run/start`

Retorna os parametros autoritativos da run:

- `runId`
- `seed`
- `engineVersion`
- `leaderboardVersion`
- `tickRate`
- `config`
- `submitToken`
- `startedAt`

### `POST /api/run/submit`

Recebe:

- `runId`
- `submitToken`
- `finalTick`
- `inputs`
- `anonymousProfile` quando a run nao e autenticada
- `clientSummary`

Comportamento atual:

1. valida payload e token
2. salva `run_input_chunks`
3. troca a run para `queued`
4. retorna rapido
5. agenda `processRunValidationService(...)` via `waitUntil` quando possivel

A resposta pode vir em dois formatos:

- pendente: `validated = false`, `validationStatus = queued|processing`, `queueDepth`
- validada: `validated = true`, ranks preenchidos

### `GET /api/run/:runId/status`

Retorna o mesmo shape de submit, mas para consulta posterior.

Se a run estiver em `queued` ou `processing`, o endpoint pode tentar disparar de novo o processador de validacao.

### `GET /api/run/:runId/replay`

Retorna o necessario para re-simular:

- `runId`
- `seed`
- `config`
- `engineVersion`
- `inputs`
- `finalTick`
- `score`
- `endReason`
- `playerName`
- `course`

Regras:

- 404 se a run nao existir
- 404 se a run ainda nao estiver `validated`
- 409 se a versao da engine nao suportar replay

### `GET /api/leaderboard`

Query params usados hoje:

- `mode=arcade|ranked|institutional`
- `page`
- `version` opcional
- `course` opcional, para `institutional`

Resposta:

- `entries`: apenas runs validadas
- `pendingEntries`: runs `queued` ou `processing` do usuario autenticado atual
- `availableVersions`: versoes observadas nas runs validadas

### `GET /api/leaderboard/me`

Recebe `runId` e devolve:

- `arcadeRank`
- `rankedRank`
- `institutionalRank`

A run precisa estar validada. O calculo de rank atual nao filtra por `version`.

### `GET /api/player/:playerId/runs`

- para terceiros: so runs `validated`
- para o proprio usuario autenticado: tambem inclui `queued` e `processing`

## Observacoes

- A identidade autenticada vem da sessao do servidor, nunca do payload do cliente.
- A autoridade do score e sempre server-side.
- O projeto nao usa fila externa hoje; a fila de validacao vive no estado da tabela `runs`.
