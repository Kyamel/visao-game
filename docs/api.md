# API

## Rotas principais

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `POST` | `/api/run/start` | Inicia uma run e devolve seed, submit token e versoes |
| `POST` | `/api/run/submit` | Submete inputs para validacao autoritativa |
| `GET` | `/api/run/:runId/replay` | Devolve dados de replay de uma run validada |
| `POST` | `/api/auth/register` | Cria conta com senha e email |
| `POST` | `/api/auth/login` | Autentica com username ou email |
| `POST` | `/api/auth/logout` | Encerra a sessao atual |
| `GET` | `/api/auth/session` | Retorna a sessao autenticada atual |
| `POST` | `/api/auth/verify-email` | Reenvia email de verificacao para a conta atual |
| `GET` | `/api/auth/confirm` | Consome token de verificacao de email |
| `GET` | `/api/leaderboard` | Retorna leaderboard arcade, ranked ou institutional |
| `GET` | `/api/leaderboard/me` | Retorna a posicao da run informada |
| `GET` | `/api/player/:playerId` | Retorna perfil publico da conta |
| `GET` | `/api/player/:playerId/runs` | Retorna historico da conta |
| `POST` | `/api/follow` | Segue uma conta autenticada |
| `DELETE` | `/api/follow` | Deixa de seguir uma conta |
| `GET` | `/api/following` | Lista contas seguidas |
| `GET` | `/api/followed` | Lista seguidores |

---

## `POST /api/run/start`

Cria uma run pendente com os parametros autoritativos da simulacao.

Observacoes:

- body e pequeno e passa por limite de 4 KB
- a run nasce com `engineVersion` e `leaderboardVersion`
- o submit token volta em texto cru apenas para o cliente atual

### Request

```json
{
  "clientInfo": {
    "platform": "web",
    "build": "local"
  }
}
```

### Response 200

```json
{
  "runId": "uuid",
  "seed": "string",
  "engineVersion": "2026.04.0",
  "leaderboardVersion": "2026.04.0",
  "tickRate": 60,
  "config": {
    "tickRate": 60,
    "worldWidth": 720,
    "worldHeight": 1280,
    "playerLives": 3
  },
  "submitToken": "opaque-token",
  "startedAt": "ISO-8601"
}
```

---

## `POST /api/run/submit`

Submete o input log. O servidor reexecuta a run usando a engine referenciada em
`run.engine_version`.

Observacoes:

- body passa por limite de 2 MB
- runs autenticadas ignoram nome vindo do cliente
- runs anonimas exigem `anonymousProfile`
- a resposta diferencia rank arcade, rank ranked e rank institucional

### Request

```json
{
  "runId": "uuid",
  "submitToken": "opaque-token",
  "finalTick": 1234,
  "inputs": [
    { "tick": 0, "buttons": 0 },
    { "tick": 1, "buttons": 8 }
  ],
  "anonymousProfile": {
    "name": "Lucas",
    "course": "sistemas-informacao"
  },
  "clientSummary": {
    "score": 1234,
    "durationMs": 20000,
    "reason": "death"
  }
}
```

### Response 200

```json
{
  "success": true,
  "validated": true,
  "result": {
    "runId": "uuid",
    "score": 1234,
    "arcadeRank": 12,
    "rankedRank": 4,
    "institutionalRank": 2,
    "bestRankedScore": 1300,
    "reason": "death",
    "durationTicks": 1200,
    "verified": true,
    "leaderboardKind": "authenticated",
    "playerId": "uuid-or-null"
  }
}
```

### Falha de validacao

```json
{
  "success": false,
  "validated": false
}
```

---

## `GET /api/run/:runId/replay`

Retorna os dados suficientes para reconstruir o replay.

### Response 200

```json
{
  "runId": "uuid",
  "seed": "string",
  "engineVersion": "2026.04.0",
  "config": {
    "tickRate": 60,
    "worldWidth": 720,
    "worldHeight": 1280,
    "playerLives": 3
  },
  "inputs": [{ "tick": 0, "buttons": 0 }],
  "finalTick": 1234,
  "score": 1234,
  "endReason": "death",
  "playerName": "string-or-null",
  "course": "string-or-null"
}
```

---

## Auth

### `POST /api/auth/register`

