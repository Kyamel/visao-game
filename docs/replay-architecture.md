# Replay-First Architecture

> O replay não é uma funcionalidade secundária — é a prova de que a engine é correta.
> Se o servidor consegue reproduzir fielmente uma partida real, a validação anti-cheat está funcionando.

---

## Princípio Central

A engine determinística é a fonte única de verdade do estado do jogo.
O Phaser é apenas um **renderer** — ele exibe o estado que a engine produz,
seja durante uma partida ao vivo ou durante a reprodução de um replay.

```
Engine (pura, sem dependências de UI)
   ├─ servidor: valida inputs, gera SimulationResult + snapshots
   └─ cliente (replay): alimenta o ReplayScene com EngineSnapshot[]
         └─ Phaser: renderiza o estado interpolado como se fosse um humano jogando
```

---

## Camadas

### 1. `src/lib/engine/` — Engine compartilhada (servidor + cliente)

Código **puro TypeScript**, sem dependências de Phaser, DOM ou Node.js APIs.
Pode ser importado em qualquer contexto: server handler, browser, worker, teste.

| Arquivo    | Responsabilidade                                                               |
| ---------- | ------------------------------------------------------------------------------ |
| `types.ts` | Todos os tipos públicos: `EngineSnapshot`, `SimulationResult`, `InputFrame`, … |
| `core.ts`  | Simulação determinística step-based (Mulberry32 RNG, 60 ticks/s)               |
| `codec.ts` | Compressão/descompressão de snapshots (gzip + base64) para storage             |

> `src/lib/server/engine/` contém apenas re-exports de `$lib/engine/`
> para retrocompatibilidade com imports existentes.

### 2. `src/game/` — Camada Phaser (cliente, browser-only)

Phaser é usado exclusivamente para **renderizar** estados produzidos pela engine.
Dois modos de operação:

| Modo             | Scene         | Entrada                                       |
| ---------------- | ------------- | --------------------------------------------- |
| **Jogo ao vivo** | `GameScene`   | inputs do usuário → engine determina posições |
| **Replay**       | `ReplayScene` | `EngineSnapshot[]` → interpolação → posições  |

### 3. `src/lib/server/` — Backend SvelteKit

Recebe inputs, executa a engine, persiste resultado + snapshots comprimidos.

---

## Formato do Snapshot

Um `EngineSnapshot` captura o estado completo do jogo em 1 tick.
A engine grava 1 snapshot por segundo (a cada 60 ticks) + 1 no tick da morte.

```typescript
type EngineSnapshot = {
  tick:    number;         // tick absoluto (60 ticks = 1 segundo)
  playerX: number;         // posição X do player (px)
  playerY: number;         // posição Y do player (px)
  lives:   number;         // vidas restantes
  score:   number;         // score acumulado
  enemies: {               // inimigos ativos neste tick
    id:   number;
    x:    number;
    y:    number;
    hp:   number;
    kind: 'fighter' | 'asteroid' | 'boss';
  }[];
  hash: string;            // FNV-1a 32-bit — verificação rápida de integridade
};
```

Para uma run de 5 minutos (300 s) o array tem ~300 snapshots.
JSON bruto: ~150 KB. Após gzip: ~8–15 KB (compressão típica de 90 %).

---

## Compressão de Snapshots no DB

```
Snapshots → JSON.stringify → gzip (CompressionStream) → base64 → TEXT column
```

API usada: `CompressionStream` / `DecompressionStream` (gzip)
Disponível em: Cloudflare Workers ✓, Node.js 18+ ✓, browsers modernos ✓

```typescript
// Salvar
const blob = await compressSnapshots(result.snapshots);
await db.update(runs).set({ state_snapshots_json: blob });

// Ler
const snaps = await decompressSnapshots(run.state_snapshots_json);
```

Codec em: `src/lib/engine/codec.ts`

---

## Fluxo de Replay

```
1. Jogador termina uma partida
   → servidor valida, comprime snapshots, persiste em runs.state_snapshots_json

2. Jogador abre /me
   → lista de runs validadas via GET /api/run/history?playerId=xxx

3. Jogador clica "Ver replay" em uma run
   → GET /api/run/:id/replay?playerId=xxx
   → servidor descomprime snapshots e retorna JSON
   → cliente cria Phaser game via createReplayRunner(container, snapshots)

4. Phaser ReplayScene lê snapshots do registry
   → interpola posições entre snapshots consecutivos (lerp)
   → renderiza player + inimigos com os mesmos sprites do jogo real
   → controles (play/pause/speed/seek) via ReplayBridge
```

---

## ReplayBridge — Comunicação Svelte ↔ Phaser

O `ReplayBridge` é um objeto mutável compartilhado entre:

- **Svelte** (control bar de replay): escreve comandos (`playing`, `speed`, `seekTarget`)
- **Phaser ReplayScene**: lê comandos e escreve estado atual (`currentIdx`, `totalSnaps`)

Svelte lê o estado do bridge via `setInterval` a ~10 Hz para atualizar a barra de progresso.

```typescript
// Svelte
const bridge = handle.bridge;
bridge.play();
bridge.seek(30);
bridge.cycleSpeed(); // 1× → 4× → 16× → 1×

// Phaser (interno, ReplayScene.update)
if (bridge.seekTarget !== null) { ... }
bridge.currentIdx = idx;
bridge.playing = false; // ao chegar no fim
```

---

## Interpolação entre Snapshots

Cada par de snapshots consecutivos (A, B) é interpolado linearmente:

```typescript
const t = alpha; // 0..1, avança 1 unidade por segundo

playerX = lerp(A.playerX, B.playerX, t)
playerY = lerp(A.playerY, B.playerY, t)

// Inimigos: apenas os presentes em A e B são interpolados
// Inimigos novos (só em B) surgem com fade-in
// Inimigos mortos (só em A) somem com fade-out
```

Com `speed = 4`, `alpha` avança 4× mais rápido → cada segundo de gameplay
é reproduzido em 250 ms.

---

## Entrypoints

| Contexto             | Import                                                                       |
| -------------------- | ---------------------------------------------------------------------------- |
| Servidor (validação) | `import { simulate } from '$lib/engine/core'`                                |
| Replay no cliente    | `import { createReplayRunner } from '$game/createReplayRunner'`              |
| Codec                | `import { compressSnapshots, decompressSnapshots } from '$lib/engine/codec'` |
| Controle de replay   | `bridge.play() / bridge.seek(n) / bridge.cycleSpeed()`                       |

---

## Invariantes

- A engine **nunca** importa Phaser, DOM, ou qualquer API de UI.
- O Phaser **nunca** calcula lógica de jogo — só renderiza posições.
- Os snapshots **nunca** são gerados pelo cliente — apenas pelo servidor após validação.
- O codec usa apenas Web Platform APIs disponíveis em todos os ambientes alvo.
