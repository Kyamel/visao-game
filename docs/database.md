# Database

## Banco principal

O deploy principal usa `Cloudflare D1`. O deploy Node usa `SQLite/libsql`. Os dois agora compartilham a mesma pasta de migrations: `drizzle/`.

## Tabelas principais

| Tabela                      | Papel                                                                       |
| --------------------------- | --------------------------------------------------------------------------- |
| `accounts`                  | identidade autenticada                                                      |
| `account_credentials`       | hash de senha                                                               |
| `account_emails`            | email principal, verificacao e institucional                                |
| `auth_sessions`             | sessoes persistidas                                                         |
| `email_verification_tokens` | verificacao de email                                                        |
| `password_reset_tokens`     | reset de senha                                                              |
| `known_login_devices`       | dispositivos conhecidos                                                     |
| `runs`                      | historico competitivo e replay                                              |
| `run_input_chunks`          | input log                                                                   |
| `account_follows`           | social                                                                      |
| `account_kill_stats`        | estatisticas acumuladas                                                     |
| `failed_login_attempts`     | rate limit de login                                                         |
| `rate_limit_attempts`       | rate limit persistido por namespace e chave hash, como cadastro por IP hash |

## Relacoes

```text
accounts 1---1 account_credentials
accounts 1---N account_emails
accounts 1---N auth_sessions
accounts 1---N runs
account_emails 1---N email_verification_tokens
account_emails 1---N password_reset_tokens
runs 1---N run_input_chunks
accounts N---N accounts via account_follows
```

## Migrations

### Pasta oficial

`drizzle/`

Ela vale tanto para:

- `wrangler d1 migrations apply`
- bootstrap do Node/VPS

### Estado atual

O historico antigo foi consolidado em uma baseline unica:

- `drizzle/0001_current_schema.sql`

Essa migration foi montada a partir do schema final atual do banco remoto e usa `IF NOT EXISTS`, para tolerar bancos que ja tenham sido criados antes.

## Dump e importacao

### Backup do D1 remoto

```bash
wrangler d1 export visao-game-db --remote --output=./dump.sql
```

### Recriar o D1 local a partir do dump

```bash
rm -rf .wrangler/state/v3/d1
wrangler d1 execute visao-game-db --local --file=./dump.sql
```

### Importar o dump para o banco Node

```bash
D1_DUMP_PATH=./dump.sql DATABASE_URL=file:./db.sqlite npm run db:node:import-d1
```

Depois disso:

```bash
DATABASE_URL=file:./db.sqlite npm run db:node:migrate
```

## Observacao importante

Se o banco local do Wrangler ja existe, nao reimporte o dump por cima sem limpar `.wrangler/state/v3/d1`, porque o dump tenta recriar tabelas internas como `d1_migrations`.
