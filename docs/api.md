# API

## Rotas

| Método | Rota                     | Descrição                                            | Auth                      |
| ------ | ------------------------ | ---------------------------------------------------- | ------------------------- |
| `POST` | `/api/run/start`         | Inicia sessão, cria player se novo                   | —                         |
| `POST` | `/api/run/submit`        | Submete score final com validação                    | `runId` no body           |
| `POST` | `/api/auth/verify-email` | Solicita magic link para e-mail institucional        | `playerId` no body        |
| `GET`  | `/api/auth/confirm`      | Confirma magic link e marca e-mail como verificado   | `?token=`                 |
| `GET`  | `/api/leaderboard`       | Top 10 geral + top 10 verificado + ranking por curso | `?mode=geral\|verificado` |
| `GET`  | `/api/leaderboard/me`    | Posição do jogador atual                             | `?runId=`                 |

---

## Contratos

### `POST /api/run/start`

Cria um jogador (ou faz upsert por e-mail se fornecido) e abre uma nova run.

**Request:**

```json
{
	"name": "string",
	"course": "engenharia-computacao | engenharia-producao | engenharia-eletrica | sistemas-informacao",
	"email": "string | null"
}
```

**Lógica de upsert:**

- Se `email` não fornecido → cria player anônimo
- Se `email` com `@ufop.edu.br` → upsert por e-mail; se já existe, retorna o `playerId` existente
- Se `email` com outro domínio → aceita, mas `email_verified` nunca será `true`

**Response `200`:**

```json
{
	"runId": "uuid",
	"playerId": "uuid",
	"emailPendingVerification": true
}
```

**Erros:**

- `400` — campos ausentes, curso inválido ou e-mail malformado
- `429` — rate limit excedido (máx. 10 runs/hora por IP)

---

### `POST /api/auth/verify-email`

Solicita o envio de um magic link para o e-mail informado.

**Request:**

```json
{
	"playerId": "uuid",
	"email": "fulano@ufop.edu.br"
}
```

**Response `200`:**

```json
{ "sent": true }
```

**Comportamento:**

- Valida que o `email` termina com `@ufop.edu.br`
- Gera token único com TTL de 30 min, salvo em `email_verification_tokens`
- Envia e-mail com link: `desafio.visaojunior.com.br/api/auth/confirm?token=<token>`
- Idempotente: reenvio cancela token anterior

**Erros:**

- `400` — e-mail não é `@ufop.edu.br`
- `409` — e-mail já verificado por outra conta

---

### `GET /api/auth/confirm?token=<token>`

Confirma o magic link e vincula o e-mail à conta.

**Response:** redirect para `/desafio?verified=true`

**Comportamento:**

- Valida token não expirado e não usado
- Seta `email_verified = true` e `email_verified_at` no player
- Marca token como usado

**Erro:** token expirado ou já usado → redirect para `/desafio?verified=false`

---

### `POST /api/run/submit`

Finaliza a run. Aplica anti-fraude antes de persistir.

**Request:**

```json
{
	"runId": "uuid",
	"score": 42,
	"duration": 95
}
```

**Response `200`:**

```json
{
	"accepted": true,
	"newBest": false,
	"bestScore": 55,
	"verified": true
}
```

O campo `verified` indica se o jogador tem e-mail institucional confirmado (útil para exibir badge na UI).

**Erros:**

- `400` — runId inválido ou já submetido
- `422` — score rejeitado pelo anti-fraude (sem detalhe exposto ao cliente)

---

### `GET /api/leaderboard?mode=geral`

Retorna ranking individual. `mode` pode ser `geral` (padrão) ou `verificado`. Cache de 30s por modo.

**`mode=geral`** — todos os jogadores:

```json
{
	"mode": "geral",
	"individual": [
		{ "rank": 1, "name": "string", "course": "string", "score": 999, "verified": false }
	]
}
```

**`mode=verificado`** — apenas `@ufop.edu.br` confirmados, inclui ranking por curso:

```json
{
	"mode": "verificado",
	"individual": [
		{
			"rank": 1,
			"name": "string",
			"course": "engenharia-computacao",
			"score": 999,
			"verified": true
		}
	],
	"courses": [
		{ "rank": 1, "course": "engenharia-computacao", "total_score": 4500, "player_count": 12 }
	]
}
```

> `courses` só é retornado no modo `verificado`.

---

### `GET /api/leaderboard/me?runId=uuid`

Retorna a posição do jogador em ambos os rankings.

**Response `200`:**

