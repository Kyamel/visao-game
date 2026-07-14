# SaaS de validacao deterministica

## Objetivo

Transformar o Visao Game em uma plataforma generica de anti-cheat para jogos 2D arcade feitos em Phaser, sem obrigar o dev indie a criar backend, fila, banco, replay, leaderboard ou infraestrutura de validacao.

O produto deve ter duas partes:

- **SDK open source**: mini framework TypeScript sobre Phaser que separa simulacao, comandos, replay e apresentacao.
- **SaaS hospedado**: API e workers que executam a simulacao autoritativa, validam runs, persistem contas, replays e leaderboards.

O Visao Game atual deve virar o primeiro jogo exemplo e prova real da plataforma.

## Tese do produto

O cliente nunca e autoridade sobre score, colisao, tempo, fim de partida ou premios. Ele so envia:

- identificador da build logica do jogo
- seed autoritativa
- config autoritativa
- inputs por tick ou por mudanca
- claim final do que aconteceu

O servidor baixa ou resolve a mesma build logica, reexecuta a simulacao em ambiente isolado e decide se a run e valida.

## Fronteiras

```text
Jogo Phaser do dev
  -> render, assets, audio, camera, input bruto, UI

SDK deterministico
  -> fixed tick, commands, state, events, replay, integracao opcional com API

CLI/bundler
  -> empacota a logica pura, checa determinismo, publica artifact

SaaS
  -> games, builds, runs, chunks, validation jobs, users, leaderboard, replay

Simulation runtime
  -> executa artifact JS em sandbox isolado e compara resultado
```

## SDK Phaser

O SDK nao deve substituir Phaser. Ele deve ser uma camada opinativa em cima de `Phaser.Scene`.

Esta secao descreve o framework do lado do cliente. Ele e separado do SaaS de validacao, mas precisa produzir exatamente o material que o SaaS valida: seed, config, versao logica, commands por tick, chunks, claim final e replay.

Pecas publicas do SDK:

- `SimulationScene<TState, TCommand, TEvent>`: base pequena para integrar o loop do Phaser com o runner.
- `FixedStepRunner`: acumula `delta`, roda ticks fixos e entrega snapshots para render.
- `CommandCollector<TCommand>`: converte teclado, touch, gamepad e pointer em comandos serializaveis.
- `ViewAdapter<TState, TEvent>`: sincroniza estado logico com sprites, containers, camera, som e particulas.
- `ReplayPlayer`: reexecuta seed + inputs localmente e fornece os mesmos snapshots.
- `CloudClient`: cliente opcional para start, chunks, submit, replay e leaderboard.
- `DeterministicRng`: RNG seedado suportado pelo SDK.

O dev deve pensar em quatro coisas:

```text
state    -> verdade serializavel do jogo
commands -> input intencional serializavel
step     -> regra pura por tick
view     -> projecao Phaser do state/events
```

### Modos da SimulationScene

`SimulationScene` deve suportar tres modos operacionais:

- `local`: roda a simulacao deterministica localmente, com seed/config locais, sem enviar dados para o SaaS.
- `recorder`: chama `CloudClient.startRun()`, usa seed/config autoritativos, grava commands por tick, envia chunks e produz o submit final.
- `replay`: recebe seed/config/inputs/build de uma run validada e usa `ReplayPlayer` para reconstruir snapshots para o `ViewAdapter`.

Em modo `recorder`, a cena deve produzir um `Run` completo para o SaaS:

```text
gameId
buildId ou logicVersion
seed autoritativa
config autoritativa
finalTick
inputChunks
clientClaim
metadata publica opcional
```

O recorder tambem deve conhecer fronteiras de chunk. Cada chunk precisa carregar os commands do intervalo e o estado efetivo de input no inicio do chunk (`initialCommands` ou equivalente), para evitar divergencia quando um botao permanece pressionado atravessando a fronteira.

### RNG deterministico

Toda aleatoriedade da simulacao deve passar pelo `DeterministicRng` recebido no `step`. O codigo logico nao pode chamar `Math.random()` nem depender de tempo de parede.

Em runs competitivas, a seed vem do SaaS no `startRun`. Em modo local ou teste, a seed pode vir de config do dev. Em todos os casos, a mesma seed, config, versao logica e lista de commands precisa reconstruir o mesmo resultado.

O estado do RNG precisa ser parte do contrato reproduzivel por tick/chunk. Para o MVP, o runner pode avancar o RNG em ordem estritamente definida dentro do `step`; para checkpoints, a plataforma deve conseguir restaurar estado suficiente para continuar a simulacao sem mudar a sequencia de valores aleatorios.

### Phaser sem fisica autoritativa

