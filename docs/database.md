# Database

## Objetivo do modelo

O banco agora separa explicitamente quatro responsabilidades:

- identidade da conta
- autenticacao e sessao
- verificacao de email
- historico competitivo de runs

Essa separacao evita o acoplamento antigo onde "player", "perfil", "email" e
"run" ficavam misturados no mesmo conceito.

---

## Tabelas principais

### `accounts`

Representa a identidade canonica de uma conta autenticada.

Campos principais:

- `id`
- `username`
- `username_lower`
- `course`
- `created_at`
- `updated_at`

Regras:

- `username_lower` e unico
- nome de conta autenticada e globalmente unico
- curso pertence ao conjunto de cursos permitidos pelo produto

### `account_credentials`

Credencial de senha da conta.

Campos principais:

- `account_id`
- `password_hash`
- `created_at`
- `updated_at`

Observacao:

- hoje o sistema suporta um hash de senha por conta
- se no futuro houver login social, a tabela continua valida e pode coexistir

### `account_emails`

Emails associados a uma conta.

Campos principais:

- `id`
- `account_id`
- `email`
- `email_normalized`
- `is_primary`
- `is_verified`
- `verified_at`

Regras:

- `email_normalized` e unico
- o email principal e a fonte de verdade para verificacao e badge institucional

### `auth_sessions`

Sessoes persistidas no servidor.

Campos principais:

- `id`
- `account_id`
- `token_hash`
- `expires_at`
- `ip_hash`
- `user_agent`
- `last_seen_at`

Regras:

- o navegador recebe apenas o token opaco
- o servidor persiste somente o hash do token
- o cookie `vj_auth_session` e `HttpOnly`

### `email_verification_tokens`

Tokens de verificacao de email enviados via Resend.

Campos principais:

- `id`
- `account_email_id`
- `token_hash`
- `expires_at`
- `used_at`

Regras:

- invalida tokens antigos do mesmo email antes de emitir um novo
- persiste apenas hash do token, nao o token cru

### `runs`

Fonte de verdade do historico competitivo.

Campos principais:

- `id`
- `account_id` nullable
- `status`
- `identity_kind`
- `leaderboard_name`
- `leaderboard_course`
- `leaderboard_version`
- `seed`
- `engine_version`
- `config_json`
- `submit_token_hash`
- `official_score`
- `official_duration_ticks`
- `final_state_hash`
- `input_count`
- `created_ip_hash`

Decisoes importantes:

- `account_id` nullo permite run anonima sem criar conta
- `identity_kind` distingue `anonymous` de `authenticated`
- `leaderboard_name` e `leaderboard_course` sao snapshot da identidade exibida
- `engine_version` guarda a engine usada para validar
- `leaderboard_version` guarda o recorte competitivo daquela run

### `run_input_chunks`

Persistencia do input log usado na validacao e no replay.

Campos principais:

- `run_id`
- `chunk_index`
- `from_tick`
- `to_tick`
- `input_count`
- `payload_json`
- `payload_hash`

Regras:

- unique em `(run_id, chunk_index)` para submit idempotente

### `account_follows`

Relacionamento social entre contas autenticadas.

Campos principais:

- `follower_account_id`
- `followed_account_id`
- `created_at`

Regras:

- unique por par para impedir follow duplicado

---

## Relacoes

```text
accounts 1---1 account_credentials
accounts 1---N account_emails
accounts 1---N auth_sessions
accounts 1---N runs
account_emails 1---N email_verification_tokens
runs 1---N run_input_chunks
accounts N---N accounts via account_follows
```

Runs anonimas ficam fora da arvore de `accounts`, mas continuam plenamente
validas para o leaderboard arcade e para replay.

---

## Modelo competitivo

O design atual suporta tres visoes sem duplicar entidades:

- `arcade`: usa runs anonimas validas + melhor run autenticada por conta
- `ranked`: usa apenas a melhor run autenticada por conta
- `institutional`: usa ranked filtrado para email principal verificado `@ufop.edu.br`

Isso e implementado em leitura, a partir de `runs` + metadados da conta, sem
precisar materializar tres tabelas de ranking.

---

## Versionamento

O banco ja esta preparado para evolucao de engine e de regras:

- `engine_version` identifica qual implementacao valida a run
- `leaderboard_version` identifica qual recorte competitivo deve agrupar a run

Hoje ambos andam juntos, mas a separacao permite no futuro:

- manter uma mesma engine com regras diferentes
- abrir temporadas
- congelar ranking de uma versao antiga
- reconstruir replay pela implementacao historica correspondente

---

## Proximas evolucoes possiveis

- adicionar `ruleset_version` separado de `leaderboard_version`
- adicionar `season_id`
- permitir multiplos emails por conta com troca de principal
- guardar snapshots de replay para migracoes grandes de engine
