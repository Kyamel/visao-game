> **Princípio central:** o cliente nunca é autoridade sobre o score. Ele envia um log de inputs. O servidor reexecuta a simulação e decide o resultado.

---

## Visão Geral

```text
Frontend (SvelteKit)
   └─ embute o cliente do jogo

Game Client
   ├─ executa a engine determinística localmente
   ├─ registra inputs por tick
   └─ usa Phaser apenas para renderizar

Backend (SvelteKit serverless)
   ├─ inicia runs e emite seed
   ├─ recebe log de inputs
   ├─ reexecuta a engine no servidor
   ├─ valida integridade da run
   └─ persiste score oficial

Database (Cloudflare D1 / SQLite)
   ├─ players
   ├─ runs
   └─ run_input_chunks
```

A base do sistema é uma **game engine determinística e step-based**, compartilhada entre cliente e servidor.

- **No cliente**, ela dirige o estado do jogo que o Phaser renderiza.
- **No servidor**, ela reexecuta e valida a run enviada pelo jogador.

O Phaser não é a fonte da verdade da lógica do jogo. Ele apenas exibe visualmente o estado produzido pela engine.

---

## Regra Importante

```
Engine calcula
Phaser renderiza
UI reage
```

O cliente **nunca** é autoridade sobre:

- score final
- duração oficial
- eventos de colisão
- power-ups obtidos
- término da run

Tudo isso emerge da simulação da engine no servidor.

---

## Fluxo Completo da Run

```text
1.  Usuário entra em /play
2.  Frontend chama POST /api/run/start
3.  Backend cria run pendente e retorna:
      runId, seed, engineVersion, config, submitToken
4.  Cliente inicializa a engine com esses dados
5.  Phaser renderiza o estado produzido pela engine
6.  Inputs do jogador são gravados por tick
7.  Ao terminar, cliente envia log de inputs
8.  Backend reexecuta a run inteira
9.  Backend calcula score oficial
10. Backend persiste resultado
11. Leaderboard é atualizado
12. Cliente recebe score validado pelo servidor
```

---

## Engine Determinística

A engine roda em **ticks discretos** (60 ticks/segundo). Com a mesma seed, versão, config e sequência de inputs, o resultado é sempre idêntico.

### Entradas

```ts
type EngineConfig = {
  tickRate: 60;
  levelVersion: string;
  gameMode: 'normal';
  difficulty: string;
};

type RunContext = {
  runId: string;
  seed: string;
  engineVersion: string;
  config: EngineConfig;
};

type InputFrame = {
  tick: number;
  buttons: number; // bitmask
};
```

### Saída da Simulação

```ts
type SimulationResult = {
  finalTick: number;
  score: number;
  distance: number;
  reason: 'death' | 'finished' | 'timeout' | 'invalid';
  collectedItems: number;
  collisions: number;
  hash: string; // checksum do estado final para auditoria
};
```

### Inputs como Bitmask

Apenas frames com mudança de input precisam ser enviados — o servidor reconstrói os ticks intermediários.

```ts
enum InputBits {
  Up     = 1 << 0,
  Down   = 1 << 1,
  Left   = 1 << 2,
  Right  = 1 << 3,
  Action = 1 << 4,
}

// Exemplo de log compacto (apenas frames com mudança)
[
  { "tick": 0,  "buttons": 8  },
  { "tick": 12, "buttons": 0  },
  { "tick": 20, "buttons": 16 }
]
```

---

## Estrutura de Pastas

```
src/
├── lib/
│   └── server/
│       ├── db/
│       │   ├── schema.ts               # Tabelas Drizzle
│       │   └── client.ts               # Instância D1 via binding
│       │
│       ├── engine/
│       │   ├── core.ts                 # Engine determinística (shared client/server)
│       │   ├── types.ts                # EngineConfig, InputFrame, SimulationResult
│       │   └── validator.ts            # Reexecução + validação de integridade
│       │
│       ├── repositories/
│       │   ├── player-repository.ts
│       │   ├── run-repository.ts
│       │   └── ranking-repository.ts
│       │
│       ├── services/
│       │   ├── create-run.service.ts
│       │   ├── submit-run.service.ts   # Orquestra reexecução + persistência
│       │   └── get-leaderboard.service.ts
│       │
│       ├── validation/
│       │   ├── create-run.schema.ts
│       │   └── submit-run.schema.ts
│       │
│       ├── antiabuse/
│       │   ├── score-rules.ts
│       │   └── fingerprint.ts
│       │
│       └── dto/
│           ├── run.dto.ts
│           └── ranking.dto.ts
│
└── routes/
    └── api/
        ├── run/
        │   ├── start/+server.ts        # POST — cria run, emite seed
        │   └── submit/+server.ts       # POST — recebe inputs, reexecuta, valida
        ├── auth/
        │   ├── verify-email/+server.ts # POST — solicita magic link
        │   └── confirm/+server.ts      # GET  — confirma token
        └── leaderboard/
            ├── +server.ts              # GET  — geral ou verificado (?mode=)
            └── me/+server.ts           # GET  — posição do jogador atual
```

