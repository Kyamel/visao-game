# Auth e Leaderboards

## Objetivo

O projeto separa participacao anonima e autenticada sem perder a autoridade server-side do score.

Isso permite:

- placar arcade aberto para runs anonimas
- ranking por conta para quem faz login
- camada social e historico persistente

## Regras de identidade

### Run anonima

- nao requer login
- envia `anonymousProfile` no submit
- nome exibido nao precisa ser unico
- pode aparecer apenas no leaderboard `arcade`
- nao cria perfil publico persistente

### Conta autenticada

- tem `username` unico
- a identidade vem da sessao do servidor, nao do payload do cliente
- participa de `arcade` e `ranked`
- tem perfil publico, historico e follow

### Conta institucional

- e uma conta autenticada
- precisa ter email principal verificado
- o email principal precisa terminar com `@ufop.edu.br`
- participa do leaderboard `institutional`

## Regra dos tres leaderboards

### `arcade`

Composicao:

- todas as runs anonimas validadas
- melhor run validada de cada conta autenticada

### `ranked`

Composicao:

- somente a melhor run validada de cada conta autenticada

Agrupamento atual:

- deduplicacao por `account_id`
- sem separar rank por `leaderboard_version` no calculo da posicao atual

### `institutional`

Composicao:

- subconjunto autenticado
- somente contas com email principal verificado `@ufop.edu.br`

## Validacao pendente

Uma run nao entra no ranking enquanto estiver em:

- `queued`
- `processing`

O usuario autenticado pode ver essas runs pendentes em:

- `pendingEntries` do leaderboard
- historico da propria conta
- tela de fim de partida

Nesses estados a UI pode mostrar:

- `Na fila`
- `Validando`

E nao libera replay nem compartilhamento.

## Filtro por versao

Os endpoints de listagem ainda aceitam filtro opcional por `version`.

Uso atual:

- listar recortes historicos de leaderboard
- mostrar `availableVersions`

Mas o calculo de rank devolvido em `/api/leaderboard/me` usa a posicao atual sem filtrar por versao.

## Badges de interface

As badges precisam deixar explicito de onde vem cada entrada:

- `Anonima`: run sem conta
- `Conta`: melhor run de uma conta autenticada
- `UFOP`: conta autenticada com email institucional verificado
- `Pendente`: run ainda sem validacao oficial

Isso vale para leaderboard, perfil, following/followers e feedback da tela de fim de partida.

## Fluxo de autenticacao que afeta ranking

### Cadastro

`POST /api/auth/register`

- cria conta, credencial, email principal e sessao
- tenta enviar verificacao por email

### Login

`POST /api/auth/login`

- aceita username ou email
- cria nova sessao

### Sessao

`GET /api/auth/session`

O frontend usa essa rota para decidir:

- se a run sobe como anonima ou autenticada
- se mostra badges de conta e institucional
- se pode exibir dados do proprio usuario

## Resend

O envio de email usa Resend.

Variaveis esperadas:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `APP_BASE_URL`
- `BUG_REPORT_TO_EMAIL` (opcional; default `bugs@mail.visaojunior.com.br`)

Em ambiente sem configuracao de email, o fluxo nao deve impedir cadastro ou login; o projeto cai em fallback de log.
