# Replay Architecture

> Replay e um efeito direto da engine deterministica: mesma seed, mesma versao,
> mesmo input log, mesmo resultado.

---

## Principio central

O replay nao e um video salvo. Ele e uma reexecucao da simulacao.

Logo, um replay confiavel depende de quatro coisas:

- `seed`
- `config`
- `engine_version`
- `inputs`

---

## Como funciona hoje

### 1. Persistencia

Quando a run e validada:

- o servidor salva `runs`
- o servidor salva `run_input_chunks`
- a run fica associada a `engine_version`
- a run fica associada a `leaderboard_version`

### 2. Endpoint de replay

`GET /api/run/:runId/replay` devolve:

- `seed`
- `config`
- `engineVersion`
- `inputs`
- `finalTick`
- `score`
- metadados publicos da run

### 3. Resolucao da engine

Cliente e servidor usam o registro de engines:

- `getCurrentEngineDefinition()`
- `resolveEngineDefinition(engineVersion)`

Isso significa que submit e replay nao dependem mais implicitamente da engine
"atual". Eles podem resolver a implementacao pela versao salva na run.

---

## Fluxo do replay

```text
1. Jogador termina a run
2. Servidor valida e salva input log
3. Usuario abre o replay
4. Cliente busca /api/run/:runId/replay
5. ReplayScene resolve a engine pela versao da run
6. Cliente re-simula e renderiza
```

---

## Suporte a versoes

Cada `EngineDefinition` possui:

- `engineVersion`
- `leaderboardVersion`
- `displayName`
- `replaySupported`
- `createSession`
- `createReplaySession`
- `simulate`

Hoje o registry ainda aponta apenas para a engine atual, mas a interface ja
esta pronta para congelar implementacoes antigas.

---

## Estrategia recomendada para o futuro

Quando houver uma mudanca que quebre compatibilidade:

1. mover a engine atual para um modulo versionado, por exemplo `v1`
2. registrar `v1` no registry
3. criar a nova implementacao como `v2`
4. fazer `/api/run/start` usar sempre a definicao mais recente
5. fazer replay e validacao resolverem sempre pela `engine_version` da run

Exemplo conceitual:

```text
registry
  ├── 2026.04.0 -> engine v1
  └── 2026.06.0 -> engine v2
```

Assim:

- runs antigas continuam validaveis
- replays antigos continuam reproduziveis
- leaderboards podem ser filtrados por versao

---

## Quando uma versao nao puder mais ser reproduzida

O campo `replaySupported` existe para permitir degradacao graciosa.

Se uma versao antiga nao tiver mais suporte:

- o resultado continua preservado no banco
- o leaderboard continua exibivel
- a UI pode mostrar que o replay daquela versao nao esta disponivel

Esse comportamento e melhor do que reproduzir um replay com uma engine errada.

---

## Relacao entre `engine_version` e `leaderboard_version`

Hoje ambos caminham juntos, mas nao sao o mesmo conceito.

- `engine_version`: identifica a implementacao da simulacao
- `leaderboard_version`: identifica o agrupamento competitivo

No futuro e razoavel ter:

- mesma engine com outro balanceamento competitivo
- temporadas separadas
- migracao de leaderboard sem quebrar replay
