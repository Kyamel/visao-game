# Deterministic Runtime Architecture

> Objetivo: cliente e servidor executam a mesma simulacao. Phaser so renderiza.

---

## Resumo Atual

- A engine deterministica mora em `src/lib/engine/`.
- O cliente usa `createEngineSession(...)` para rodar a simulacao em tempo real.
- O servidor usa `validateRun(...)` para reexecutar e validar inputs.
- O replay usa `createReplaySession(...)` para re-simular localmente a run.

A regra arquitetural ja esta aplicada no projeto:

```
inputs -> engine compartilhada -> estado autoritativo -> Phaser renderiza
```

---

## Contratos Principais

```ts
import { createEngineSession } from '$lib/engine/session';
import { createReplaySession } from '$lib/engine/replay';
import { validateRun } from '$lib/server/engine/validator';
```

````

- **`createEngineSession(ctx)`**: usado no gameplay ao vivo.
- **`createReplaySession(ctx, inputs, finalTick)`**: usado no replay.
- **`validateRun(ctx, inputs, finalTick)`**: usado no servidor.

---

## EngineFrame (runtime)

O frame produzido pela engine e lido pelo Phaser a cada tick:

```ts
type EngineFrame = {
  tick: number;
  player: {
    x: number;
    y: number;
    lives: number;
    shieldActive: boolean;
    invincible: boolean;
    doubleFireActive: boolean;
    doubleScoreActive: boolean;
  };
  enemies: Array<{ id: number; kind: 'fighter' | 'asteroid' | 'boss'; x: number; y: number; hp: number; maxHp: number }>;
  playerBullets: Array<{ id: number; x: number; y: number }>;
  enemyBullets: Array<{ id: number; x: number; y: number }>;
  powerUps: Array<{ id: number; kind: 'shield' | 'double_fire' | 'double_score'; x: number; y: number }>;
  score: number;
  nextBossScore: number;
  events: EngineEvent[];
  endReason: 'running' | 'death' | 'timeout';
};
````

---

## Input Log

O cliente envia apenas frames com mudanca de input:

```ts
[
	{ tick: 0, buttons: 8 },
	{ tick: 15, buttons: 0 }
];
```

No servidor, o log e expandido durante a re-simulacao.

---

## Garantias

- A logica de gameplay (colisao, spawn, score) vive na engine.
- Phaser apenas exibe o estado e toca efeitos visuais/sonoros.
- A validacao do servidor impede score cliente adulterado.