Cria conta, senha, email principal, sessao e envia verificacao.

### Request

```json
{
  "username": "lucas",
  "course": "sistemas-informacao",
  "email": "lucas@ufop.edu.br",
  "password": "senha-forte"
}
```

### Response 200

```json
{
  "authenticated": true,
  "player": {
    "id": "uuid",
    "username": "lucas",
    "course": "sistemas-informacao",
    "email": "lucas@ufop.edu.br",
    "emailVerified": false,
    "institutional": false
  }
}
```

### `POST /api/auth/login`

### Request

```json
{
  "login": "lucas",
  "password": "senha-forte"
}
```

Tambem aceita email no campo `login`.

### `POST /api/auth/logout`

Response:

```json
{
  "authenticated": false
}
```

### `GET /api/auth/session`

Response:

```json
{
  "authenticated": true,
  "player": {
    "id": "uuid",
    "username": "lucas",
    "course": "sistemas-informacao",
    "email": "lucas@ufop.edu.br",
    "emailVerified": true,
    "institutional": true
  }
}
```

### `POST /api/auth/verify-email`

Reenvia o email de verificacao da conta autenticada atual.

### Response 200

```json
{
  "sent": true
}
```

ou

```json
{
  "sent": false,
  "alreadyVerified": true
}
```

### `GET /api/auth/confirm?token=...`

Consome o token e redireciona:

- sucesso: `/me?verified=true`
- falha: `/auth?verified=false`

---

## `GET /api/leaderboard`

Query params:

- `mode=arcade|ranked|institutional`
- `page=1`
- `version=<leaderboard-version>`

### Response 200

```json
{
  "mode": "arcade",
  "version": "2026.04.0",
  "availableVersions": ["2026.04.0"],
  "entries": [
    {
      "rank": 1,
      "playerId": "uuid-or-null",
      "name": "Lucas",
      "course": "sistemas-informacao",
      "score": 999,
      "verified": true,
      "institutional": true,
      "runId": "uuid",
      "engineVersion": "2026.04.0",
      "leaderboardVersion": "2026.04.0",
      "leaderboardKind": "authenticated"
    }
  ],
  "total": 100,
  "page": 1,
  "perPage": 50
}
```

---

## `GET /api/leaderboard/me?runId=...`

### Response 200

```json
{
  "runId": "uuid",
  "playerId": "uuid-or-null",
  "arcadeRank": 40,
  "rankedRank": 10,
  "institutionalRank": 3
}
```

---

## `GET /api/player/:playerId`

Perfil publico da conta autenticada.

### Response 200

```json
{
  "id": "uuid",
  "name": "Lucas",
  "course": "sistemas-informacao",
  "email": null,
  "emailVerified": true,
  "institutional": true,
  "bestScore": 999,
  "avgScore": 420,
  "totalPlaytimeSecs": 1234,
  "playCount": 12,
  "rankRanked": 4,
  "rankInstitutional": 2,
  "followerCount": 3,
  "isFollowing": false
}
```

Observacao:

- `email` so e exposto quando o perfil carregado e o da propria sessao

---

## `GET /api/player/:playerId/runs?page=1`

### Response 200

```json
{
  "runs": [
    {
      "id": "uuid",
      "score": 120,
      "durationSecs": 45,
      "endReason": "death",
      "finishedAt": "ISO-8601",
      "engineVersion": "2026.04.0",
      "leaderboardVersion": "2026.04.0",
      "leaderboardKind": "authenticated"
    }
  ],
  "total": 40,
  "page": 1,
  "perPage": 20
}
```

---

## Social

### `POST /api/follow`

```json
{
  "followedId": "uuid"
}
```

### `DELETE /api/follow`

```json
{
  "followedId": "uuid"
}
```

### `GET /api/following`

```json
{
  "following": [
    {
      "playerId": "uuid",
      "name": "Lucas",
      "score": 999,
      "leaderboardKind": "authenticated",
      "followedAt": "ISO-8601"
    }
  ]
}
```

### `GET /api/followed`

```json
{
  "followers": [
    {
      "playerId": "uuid",
      "name": "Lucas",
      "score": 999,
      "leaderboardKind": "authenticated",
      "followedAt": "ISO-8601",
      "isFollowing": true
    }
  ]
}
```