---

## API

### `POST /api/run/start`

Cria uma run pendente e retorna os parâmetros autoritativos da simulação.

**Request:**

```json
{
	"name": "Lucas",
	"course": "sistemas-informacao",
	"email": "lucas@ufop.edu.br",
	"clientInfo": {
		"platform": "web",
		"build": "2026.03.24"
	}
}
```

**Response `200`:**

```json
{
	"runId": "run_01HXYZ",
	"seed": "8a91d4c2f3ab...",
	"engineVersion": "1.0.0",
	"tickRate": 60,
	"config": {
		"gameMode": "normal",
		"difficulty": "default",
		"levelVersion": "campus-v1"
	},
	"submitToken": "opaque_token",
	"startedAt": "2026-03-24T21:10:00Z"
}
```

O `submitToken` dificulta submissões forjadas de runs inexistentes sem exigir auth completa.

---

### `POST /api/run/submit`

Finaliza a run. O `clientSummary` é apenas telemetria — o score oficial vem da simulação do servidor.

**Request:**

```json
{
	"runId": "run_01HXYZ",
	"submitToken": "opaque_token",
	"finalTick": 1842,
	"inputs": [
		{ "tick": 0, "buttons": 2 },
		{ "tick": 4, "buttons": 0 },
		{ "tick": 20, "buttons": 8 }
	],
	"clientSummary": {
		"score": 1234,
		"durationMs": 30700,
		"reason": "death"
	}
}
```

**Response `200`:**

```json
{
	"success": true,
	"validated": true,
	"result": {
		"score": 1210,
		"rank": 8,
		"bestScore": 1400,
		"reason": "death",
		"durationTicks": 1842
	}
}
```

**O que o servidor valida:**

- run existe, está `started` e o token bate
- run ainda não foi submetida
- `engineVersion` correta
- ticks monotônicos e sem repetição inválida
- número de inputs plausível para a duração
- `finalTick` dentro do limite máximo
- reexecução da engine sem erro

---

### `GET /api/leaderboard?mode=geral|verificado`

**`mode=geral`:**

```json
{
	"mode": "geral",
	"individual": [
		{ "rank": 1, "name": "João", "course": "sistemas-informacao", "score": 9999, "verified": false }
	]
}
```

**`mode=verificado`** — inclui ranking por curso, apenas `@ufop.edu.br` confirmados:

```json
{
	"mode": "verificado",
	"individual": [
		{ "rank": 1, "name": "João", "course": "sistemas-informacao", "score": 9999, "verified": true }
	],
	"courses": [
		{ "rank": 1, "course": "engenharia-computacao", "total_score": 4500, "player_count": 12 }
	]
}
```

---

### `GET /api/leaderboard/me?runId=uuid`

```json
{
	"name": "Lucas",
	"course": "sistemas-informacao",
	"score": 1210,
	"verified": true,
	"rankGeral": 47,
	"rankVerificado": 12
}
```

`rankVerificado` é `null` se o jogador não tiver e-mail confirmado.

---

## Modelo de Dados

### `players`

```sql
CREATE TABLE players (
  id                 TEXT PRIMARY KEY,
  name               TEXT NOT NULL,
  course             TEXT NOT NULL,
  email              TEXT,
  email_verified     INTEGER NOT NULL DEFAULT 0,
  email_verified_at  TEXT,
  best_score         INTEGER NOT NULL DEFAULT 0,
  play_count         INTEGER NOT NULL DEFAULT 0,
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL
);

CREATE UNIQUE INDEX idx_players_email
  ON players(email) WHERE email IS NOT NULL;
```

---

### `runs`

