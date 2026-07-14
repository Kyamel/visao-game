# Engine Architecture

This directory contains the deterministic gameplay engine and its versioning layer.

The short version:

- `packages/visao-engine/src/*` defines the public contract used by the app
- `packages/visao-engine/src/v-x.y.z/*` contains one concrete engine implementation
- `registry.ts` registers all available versions
- `loader.ts` decides which version is active for **new** runs
- stored runs/replays always resolve the engine by their own `engineVersion`

## Goals

- Keep gameplay deterministic
- Allow multiple engine versions to coexist
- Preserve replay / validation compatibility for historical runs
- Let the app select the correct engine version through helpers instead of importing one version directly

## Directory Layout

Root contract and version selection:

- `types.ts`: public engine protocol shared across versions
- `current-constants.ts`: generated proxy to the currently shipped version constants
- `constants.ts`: current canonical constants surface for generic app imports
- `session.ts`: public `EngineSession` interface
- `replay.ts`: public `ReplaySession` interface
- `definition.ts`: `EngineDefinition` contract every version must implement
- `current.ts`: deploy-time engine selection config
- `registry.ts`: central list of registered engine versions
- `loader.ts`: resolves the active engine version for new runs

Version implementation:

- `v-1.0.0/index.ts`: exports the engine definition for this version
- `v-1.0.0/session.ts`: incremental runtime API for gameplay
- `v-1.0.0/replay.ts`: replay session implementation
- `v-1.0.0/core.ts`: batch simulation for server-side validation
- `v-1.0.0/step.ts`: authoritative per-tick simulation logic
- `v-1.0.0/world.ts`: world creation and snapshots
- `v-1.0.0/types.ts`: version-local world internals and reexports of the public contract
- `v-1.0.0/constants.ts`: full constants surface for the historical base version
- `v-1.0.0/rng.ts`: deterministic RNG
- `v-1.0.0/dificultSystem.ts`: difficulty scaling helpers

## Core Concepts

### 1. Public contract

The rest of the app should depend on the root files:

- `visao-engine/types`
- `visao-engine/constants`
- `visao-engine/session`
- `visao-engine/replay`
- `visao-engine/definition`
- `visao-engine/registry`
- `visao-engine/loader`

These are the stable boundaries between the app and versioned engine code.

For constants specifically:

- generic app code should import from `visao-engine/constants`
- version-local engine code should import from `./constants`
- version folders should never re-export from root `constants.ts`, because that file is a deploy-time proxy and would create circular dependencies
- if a version mostly inherits constants from an older one, re-export from that older version instead of from a root shared file

### 2. Versioned implementation

Each engine version is self-contained in its own folder and exports one `EngineDefinition`.

That definition includes:

- `engineVersion`
- `leaderboardVersion`
- `displayName`
- `replaySupported`
- `defaultConfig`
- `createSession`
- `createReplaySession`
- `simulate`

### 3. Engine selection

There are two different lookup helpers:

- `getCurrentEngineDefinition()`: hard-coded default shipped by the app
- `getActiveEngineDefinition()`: version selected for **new runs**
- `resolveEngineDefinition(version)`: exact version lookup for stored runs/replays

The project uses deploy-time selection:

- `packages/visao-engine/src/current.ts` exports `CURRENT_ENGINE_VERSION`
- new runs always use that version
- changing the shipped engine version is part of the deploy process

## How To Start A Session

If you want the current default engine:

```ts
import { getCurrentEngineDefinition } from 'visao-engine/registry';
import type { RunContext } from 'visao-engine/types';

const engine = getCurrentEngineDefinition();

const ctx: RunContext = {
	runId: 'run-123',
	seed: '8a91d4c2',
	engineVersion: engine.engineVersion,
	config: engine.defaultConfig
};

const session = engine.createSession(ctx);

const frame = session.step(0);
console.log(frame.tick, frame.score);
```

If you want the active engine configured for new runs on the server:

```ts
import { getActiveEngineDefinition } from 'visao-engine/loader';

const engine = getActiveEngineDefinition();
const session = engine.createSession({
	runId: 'run-123',
	seed: '8a91d4c2',
	engineVersion: engine.engineVersion,
	config: engine.defaultConfig
});
```

If you want to change the engine version that will ship in the next deploy:

```bash
pnpm run engine:list
pnpm run engine:use -- 1.0.0
```

With no version argument, `pnpm run engine:use` opens a small interactive prompt.

The command updates both:

- `current.ts` for engine selection
- `current-constants.ts` for the generic constants surface

If you want to resume a replay or validate an old run:

