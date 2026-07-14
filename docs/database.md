# Database

## Banco principal

O runtime principal usa `Cloudflare D1`.

No desenvolvimento local, `createDb(...)` usa o binding local do Wrangler (`getPlatformProxy`) e persiste em `.wrangler/state/v3/d1`.

O build only-game nao usa banco.

## Tabelas principais

| Tabela                      | Papel                                                        |
| --------------------------- | ------------------------------------------------------------ |
| `accounts`                  | identidade autenticada                                       |
| `account_credentials`       | hash de senha                                                |
| `account_emails`            | email principal, verificacao e badge institucional           |
| `auth_sessions`             | sessoes persistidas                                          |
| `known_login_devices`       | dispositivos conhecidos                                      |
| `email_verification_tokens` | verificacao de email                                         |
| `password_reset_tokens`     | reset de senha                                               |
| `runs`                      | ciclo completo da run: start, fila, validacao, score, replay |
| `run_input_chunks`          | input log persistido                                         |
| `account_follows`           | social                                                       |
| `account_kill_stats`        | estatisticas acumuladas por conta                            |
| `failed_login_attempts`     | rate limit de login                                          |
| `rate_limit_attempts`       | rate limit persistido por namespace/chave                    |

## Relacoes

```text
accounts 1---1 account_credentials
accounts 1---N account_emails
accounts 1---N auth_sessions
accounts 1---N known_login_devices
accounts 1---N runs
account_emails 1---N email_verification_tokens
account_emails 1---N password_reset_tokens
runs 1---N run_input_chunks
accounts N---N accounts via account_follows
accounts 1---1 account_kill_stats
```

## `runs`: o centro do fluxo competitivo

Campos importantes:

- `status`
- `identity_kind`
- `leaderboard_name`
- `leaderboard_course`
- `leaderboard_version`
- `seed`
- `engine_version`
- `tick_rate`
- `config_json`
- `submit_token_hash`
- `started_at`
- `submitted_at`
- `validation_started_at`
- `finished_at`
- `final_tick`
- `official_score`
- `official_duration_ticks`
- `client_score`
- `client_duration_ms`
- `validation_error`
- `final_state_hash`
- `kill_stats_json`

### Estados usados hoje

```text
started
queued
processing
validated
rejected
```

## `run_input_chunks`

Os inputs ficam em `payload_json`, com:

- `run_id`
- `chunk_index`
- `from_tick`
- `to_tick`
- `input_count`

Hoje o projeto grava um unico chunk por submit, mas o schema ja suporta chunking real se isso virar necessario.

## Indices importantes

O schema atual tem indices relevantes para:

- busca de runs por conta e status
- ordenacao de placar por score
- filtro por `leaderboard_version`
- rate limit por `created_ip_hash` em `started_at` e `submitted_at`

A fonte de verdade desses indices e `src/lib/server/db/schema.ts`.

## Migrations

### Pasta oficial

`drizzle/`

Ela vale para:

- `pnpm run db:d1:apply:local`
- `pnpm run db:d1:apply:remote`

### Ordem das migrations

Use:

- `drizzle/meta/_journal.json` para ordem aplicada
- `src/lib/server/db/schema.ts` para o schema atual em codigo

Nao trate uma migration antiga como "baseline definitiva" sem conferir o estado atual do journal.

## Backup e restauracao

### Exportar o banco remoto

```bash
wrangler d1 export visao-game-db --remote --output=./dump.sql
```

### Restaurar no D1 local

```bash
rm -rf .wrangler/state/v3/d1
wrangler d1 execute visao-game-db --local --file=./dump.sql
```

## Observacoes importantes

- O runtime principal espera um binding `D1`.
- Em producao sem binding, `createDb(...)` falha cedo.
- Se voce importar um dump por cima de um banco local ja inicializado, pode bater erro em tabelas internas como `d1_migrations`.
