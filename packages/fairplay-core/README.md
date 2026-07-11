# fairplay-core

The generic deterministic-simulation SDK that the Fairplay validation SaaS
consumes. A game implements a `FairplayLogicDefinition` — pure `step`, injected
`rng`, serializable `state` and `commands` — and the SaaS re-runs it server-side
to decide whether a submitted run is real.

**Why the rng is injected, not embedded.** A specific game (like visao-game's
engine) can keep its rng inside its world state and never think about it. An SDK
cannot: it has to checkpoint and resume arbitrary games, so the rng state is a
first-class part of the reproducible contract (`checkpoint.rng`), threaded by
the runner. That is the one deliberate difference from the visao-game engine,
and the reason the engine reaches the SDK through an adapter rather than being
one directly.

## Surface

| Export                                               | What                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------ |
| `defineFairplayLogic`                                | validate + brand a `FairplayLogicDefinition`                 |
| `createFairplayExecutable`                           | turn logic into the `simulate`/`simulateChunk` the SaaS runs |
| `simulateFairplayRun` / `simulateFairplayChunk`      | the deterministic runner                                     |
| `createDeterministicRng` / `restoreDeterministicRng` | seeded Mulberry32                                            |
| `types`                                              | the protocol: state, commands, events, checkpoints, claims   |

## Status

The protocol and runner are complete and tested. No game runs through it in
production **yet** — visao-game bridges its existing engine via an adapter
(`visao-engine`), and routing the game's authoritative validation through this
SDK is what proves it viable as a SaaS. See the visao-engine adapter.