```json
{
	"name": "string",
	"course": "engenharia-computacao",
	"score": 210,
	"verified": true,
	"rankGeral": 47,
	"rankVerificado": 12
}
```

Se não verificado, `rankVerificado` é `null`.

---

## Modelo de Dados

### Tabela `players`

| Coluna              | Tipo                 | Descrição                               |
| ------------------- | -------------------- | --------------------------------------- |
| `id`                | `text` (UUID)        | PK                                      |
| `name`              | `text`               | Nome do jogador                         |
| `course`            | `text` (enum)        | Um dos 4 cursos fixos                   |
| `email`             | `text` (nullable)    | E-mail opcional; UNIQUE quando não nulo |
| `email_verified`    | `integer` (0/1)      | `true` se magic link confirmado         |
| `email_verified_at` | `integer` (nullable) | Unix timestamp da confirmação           |
| `best_score`        | `integer`            | Melhor score histórico                  |
| `play_count`        | `integer`            | Total de partidas jogadas               |
| `created_at`        | `integer`            | Unix timestamp                          |

> UNIQUE parcial no D1/SQLite:
>
> ```sql
> CREATE UNIQUE INDEX idx_players_email ON players(email) WHERE email IS NOT NULL;
> ```

### Tabela `runs`

| Coluna             | Tipo                 | Descrição                 |
| ------------------ | -------------------- | ------------------------- |
| `id`               | `text` (UUID)        | PK                        |
| `player_id`        | `text`               | FK → `players.id`         |
| `score`            | `integer`            | Score da partida          |
| `duration_seconds` | `integer`            | Duração da sessão         |
| `ip_hash`          | `text`               | Hash do IP (privacidade)  |
| `created_at`       | `integer`            | Unix timestamp (abertura) |
| `submitted_at`     | `integer` (nullable) | Unix timestamp do submit  |

### Tabela `email_verification_tokens`

| Coluna       | Tipo                 | Descrição                   |
| ------------ | -------------------- | --------------------------- |
| `id`         | `text` (UUID)        | PK                          |
| `player_id`  | `text`               | FK → `players.id`           |
| `email`      | `text`               | E-mail alvo da verificação  |
| `token`      | `text`               | Token único (hash seguro)   |
| `expires_at` | `integer`            | Unix timestamp (TTL 30 min) |
| `used_at`    | `integer` (nullable) | Nulo se ainda válido        |

### Cursos válidos (enum Zod + schema)

```typescript
const COURSES = [
  "engenharia-computacao",
  "engenharia-producao",
  "engenharia-eletrica",
  "sistemas-informacao",
] as const;
```

### Queries de ranking

**Leaderboard geral (top 10):**

```sql
SELECT name, course, best_score, email_verified
FROM players
ORDER BY best_score DESC
LIMIT 10;
```

**Leaderboard verificado (top 10):**

```sql
SELECT name, course, best_score
FROM players
WHERE email_verified = 1
ORDER BY best_score DESC
LIMIT 10;
```

**Ranking por curso (só verificados):**

```sql
SELECT
  course,
  SUM(best_score)  AS total_score,
  COUNT(id)        AS player_count,
  MAX(best_score)  AS top_score
FROM players
WHERE email_verified = 1
GROUP BY course
ORDER BY total_score DESC;
```

**Posição no ranking geral:**

```sql
SELECT COUNT(*) + 1 AS rank
FROM players
WHERE best_score > (SELECT best_score FROM players WHERE id = ?);
```

---

## Anti-Fraude

| Regra                     | Implementação                                                             |
| ------------------------- | ------------------------------------------------------------------------- |
| **Rate limit por IP**     | `CF-Connecting-IP` — máx. 10 runs/hora, contado em D1                     |
| **Score plausível**       | `score ≤ floor(duration_seconds / 2)` — rejeitado silenciosamente         |
| **Duração máxima**        | Runs com `duration > 1800s` (30 min) rejeitadas                           |
| **Run expirada**          | Submit após 2h do `created_at` da run é rejeitado                         |
| **Idempotência**          | `runId` já submetido é ignorado                                           |
| **E-mail único**          | Índice parcial UNIQUE em `players.email` — 1 conta por e-mail             |
| **Token de verificação**  | TTL de 15 min; token invalidado após uso                                  |
| **Domínio institucional** | Apenas `@ufop.edu.br` entra no leaderboard verificado e ranking por curso |

> Scores rejeitados retornam `{ "accepted": false }` sem expor o motivo ao cliente.