```ts
import { resolveEngineDefinition } from 'visao-engine/registry';

const engine = resolveEngineDefinition(storedRun.engineVersion);
if (!engine) throw new Error('Unknown engine version');

const replay = engine.createReplaySession(
	{
		runId: storedRun.id,
		seed: storedRun.seed,
		engineVersion: storedRun.engineVersion,
		config: storedRun.config
	},
	storedRun.inputs,
	storedRun.finalTick
);
```

## Session API

`EngineSession` is the public runtime interface:

- `step(buttons)`: advances one tick and returns an `EngineFrame`
- `getTick()`: current tick
- `isOver()`: whether the run ended
- `snapshot()`: implementation-specific state snapshot
- `recordInput(frame)`: manually append input data if needed
- `getInputLog()`: recorded input changes
- `setDebugInvincible(enabled)`: debug-only runtime toggle

Important:

- `snapshot()` is intentionally typed as `unknown` at the public boundary
- if you need implementation-specific snapshot details, that is version-specific code, not generic engine code

## Replay API

`ReplaySession` is intentionally minimal:

- `step()`
- `getTick()`
- `isOver()`

The renderer should treat replay sessions as frame producers, not as mutable gameplay state.

## How New Runs Are Created

For new runs:

1. The server resolves the active engine using `loader.ts`
2. It copies `engine.defaultConfig`
3. It stores both `engineVersion` and config with the run

This is important because historical runs must be reproducible even if the active engine changes later.

## How Replay And Validation Stay Correct

Replay and server validation do **not** use the newest engine automatically.

They always resolve by the stored `engineVersion`.

That means:

- a `1.0.0` replay still uses the `1.0.0` implementation
- a `2.0.0` replay uses the `2.0.0` implementation
- switching the active version only affects **future** runs

## Adding A New Engine Version

Recommended workflow:

1. Create a new folder like `v-2.0.0/`
2. Copy the previous version as a starting point if appropriate
3. Update internals inside that new folder only
4. Export `engineV2Definition` from `v-2.0.0/index.ts`
5. Register it in `registry.ts`
6. Add tests for registry resolution, replay compatibility, and validation

Minimal shape:

```ts
import type { EngineDefinition } from '../definition';

export const engineV2Definition: EngineDefinition = {
	engineVersion: '2.0.0',
	leaderboardVersion: '2.0.0',
	displayName: 'Engine v2 (2.0.0)',
	replaySupported: true,
	defaultConfig: {
		tickRate: 60,
		worldWidth: 720,
		worldHeight: 1280,
		playerLives: 3
	},
	createSession,
	createReplaySession,
	simulate
};
```

Then register it:

```ts
import { engineV1Definition } from './v-1.0.0';
import { engineV2Definition } from './v-2.0.0';

const registeredEngines = [engineV1Definition, engineV2Definition] as const;
```

## Where To Change What

If you want to change gameplay rules for a new engine version:

- spawning, collisions, damage, score: `v-x.y.z/step.ts`
- default world state: `v-x.y.z/world.ts`
- deterministic batch validation: `v-x.y.z/core.ts`
- runtime session behavior: `v-x.y.z/session.ts`
- replay stepping: `v-x.y.z/replay.ts`
- constants and tuning knobs: `v-x.y.z/constants.ts`

If you want to change the public protocol shared by all versions:

- enums and renderer-facing types: `types.ts`
- public session/replay contracts: `session.ts`, `replay.ts`
- version contract: `definition.ts`

## Backward Compatibility Rules

The most important rule:

- historical runs are part of the public compatibility surface

That means:

- do not remove old engine versions from the registry if you still need their replays/validation
- do not silently rewrite an old version's logic after runs have already been stored for it
- do not change the meaning of existing public enum values used by persisted runs

Safe changes:

- add a new engine version folder
- add new enum members to the public contract
- add optional fields to public payloads
- keep old public values as legacy compatibility values

Risky changes:

- removing enum members from `types.ts`
- renaming public values already used by stored runs
- changing how an old version behaves without changing its version string
- making replay/validation resolve to "latest" instead of stored `engineVersion`

## Legacy / Compatibility Guidance

The root `types.ts` file is intentionally treated as an append-only compatibility layer.

In practice:

- older versions may emit only a subset of the public enums
- newer versions may add values
- values that disappear from new gameplay can remain in the public contract as legacy values

This is expected and acceptable. The goal is not "perfectly minimal types"; the goal is "old runs still work."

## Recommended Mental Model

Think of the root `engine/*` files as a protocol layer, and each `v-x.y.z/*` folder as a protocol implementation.

The app should talk to the protocol.
Only the registry should know which implementation to pick.
