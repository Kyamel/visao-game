# API

## Rotas

| Metodo | Rota                                 | Descricao                                        |
| ------ | ------------------------------------ | ------------------------------------------------ |
| `POST` | `/api/run/start`                     | Inicia run e retorna seed + submitToken          |
| `POST` | `/api/run/submit`                    | Submete inputs para validacao e persistencia     |
| `GET`  | `/api/run/:runId/replay`             | Retorna input log de uma run validada            |
| `POST` | `/api/auth/verify-email`             | Solicita magic link de verificacao               |
| `GET`  | `/api/auth/confirm`                  | Confirma magic link                              |
| `GET`  | `/api/leaderboard`                   | Ranking geral ou verificado (paginado)           |
| `GET`  | `/api/leaderboard/me`                | Posicao do jogador pela run                      |
| `GET`  | `/api/player/:playerId`              | Perfil de jogador                                |
| `GET`  | `/api/player/:playerId/runs`         | Historico de runs (paginado)                     |
| `POST` | `/api/follow`                        | Seguir jogador                                   |
| `DELETE` | `/api/follow`                      | Deixar de seguir                                 |
| `GET`  | `/api/following`                     | Lista de jogadores seguidos                      |

---

## Contratos

### `POST /api/run/start`

Cria uma run pendente e retorna os parametros autoritativos da simulacao.

**Request (opcional):**

```json
{
  "clientInfo": {
    "platform": "string",
    "build": "string"
  }
}
```

**Response 200:**

```json
{
  "runId": "uuid",
  "seed": "string",
  "engineVersion": "string",
  "tickRate": 60,
  "config": {
    "tickRate": 60,
    "worldWidth": 720,
    "worldHeight": 1280,
    "playerLives": 3
  },
  "submitToken": "uuid",
  "startedAt": "ISO-8601"
}
```

---

### `POST /api/run/submit`

Submete inputs + dados do jogador. O servidor reexecuta a run e valida o resultado.

**Request:**

```json
{
  "runId": "uuid",
  "submitToken": "uuid",
  "finalTick": 1234,
  "inputs": [{ "tick": 0, "buttons": 0 }],
  "playerId": "uuid | null",
  "playerInfo": {
    "name": "string",
    "course": "engenharia-computacao | engenharia-producao | engenharia-eletrica | sistemas-informacao",
    "email": "string | null"
  },
  "clientSummary": {
    "score": 1234,
    "durationMs": 65432,
    "reason": "death | finished | timeout"
  }
}
```

**Response 200 (falha de validacao):**

```json
{ "success": false, "validated": false }
```

**Response 200 (sucesso):**

```json
{
  "success": true,
  "validated": true,
  "result": {
    "score": 1234,
    "rank": 12,
    "bestScore": 4500,
    "newBest": false,
    "reason": "death",
    "durationTicks": 1250,
    "verified": false,
    "playerId": "uuid"
  }
}
```

**Erros comuns:**

- `400` — runId invalido ou run ja submetida
- `403` — submitToken invalido

---

### `GET /api/run/:runId/replay`

Retorna o input log de uma run validada.

**Response 200:**

```json
{
  "runId": "uuid",
  "seed": "string",
  "engineVersion": "string",
  "config": { "tickRate": 60, "worldWidth": 720, "worldHeight": 1280, "playerLives": 3 },
  "inputs": [{ "tick": 0, "buttons": 0 }],
  "finalTick": 1234,
  "score": 1234,
  "endReason": "death",
  "playerName": "string | null",
  "course": "string | null"
}
```

---

### `POST /api/auth/verify-email`

Solicita verificacao de email institucional.

**Request:**

```json
{ "playerId": "uuid", "email": "fulano@ufop.edu.br" }
```

**Response 200:**

```json
{ "sent": true }
```

---

### `GET /api/auth/confirm?token=...`

Confirma magic link. Retorna redirect (200/302) para a pagina de confirmacao.

---

### `GET /api/leaderboard?mode=geral|verificado&page=1`

**Response 200 (geral):**

```json
{
  "mode": "geral",
  "individual": [
    { "rank": 1, "playerId": "uuid", "name": "string", "course": "string", "score": 999, "verified": false, "runId": "uuid | null" }
  ],
  "total": 100,
  "page": 1,
  "perPage": 50
}
```

**Response 200 (verificado):**

```json
{
  "mode": "verificado",
  "individual": [
    { "rank": 1, "playerId": "uuid", "name": "string", "course": "string", "score": 999, "verified": true, "runId": "uuid | null" }
  ],
  "courses": [
    { "course": "engenharia-computacao", "top": [{ "rank": 1, "playerId": "uuid", "name": "string", "score": 999, "verified": true, "runId": "uuid | null" }] }
  ],
  "total": 100,
  "page": 1,
  "perPage": 50
}
```

---

### `GET /api/leaderboard/me?runId=uuid`

```json
{
  "name": "string",
  "course": "string",
  "score": 123,
  "bestScore": 456,
  "verified": false,
  "rankGeral": 40,
  "rankVerificado": null,
  "runId": "uuid",
  "playerId": "uuid"
}
```

---

### `GET /api/player/:playerId`

```json
{
  "id": "uuid",
  "name": "string",
  "course": "string",
  "verified": false,
  "bestScore": 999,
  "avgScore": 420,
  "totalPlaytimeSecs": 1234,
  "playCount": 12,
  "rankGeral": 25,
  "followerCount": 3,
  "isFollowing": false
}
```

---

### `GET /api/player/:playerId/runs?page=1`

```json
{
  "runs": [
    { "id": "uuid", "score": 120, "durationSecs": 45, "endReason": "death", "finishedAt": "ISO-8601" }
  ],
  "total": 40,
  "page": 1,
  "perPage": 50
}
```

---

### `POST /api/follow`

```json
{ "followerId": "uuid", "followedId": "uuid" }
```

Response:

```json
{ "following": true }
```

### `DELETE /api/follow`

```json
{ "followerId": "uuid", "followedId": "uuid" }
```

Response:

```json
{ "following": false }
```

---

### `GET /api/following?followerId=uuid`

```json
{
  "following": [
    {
      "rank": 1,
      "playerId": "uuid",
      "name": "string",
      "course": "string",
      "score": 999,
      "verified": true,
      "runId": "uuid | null",
      "followedAt": "ISO-8601"
    }
  ]
}
```
