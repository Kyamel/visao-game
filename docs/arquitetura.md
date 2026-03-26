> Principio central: o cliente nunca e autoridade sobre o score. Ele envia um log de inputs e o servidor reexecuta a simulacao.

---

## Visao Geral

```text
Frontend (SvelteKit)
   └─ embute o cliente do jogo

Game Client
   ├─ executa a engine deterministica localmente
   ├─ registra inputs por tick
   └─ usa Phaser apenas para renderizar

Backend (SvelteKit + Workers)
   ├─ inicia runs e emite seed/submitToken
   ├─ recebe log de inputs
   ├─ reexecuta a engine no servidor
   └─ persiste score oficial

Database (Cloudflare D1 / SQLite)
   ├─ players
   ├─ runs
   └─ run_input_chunks
```

A base do sistema e uma **engine deterministica e step-based** compartilhada entre cliente e servidor.

- **No cliente**, ela dirige o estado que o Phaser renderiza.
- **No servidor**, ela reexecuta e valida a run enviada pelo jogador.

---

## Regra Importante

```
Engine calcula
Phaser renderiza
UI reage
```

O cliente **nunca** e autoridade sobre:

- score final
- duracao oficial
- eventos de colisao
- power-ups obtidos
- termino da run

---

## Fluxo Completo da Run

```text
1. Usuario entra em /play
2. Frontend chama POST /api/run/start
3. Backend cria run e retorna:
   runId, seed, engineVersion, config, submitToken
4. Cliente inicializa a engine com esses dados
5. Phaser renderiza o estado produzido pela engine
6. Inputs do jogador sao gravados por tick
7. Ao terminar, cliente envia log de inputs + playerInfo
8. Backend reexecuta a run inteira
9. Backend calcula score oficial
10. Backend persiste resultado
11. Leaderboard e atualizado
```

---

## Engine Deterministica

A engine roda em **ticks discretos** (60 ticks/segundo). Com a mesma seed, versao e sequencia de inputs, o resultado e sempre identico.

### Entradas

```ts
type EngineConfig = {
  tickRate: number;
  worldWidth: number;
  worldHeight: number;
  playerLives: number;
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

### Inputs como Bitmask

```ts
enum InputBits {
  Up    = 1 << 0,
  Down  = 1 << 1,
  Left  = 1 << 2,
  Right = 1 << 3
}
```

### Saida da Simulacao

```ts
type SimulationResult = {
  finalTick: number;
  score: number;
  reason: 'death' | 'finished' | 'timeout' | 'invalid';
  hash: string;
};
```

---

## Replay

- **Server replay:** o endpoint `/api/run/:runId/replay` retorna seed + config + input log.
- **Client replay:** o ReplayScene re-simula localmente com `createReplaySession`.
- **Offline replay:** entradas sao salvas em `localStorage` (modo `/game`).

---

## Estrutura de Pastas

```
src/
├── lib/
│   ├── engine/                  # engine deterministica (shared)
│   │   ├── constants.ts
│   │   ├── step.ts
│   │   ├── world.ts
│   │   ├── session.ts
│   │   └── replay.ts
│   └── server/
│       ├── db/                   # schema e client D1
│       ├── engine/               # validator server-side
│       ├── repositories/
│       ├── services/
│       ├── validation/
│       └── dto/
│
├── game/                         # Phaser + host do jogo
│   ├── scenes/
│   ├── rendering.ts
│   ├── offlineReplayStore.ts
│   └── createSpaceRunner.ts
│
└── routes/(website)/api/
    ├── run/start/+server.ts
    ├── run/submit/+server.ts
    ├── run/[runId]/replay/+server.ts
    ├── leaderboard/+server.ts
    ├── leaderboard/me/+server.ts
    ├── auth/verify-email/+server.ts
    ├── auth/confirm/+server.ts
    ├── player/[playerId]/+server.ts
    ├── player/[playerId]/runs/+server.ts
    ├── follow/+server.ts
    └── following/+server.ts
```