```sql
CREATE TABLE runs (
  id            TEXT PRIMARY KEY,
  player_id     TEXT,
  status        TEXT NOT NULL,    -- started | submitted | validated | rejected | expired

  seed              TEXT NOT NULL,
  engine_version    TEXT NOT NULL,
  tick_rate         INTEGER NOT NULL,
  config_json       TEXT NOT NULL,
  submit_token_hash TEXT NOT NULL,

  started_at    TEXT NOT NULL,
  submitted_at  TEXT,
  finished_at   TEXT,

  final_tick              INTEGER,
  official_score          INTEGER,
  official_duration_ticks INTEGER,
  end_reason              TEXT,

  -- telemetria do cliente (não autoritativa)
  client_score       INTEGER,
  client_duration_ms INTEGER,

  suspicion_flags  TEXT,
  validation_error TEXT,

  input_mode   TEXT NOT NULL DEFAULT 'full_submit', -- full_submit | chunked
  input_count  INTEGER NOT NULL DEFAULT 0,

  created_ip_hash TEXT,
  user_agent      TEXT,

  FOREIGN KEY (player_id) REFERENCES players(id)
);
```

---

### `run_input_chunks`

```sql
CREATE TABLE run_input_chunks (
  id           TEXT PRIMARY KEY,
  run_id       TEXT NOT NULL,
  chunk_index  INTEGER NOT NULL,
  from_tick    INTEGER NOT NULL,
  to_tick      INTEGER NOT NULL,
  input_count  INTEGER NOT NULL,
  payload_json TEXT NOT NULL,
  payload_hash TEXT,
  created_at   TEXT NOT NULL,
  FOREIGN KEY (run_id) REFERENCES runs(id)
);
```

Modelar inputs em chunks desde o início deixa a arquitetura mais flexível, mesmo que no MVP tudo seja enviado no submit final via `inputs_json` inline na `runs`.

---

### `email_verification_tokens`

```sql
CREATE TABLE email_verification_tokens (
  id         TEXT PRIMARY KEY,
  player_id  TEXT NOT NULL,
  email      TEXT NOT NULL,
  token      TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  FOREIGN KEY (player_id) REFERENCES players(id)
);
```

---

### `leaderboard_entries` _(opcional — materializado)_

Para o MVP com D1, o ranking pode ser calculado por query em cima de `runs`. Materializar apenas se necessário.

```sql
CREATE TABLE leaderboard_entries (
  id          TEXT PRIMARY KEY,
  player_id   TEXT NOT NULL,
  best_score  INTEGER NOT NULL,
  best_run_id TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players(id),
  FOREIGN KEY (best_run_id) REFERENCES runs(id)
);
```

---

## Estados da Run

```text
started → chunking → submitted → validated
                              ↘ rejected
       → expired  (abandonada ou TTL excedido)
```

| Status      | Descrição                           |
| ----------- | ----------------------------------- |
| `started`   | Run criada, aguardando jogo         |
| `chunking`  | Recebendo chunks de input           |
| `submitted` | Cliente finalizou envio             |
| `validated` | Servidor simulou e aceitou          |
| `rejected`  | Inválida, fraudulenta ou corrompida |
| `expired`   | Abandonada ou TTL excedido          |

---

## Anti-Cheat

| Regra                               | Implementação                                    |
| ----------------------------------- | ------------------------------------------------ |
| Engine determinística compartilhada | Score calculado no servidor via reexecução       |
| Seed gerada no servidor             | Cliente não pode escolher seed vantajosa         |
| `submitToken`                       | Dificulta forja de runs inexistentes             |
| Ticks monotônicos                   | Nenhum tick negativo ou repetido fora das regras |
| `engineVersion` exata               | Runs com versão incompatível são rejeitadas      |

---

## Cursos Válidos

```typescript
const COURSES = [
  "engenharia-computacao",
  "engenharia-producao",
  "engenharia-eletrica",
  "sistemas-informacao",
  "inteligencia-artificial"
] as const;

type Course = typeof COURSES[number];
```

---

## Plano de MVP (7 dias)

Começar simples. Os inputs podem ir inline na `runs` no início e ser extraídos para `run_input_chunks` depois se necessário.

**Endpoints mínimos:**

- `POST /api/run/start`
- `POST /api/run/submit`
- `GET /api/leaderboard`
- `GET /api/leaderboard/me`

**Tabelas mínimas:**

- `players`
- `runs` (com `inputs_json` inline)
