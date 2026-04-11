# API

## Rotas expostas hoje

### Runs

| Metodo | Rota                     | Descricao                 |
| ------ | ------------------------ | ------------------------- |
| `POST` | `/api/run/start`         | inicia uma run            |
| `POST` | `/api/run/submit`        | valida e finaliza uma run |
| `GET`  | `/api/run/:runId/replay` | replay de run validada    |

### Leaderboard e perfil

| Metodo   | Rota                         | Descricao                                   |
| -------- | ---------------------------- | ------------------------------------------- |
| `GET`    | `/api/leaderboard`           | leaderboard arcade, ranked ou institutional |
| `GET`    | `/api/leaderboard/me`        | rank da run informada                       |
| `GET`    | `/api/player/:playerId`      | perfil publico                              |
| `GET`    | `/api/player/:playerId/runs` | historico publico                           |
| `POST`   | `/api/follow`                | seguir conta                                |
| `DELETE` | `/api/follow`                | deixar de seguir                            |
| `GET`    | `/api/following`             | contas seguidas                             |
| `GET`    | `/api/followed`              | seguidores                                  |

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

### `POST /api/run/submit`

Recebe:

- `runId`
- `submitToken`
- `finalTick`
- `inputs`
- `anonymousProfile` quando a run nao e autenticada
- `clientSummary`

O servidor re-simula a run e decide:

- score oficial
- duracao oficial
- end reason
- ranks e leaderboard kind

### `GET /api/run/:runId/replay`

Retorna o necessario para re-simular:

- `seed`
- `config`
- `engineVersion`
- `inputs`
- `finalTick`
- `score`
- `endReason`

## Observacoes

- A identidade autenticada vem da sessao do servidor, nao do payload do cliente.
- A autoridade do score sempre e server-side.
- O contrato exato de DTO pode mudar com a UI, mas essas rotas sao as superficies reais que o projeto usa hoje.
