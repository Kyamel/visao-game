# Fairplay

## Status

Primeiro corte implementado em `src/lib/fairplay`.

O objetivo desta camada e separar o contrato generico de validacao deterministica
do jogo concreto que existe hoje. A pasta `src/lib/fairplay` nao deve conhecer
nenhum jogo especifico, nem importar Phaser, Svelte, banco ou a engine do Visao
Game.

## Fronteira

```text
Fairplay logic contract
  -> state, commands, step, summarize, validateClaim

Fairplay executable contract
  -> simulate, simulateChunk, validateClaim
```

O SaaS deve depender do contrato executavel. Cada jogo, incluindo o Visao Game,
fica responsavel por publicar sua propria logica ou adapter fora da lib generica.

## Arquivos principais

- `src/lib/fairplay/types.ts`: tipos publicos do protocolo Fairplay.
- `src/lib/fairplay/rng.ts`: RNG deterministico seedado usado pelo runner generico.
- `src/lib/fairplay/runner.ts`: transforma uma logica pura em executavel de servidor.

## Contrato de logica pura

Uma logica Fairplay declara:

- `gameId`
- `buildId`
- `protocolVersion`
- `tickRate`
- `defaultConfig`
- `createInitialState`
- `step`
- `summarize`
- `validateClaim`
- `createCheckpoint` e `restoreCheckpoint` opcionais

O runner fornece `rng`, `dt`, `tick`, `config`, `context` e comandos efetivos do
tick. O `step` deve retornar novo estado e eventos opcionais.

## Commands

`FairplayCommandFrame<TCommand>` representa o estado efetivo de comando a partir
daquele tick:

```ts
{ tick: 120, commands: [{ type: 'move', x: 1, y: 0 }] }
```

O frame substitui os comandos ativos ate o proximo frame. Isso preserva o modelo
compacto de input por mudanca e resolve o caso de botoes pressionados atravessando
fronteiras de chunk.

## Checkpoints

O checkpoint Fairplay guarda:

- `tick`
- estado do RNG
- checkpoint da logica
- comandos ativos no fim do trecho

Isso permite retomar chunk sem voltar ao tick zero e sem perder comandos que
continuam ativos.

## Adapter do Visao Game

O adapter do jogo atual nao fica dentro de `src/lib/fairplay`. Ele vive em
`packages/visao-engine/src/fairplay-adapter.ts`, porque conhece o contrato legado
`EngineDefinition` e detalhes do Visao Game.

Esse adapter expõe:

- `gameId = "visao-game"`
- `buildId = engine.engineVersion`
- `simulate(...)` usando `engine.simulate(...)`
- `simulateChunk(...)` usando `engine.simulateChunk(...)`
- conversores entre `InputFrame` e `FairplayCommandFrame<{ buttons: number }>`

Esse adapter e uma ponte temporaria importante: permite evoluir o SaaS para um
contrato generico sem reescrever a engine do jogo de uma vez.

## Atention

A resposta honesta: **o núcleo está no caminho certo, mas ainda não está completo o bastante como contrato público de SaaS genérico**.

Ele é genérico no ponto mais importante: não assume score. Hoje a interface tem generics para:

- `TState`
- `TCommand`
- `TEvent`
- `TResult`
- `TConfig`
- `TCheckpoint`
- `TClaim`

Então um `TResult` poderia ser:

```ts
// speedrun
{ completed: true; timeMs: number; deaths: number; penalties: number }

// xadrez
{ winner: 'white' | 'black' | 'draw'; reason: 'checkmate' | 'timeout' | 'resign' }

// puzzle
{ solved: boolean; moves: number; stars: 3 }

// roguelike tipo Hades
{ cleared: boolean; biome: string; timeMs: number; score?: number; seed: string }
```

Ou seja: **não está acoplado a pontuação máxima**.

Mas tem lacunas importantes:

1. **Multiplayer ainda não é first-class**

   Dá para colocar `playerId` dentro de `TCommand`, tipo:

   ```ts
   {
   	playerId: 'p1';
   	type: 'move';
   	x: 1;
   	y: 0;
   }
   ```

   Mas o contrato ainda não declara participantes, times, ordem de turnos, autoridade de cada jogador, ou múltiplos streams de comando. Para multiplayer assíncrono/non-real-time, isso deveria virar parte explícita do contrato.

2. **Ranking/leaderboard ainda está fora do contrato**

   `TResult` é genérico, mas o SaaS ainda não sabe como ordenar resultados genericamente. Speedrun quer menor tempo. Arcade quer maior score. Puzzle pode querer mais estrelas, depois menos movimentos. Xadrez talvez nem tenha leaderboard simples, mas histórico/rating.

   Falta algo tipo:

   ```ts
   rankings: [
   	{ id: 'best_time', field: 'timeMs', order: 'asc' },
   	{ id: 'high_score', field: 'score', order: 'desc' }
   ];
   ```

3. **O input log atual é mais natural para jogo action/arcade**

   `FairplayCommandFrame` hoje representa “estado efetivo de comando a partir do tick”. Isso encaixa bem em tecla segurada, movimento, tiro, etc.

   Para xadrez/puzzle, o mais natural é “lista de ações discretas”:

   ```ts
   { tick: 12, commands: [{ type: 'move_piece', from: 'e2', to: 'e4' }] }
   ```

   Funciona, mas talvez o contrato deva diferenciar melhor `stateful input` e `action log`.

4. **Falta schema/manifest para o servidor entender artifacts**

   Para SaaS real, o contrato precisa descrever build, exports, versão de protocolo, schemas de config/command/result/claim, capabilities, ranking modes e limites de execução.

5. **Jogos tipo Hades funcionam em princípio, mas exigem disciplina**

   Sim, desde que toda lógica autoritativa esteja no `step`: colisão, inimigos, procedural generation, loot, dano, fim de run. Phaser/DOM/audio/canvas ficam só na renderização. RNG sempre via Fairplay.

Então eu diria assim:

**A interface atual é um bom núcleo de simulação determinística genérica, mas ainda é MVP. Ela cobre bem single-player determinístico com replay/validação por seed e comandos. Para virar contrato sólido de SaaS para vários gêneros, precisamos adicionar explicitamente multiplayer, ranking policies, schemas/manifest e talvez dois modos de input: comandos contínuos por tick e ações discretas.**
