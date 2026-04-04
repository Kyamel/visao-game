# Auth e Leaderboards

## Objetivo

O produto agora separa claramente dois modos de participacao:

- participacao anonima, sem conta
- participacao autenticada, com conta, senha e email associado

Isso permite manter o clima arcade aberto do jogo sem perder identidade,
historico e placares competitivos para quem quiser se autenticar.

---

## Regras de identidade

### Run anonima

- nao requer login
- cada run envia `anonymousProfile`
- o nome exibido nao precisa ser unico
- a run entra apenas no leaderboard `arcade`
- nao gera perfil persistente nem historico por jogador

### Conta autenticada

- requer `username` unico, senha e email
- a identidade vem da sessao do servidor, nunca do payload do cliente
- a melhor run da conta entra no `ranked`
- a mesma melhor run tambem entra no `arcade`
- a conta tem perfil publico, historico de runs e sistema de follow

### Conta institucional

- e uma conta autenticada
- precisa ter email principal verificado
- o email principal precisa terminar com `@ufop.edu.br`
- participa do leaderboard `institutional`

---

## Fluxo de autenticacao

### Cadastro

`POST /api/auth/register`

Passos:

1. valida `username`, `course`, `email` e `password`
2. garante unicidade de `username` e email
3. cria `account`
4. cria `account_credentials`
5. cria `account_emails`
6. cria `auth_session`
7. envia email de verificacao via Resend

### Login

`POST /api/auth/login`

Passos:

1. aceita username ou email no campo `login`
2. busca a conta
3. verifica hash de senha
4. cria nova sessao
5. devolve o estado autenticado atual

### Sessao

`GET /api/auth/session`

O frontend usa essa rota para hidratar a UI e decidir:

- se mostra CTA de login
- se a run vai subir como anonima ou autenticada
- se badges de conta e UFOP devem aparecer

### Logout

`POST /api/auth/logout`

Passos:

1. remove a sessao persistida pelo hash do token
2. limpa o cookie `vj_auth_session`

---

## Cookie de sessao

O navegador recebe um cookie opaco `vj_auth_session` com estas caracteristicas:

- `HttpOnly`
- `SameSite=Lax`
- `Secure` fora de dev
- TTL atual de 30 dias

O servidor nunca confia em `playerId` vindo do body para decidir autoria de uma
run. A identidade real vem de `locals.player`, resolvida a partir do cookie.

---

## Verificacao de email

### Emissao

`POST /api/auth/verify-email`

- requer sessao autenticada
- usa o email principal da conta
- invalida tokens antigos daquele email
- cria um novo token com expiracao curta
- envia link por Resend

### Confirmacao

`GET /api/auth/confirm?token=...`

- busca o token pelo hash
- valida expiracao e consumo
- marca o email como verificado
- redireciona o usuario para a interface

### Badge institucional

A conta so recebe badge institucional quando:

- `is_verified = true`
- `email_normalized` do email principal termina com `@ufop.edu.br`

---

## Regra dos tres leaderboards

### `arcade`

Objetivo:

- manter o placar publico e rapido, no estilo arcade

Composicao:

- todas as runs anonimas validadas
- melhor run autenticada de cada conta

Exibicao:

- badge de tipo da run
- aceita nome repetido para runs anonimas

### `ranked`

Objetivo:

- ranking competitivo por conta autenticada

Composicao:

- somente a melhor run validada de cada conta autenticada

Exibicao:

- nome unico da conta
- badge de conta autenticada

### `institutional`

Objetivo:

- ranking autenticado restrito ao publico institucional

Composicao:

- subconjunto do `ranked`
- somente contas com email principal verificado `@ufop.edu.br`

Exibicao:

- badge institucional

---

## Badges de interface

As badges da UI precisam deixar explicito de onde vem cada entrada:

- `Anonima`: run enviada sem conta
- `Conta`: melhor run de uma conta autenticada
- `UFOP`: conta autenticada com email institucional verificado

Isso vale para leaderboard, perfil, following/followers e feedback da tela de
fim de partida.

---

## Resend

O envio de email usa Resend.

Variaveis esperadas:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `APP_BASE_URL`

Em ambiente de desenvolvimento, se a chave ou remetente nao estiverem
configurados, o envio cai em fallback de log no console para nao travar o fluxo.

---

## Proximos passos recomendados

- adicionar reset de senha
- permitir troca de email principal
- adicionar rate limit especifico de auth
- separar no futuro `ruleset_version` de `engine_version`