Nao precisa de fork do Phaser. O caminho correto e instruir o dev a nao declarar `physics` na config do Phaser:

```js
new Phaser.Game({
	scene: [MyScene]
	// sem physics aqui
});
```

Sem a chave `physics`, o Phaser nao instancia Arcade, Matter ou outro sistema de fisica. A fisica deterministica vive inteiramente no `step(state, commands)` do SDK. O Phaser so recebe o estado final para renderizar sprites, camera, audio, UI e efeitos visuais.

Arcade e Matter podem continuar existindo em jogos nao competitivos ou efeitos puramente visuais, mas nao podem ser fonte de verdade para score, colisao, tempo, fim de partida, hit detection ou qualquer dado validado pelo SaaS.

## Contrato generico de simulacao

Este contrato e o equivalente generico do `EngineDefinition` atual.

```ts
export type GameLogicDefinition<TState, TCommand, TEvent, TResult, TCheckpoint = TState> = {
	gameId: string;
	logicVersion: string;
	protocolVersion: 1;
	tickRate: number;
	defaultConfig: unknown;

	createInitialState(input: { seed: string; config: unknown }): TState;

	step(input: {
		state: TState;
		commands: TCommand[];
		tick: number;
		dt: number;
		rng: DeterministicRng;
	}): {
		state: TState;
		events: TEvent[];
	};

	summarize(input: { state: TState; tick: number }): TResult;

	validateClaim(input: { serverResult: TResult; clientClaim: unknown }): ValidationDecision;

	createCheckpoint?(state: TState): TCheckpoint;
	restoreCheckpoint?(checkpoint: TCheckpoint): TState;
};
```

`TResult` precisa ser generico. Para um jogo ele pode ser `{ score, kills, duration }`; para outro pode ser `{ bestLapMs, checkpoints, penalties }`.

## Commands e input log

O SDK deve gravar comandos, nao input bruto do Phaser.

Exemplo:

```ts
type Command =
	| { type: 'move'; x: -1 | 0 | 1; y: -1 | 0 | 1 }
	| { type: 'jump'; pressed: boolean }
	| { type: 'shoot'; pressed: boolean };
```

O formato persistido deve permitir:

- delta por mudanca, para input log pequeno
- commands multiplos no mesmo tick
- `initialCommands` ou estado efetivo no inicio do chunk
- compactacao futura

## CLI e bundler

O CLI deve ser o `wrangler` da plataforma.

Comandos alvo:

```bash
pnpm dlx visao init
pnpm dlx visao dev
pnpm dlx visao check
pnpm dlx visao bundle
pnpm dlx visao deploy
pnpm dlx visao runs tail
```

Responsabilidades:

- encontrar o entrypoint da logica pura
- gerar bundle JS ESM sem imports de Phaser, DOM, Node, rede ou storage
- gerar manifest com hash, versao, tick rate, exports e schema
- rodar lints de determinismo
- publicar o artifact para a plataforma
- rodar simulacoes locais de smoke test contra fixtures

Checks minimos de determinismo:

- bloquear `Math.random()`
- bloquear `Date.now()`, `new Date()` e timers
- bloquear `fetch`, WebSocket, storage, DOM, canvas, audio e APIs globais fora da allowlist
- bloquear imports de `phaser` no entrypoint logico
- bloquear mutacao de globais e estado singleton entre runs
- avisar sobre iteracao de estruturas com ordem instavel quando aplicavel
- exigir RNG fornecido pelo SDK
- detectar `physics` na config do `new Phaser.Game(...)` em projetos que usam o SDK competitivo

Os checks devem usar AST. String matching serve so como fallback ou mensagem auxiliar.

Exemplo de aviso:

```text
warning fairplay: physics engine detected in Phaser config
  Arcade/Matter physics are non-deterministic.
  Remove the 'physics' key and use your SimulationStep for game logic.
```

## Execucao segura de artifacts

Nao usar `eval` diretamente dentro do processo principal do backend.

O modelo certo e executar cada artifact em sandbox isolado, com capacidade limitada:

- isolate/worker separado por tenant/build
- limite de CPU, memoria e tempo
- allowlist de globais
- sem rede por padrao
- cache por hash do artifact
- assinatura ou hash imutavel do bundle
- cold start aceitavel para MVP, cache agressivo depois

Se a plataforma continuar em Cloudflare, o caminho mais natural e aproximar o artifact de um Worker/Module Worker isolado. Se isso ficar caro ou limitado demais, um runtime dedicado com V8 isolates e fila propria e mais defensavel do que `eval` no Worker da API.

## API SaaS

Rotas conceituais:

