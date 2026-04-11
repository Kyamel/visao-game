# Arquitetura

## Principio central

O cliente nao e autoridade sobre score, colisao, duracao ou fim da run. Ele apenas envia input log; o servidor reexecuta a simulacao usando a mesma engine versionada.

## Visao geral

```text
SvelteKit
  -> UI do site, auth, leaderboard e replay

Phaser
  -> renderiza o estado produzido pela engine

Engine compartilhada
  -> simula gameplay, replay e validacao

Backend SvelteKit
  -> start, submit, auth, leaderboard, perfil e social

Banco
  -> D1 no deploy principal
  -> SQLite/libsql no deploy Node
```

## Regra de responsabilidade

```text
Engine calcula
Phaser renderiza
API orquestra
Banco persiste
```

## Camadas do codigo

### `src/lib/engine`

- estado do mundo
- loop deterministico
- sessions ao vivo e de replay
- registry por versao

Hoje existem multiplas versoes historicas no repo e a ativa e resolvida por `current.ts` e `registry.ts`.

### `src/game`

- scenes do Phaser
- sprites, HUD, menus e audio
- sincronizacao visual com `EngineFrame`

### `src/lib/server`

- auth e sessoes
- email
- schema e acesso ao banco
- repositorios e servicos
- validacao de payload e antiabuse

### `src/routes/api`

- parse de request
- limites e erros HTTP
- chamada aos servicos

## Engine e replay

O replay nao e video salvo. Ele e re-simulacao. Para uma run ser reproduzivel, o sistema precisa de:

- `seed`
- `config`
- `engine_version`
- `inputs`

## Versionamento da engine

Cada run salva a versao da engine usada na validacao. Isso permite:

- manter replays antigos validos
- evoluir balanceamento sem sobrescrever o passado
- usar o mesmo runtime no cliente, no replay e no servidor

## Auth e identidade

O modelo atual separa:

- `accounts`
- `account_credentials`
- `account_emails`
- `auth_sessions`
- `runs`

Isso permite runs anonimas no `arcade` sem criar conta, ao mesmo tempo em que preserva ranking, perfil e follow para contas autenticadas.
