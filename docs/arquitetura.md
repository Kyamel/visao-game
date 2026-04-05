# Arquitetura

> Principio central: o cliente nunca e autoridade sobre score, duracao ou
> termino da run. Ele envia input log; o servidor reexecuta a engine.

---

## Visao geral

```text
Frontend (SvelteKit)
   -> UI do site, auth e leaderboards
   -> embute o client do jogo

Game Client (Phaser + engine shared)
   -> executa a simulacao local
   -> registra inputs por tick
   -> renderiza o estado vindo da engine

Backend (SvelteKit endpoints)
   -> start da run
   -> submit e validacao autoritativa
   -> auth por cookie HttpOnly
   -> replay e social

Database (D1 / SQLite via Drizzle)
   -> contas e sessoes
   -> emails e verificacao
   -> runs e input log
   -> follows
```

---

## Regra importante

```text
Engine calcula
Phaser renderiza
UI reage
Servidor valida
```

O cliente nao decide:

- score oficial
- duracao oficial
- colisao oficial
- power-up oficial
- fim oficial da run
- identidade autenticada do jogador

---

## Fluxo completo da run

```text
1. Usuario entra em /play
2. Frontend chama POST /api/run/start
3. Backend cria run pendente com:
   runId, seed, engineVersion, leaderboardVersion, config, submitToken
4. Cliente inicializa a engine local compartilhada
5. Phaser renderiza o estado produzido pela engine
6. Inputs sao gravados por tick
7. Ao terminar, cliente chama POST /api/run/submit
8. Servidor reexecuta a run com a engine da versao correta
9. Servidor valida score, duracao e motivo de termino
10. Servidor persiste score oficial e input log
11. Leaderboards e replay passam a enxergar essa run
```

---

## Camadas de codigo

### `src/lib/engine`

Camada compartilhada entre cliente, replay e servidor.

Responsabilidades:

- estado do mundo
- loop deterministico
- simulacao
- sessao ao vivo
- replay
- registro de engines por versao

Ponto importante:

- `registry.ts` e a fronteira para evolucao historica da engine

### `src/game`

Camada de runtime visual com Phaser.

Responsabilidades:

- scenes
- sprites
- HUD
- sincronizacao do renderer com entidades da engine
- fluxo de game over e replay

Essa camada nao deve conter regra de score autoritativa.

### `src/lib/server`

Camada de backend.

Responsabilidades:

- schema e acesso ao D1
- repositorios
- servicos
- validacao de payload
- auth/sessao
- envio de email
- anti abuse e validacao do submit

### `src/routes/(website)/api`

Fronteira HTTP.

Responsabilidades:

- parse de request
- limites de payload
- chamada aos servicos
- retorno dos DTOs

---

## Arquitetura de identidade

O sistema antigo acoplava identidade competitiva e perfil em um unico conceito.
O modelo novo separa:

- `accounts`: identidade autenticada
- `account_credentials`: senha
- `account_emails`: email principal e verificacao
- `auth_sessions`: sessao do navegador
- `runs`: historico competitivo

Consequencia pratica:

- run anonima nao precisa criar conta
- conta autenticada nao depende do cliente mandar `playerId`
- o leaderboard arcade continua aberto
- ranked e institucional podem usar a mesma base de runs

---

## Arquitetura dos leaderboards

O ranking e derivado, nao materializado.

Leituras principais:

- `arcade`: runs anonimas validadas + melhor run autenticada por conta
- `ranked`: melhor run autenticada por conta
- `institutional`: subset do ranked para contas UFOP verificadas

Vantagens:

- menos duplicacao
- menos risco de inconsistencias
- mais facil abrir filtro por `leaderboard_version`

---

## Versionamento da engine

O projeto ja tem um registro central de engines:

- `getCurrentEngineDefinition()`
- `resolveEngineDefinition(engineVersion)`

Cada definicao de engine expoe:

- `engineVersion`
- `leaderboardVersion`
- `displayName`
- `replaySupported`
- `createSession`
- `createReplaySession`
- `simulate`

Hoje o registro so contem a implementacao atual, mas a arquitetura ja suporta o
passo futuro desejado:

- extrair a engine atual para um modulo `v1`
- registrar `v2` quando houver quebra
- validar replay e submit pela versao salva na run

Estado atual:

- a engine vigente ja foi extraida para `src/lib/engine/versions/v1`
- o registry central agora registra explicitamente essa versao
- novas engines devem entrar como modulos paralelos, sem sobrescrever `v1`

---

## Estrategia de futuro para congelar engines antigas

Quando o loop mudar de forma incompatível:

1. manter o modulo antigo registrado
2. salvar a nova versao como outra entrada do registry
3. fazer `start` usar sempre a definicao mais recente
4. fazer `submit` e `replay` resolverem a definicao pela `engine_version` da run

Assim a aplicacao nao sobrescreve a interpretacao historica de runs antigas.

---

## Estrutura de pastas

```text
src/
├── lib/
│   ├── engine/
│   ├── server/
│   │   ├── auth/
│   │   ├── email/
│   │   ├── db/
│   │   ├── repositories/
│   │   ├── services/
│   │   ├── validation/
│   │   └── dto/
│   └── client/
├── game/
└── routes/(website)/api/
```

---

## Decisoes arquiteturais importantes

- cookie `HttpOnly` para sessao autenticada
- submit idempotente por `submitted_at` + unique de chunk
- limite de tamanho de body para `start` e `submit`
- leaderboard derivado das runs, nao de uma tabela paralela
- snapshot de `leaderboard_name` e `leaderboard_course` dentro da run
- separacao de `engine_version` e `leaderboard_version`