```text
POST /v1/games
POST /v1/games/:gameId/builds
POST /v1/games/:gameId/runs/start
POST /v1/runs/:runId/chunks
POST /v1/runs/:runId/submit
GET  /v1/runs/:runId/status
GET  /v1/runs/:runId/replay
GET  /v1/games/:gameId/leaderboards/:boardId
POST /v1/auth/anonymous
POST /v1/auth/session
```

Entidades centrais:

- `developers`: dono da conta SaaS
- `games`: jogos cadastrados por dev
- `game_builds`: artifacts imutaveis da logica deterministica
- `players`: identidade gerenciada pela plataforma ou mapeada pelo jogo
- `runs`: tentativa de partida
- `run_input_chunks`: inputs para validacao e replay
- `run_validation_checkpoints`: snapshots autoritativos
- `leaderboards`: regras de ranking por jogo
- `leaderboard_entries`: resultados validados materializados

## Leaderboard generico

O dev deve declarar leaderboards no manifest ou dashboard:

```ts
leaderboards: [
	{
		id: 'score',
		sort: 'desc',
		valuePath: 'score',
		dedupe: 'best_per_player'
	},
	{
		id: 'speedrun',
		sort: 'asc',
		valuePath: 'durationMs',
		dedupe: 'best_per_player'
	}
];
```

O SaaS nao deve assumir que score sempre e maior-melhor. Ele deve tratar resultado validado como objeto generico e leaderboards como projecoes configuradas.

## Replay generico

Replay salvo deve ser:

```text
gameId
buildId
logicVersion
seed
config
finalTick
inputChunks
serverResult
metadata publica
```

O SDK no browser deve conseguir carregar esse payload e rodar localmente a mesma simulacao, usando o `ViewAdapter` do jogo.

Replay nao e video. E seed + config + inputs + build logica.

## Migracao a partir do Visao Game

O codigo atual ja contem varios blocos do futuro SaaS:

- `EngineDefinition` vira `GameLogicDefinition`.
- `EngineSession` vira `FixedStepRunner` + `SimulationSession`.
- `InputFrame` vira log generico de commands por tick.
- `simulate` e `simulateChunk` viram o contrato server-side do artifact.
- `run_input_chunks` e `run_validation_checkpoints` viram tabelas multi-tenant.
- `ReplayScene` vira exemplo de `ReplayPlayer`.
- `GameScene` vira exemplo de `SimulationScene` com `ViewAdapter`.

Primeiro passo recomendado:

1. Criar pacote interno `src/lib/deterministic-sdk` com interfaces genericas.
2. Adaptar o Visao Game para consumir esse pacote sem mudar comportamento.
3. Extrair CLI experimental que empacota a engine atual.
4. Criar tabelas multi-tenant em paralelo, sem remover as rotas atuais.
5. Publicar um exemplo Phaser pequeno usando o SDK fora do app principal.

## MVP comercial

Escopo minimo que valida a proposta:

- SDK Phaser com `SimulationScene`, `FixedStepRunner`, `CommandCollector`, `ViewAdapter` e replay local.
- CLI com `check`, `bundle` e `deploy`.
- SaaS com cadastro de game/build, start run, chunks, submit, status, replay e leaderboard.
- Execucao server-side isolada por artifact hash.
- Dashboard simples para ver builds, runs validadas, rejeicoes e top leaderboard.
- Dois exemplos: shooter top-down e platformer/speedrun sem fisica Phaser como fonte de verdade.
- Um terceiro exemplo focado em replay/validacao: joga uma run curta, envia para o SaaS, consulta status validado e abre o replay local com `ReplayPlayer`.

Fora do MVP:

- ECS completo
- multiplayer
- UI framework proprio
- wrapper amplo de Phaser
- fisica Matter/Arcade como autoridade
- marketplace de plugins
- heuristicas anti-cheat nao deterministicas

## Riscos principais

- **Sandbox de JS do cliente**: e o risco tecnico mais importante. `eval` simples compromete seguranca e isolamento.
- **Determinismo real em JS**: o SDK precisa ser estrito e pequeno para reduzir fontes de divergencia.
- **API generica demais**: o produto deve focar primeiro em arcade 2D com tick fixo, estado serializavel e regras puras.
- **Custo de validacao**: chunks e checkpoints precisam existir desde cedo para runs longas.
- **DX**: se separar logica e render for trabalhoso, o dev indie volta a escrever tudo dentro da Scene.

## Decisao de posicionamento

O produto nao deve prometer "anti-cheat universal". A promessa inicial deve ser:

> Validacao server-side, replay e leaderboard confiavel para jogos Phaser 2D deterministicos, sem o dev gerenciar backend.

Essa promessa e estreita, testavel e alinhada com o que o projeto atual ja prova.
