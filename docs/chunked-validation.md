# Validacao incremental por chunk

## Status

Implementado como caminho principal para novas runs, mantendo o pipeline antigo como fallback de compatibilidade.

## Problema que queremos resolver

Hoje a run inteira e enviada no final via `POST /api/run/submit`. O servidor:

1. carrega todo o input log
2. re-simula a run inteira do tick `0` ate `finalTick`
3. compara claim x resultado
4. persiste score oficial e ranks

Isso concentra custo demais em uma unica invocacao do Worker. Runs longas aumentam o risco de bater limite de CPU e devolver erro antes da validacao terminar.

## Ideia central

Trocar:

```text
1 request final pesado
```

por:

```text
varios requests curtos ao longo da partida
```

Cada request envia apenas um chunk de inputs, por exemplo 1 minuto de gameplay. O servidor valida somente aquele trecho, persiste um checkpoint autoritativo, e o proximo chunk continua dali.

No final da run, o cliente ainda chama `POST /api/run/submit`, mas agora esse submit so precisa simular a cauda que ainda nao foi prevalidada.

## Fluxo alvo

### Durante a run

```text
1. Cliente chama /api/run/start
2. Servidor cria a run
3. Cliente joga e acumula 1 chunk de input
4. Cliente envia chunk 0
5. Servidor valida chunk 0
6. Servidor salva checkpoint no tick final do chunk 0
7. Cliente envia chunk 1
8. Servidor retoma a simulacao a partir do checkpoint 0
9. Servidor valida chunk 1
10. Servidor salva checkpoint 1
```

### No submit final

```text
1. Cliente envia o input log completo e o finalTick em /api/run/submit
2. Servidor carrega o checkpoint mais recente
3. Servidor simula apenas o trecho restante
4. Servidor confirma que o estado terminal bate com a simulacao oficial
5. Run vira validated ou rejected
```

## Por que essa estrategia encaixa na engine atual

A engine de hoje ja tem uma separacao util:

- `createEngineSession(...)` para runtime incremental
- `simulate(...)` para simulacao em batch no servidor
- `snapshotWorld(...)` para gerar snapshot profundo do mundo
- `EngineSession.snapshot()` ja exposto no contrato do runtime

Isso significa que o projeto ja possui metade do caminho para checkpoints. O que ainda falta e transformar esse snapshot em um contrato publico e suportar restauracao do estado no servidor.

## O que precisa ser verdade para funcionar bem

### 1. Checkpoint autoritativo completo

O servidor precisa conseguir continuar uma simulacao sem voltar ao tick `0`.

Hoje o `WorldState` da engine `1.2.1` ja contem praticamente tudo que importa:

- `tick`
- `rng`
- `nextId`
- `bossCount`
- timers de spawn e cooldown
- player
- inimigos
- bullets
- powerups
- railguns
- score
- contadores especiais
- kill stats
- `endReason`

Esse estado virou um contrato suportado pela engine `1.2.1` via `simulateChunk(...)` e `createSessionFromCheckpoint(...)`.

### 2. Ordem e idempotencia

- chunk `3` nao pode ser aplicado antes do `2`
- reenviar chunk `2` nao pode duplicar efeito
- cada chunk precisa ter `chunkIndex`, `fromTick` e `toTick`
- cada chunk tambem precisa trazer `initialButtons`, que e o estado efetivo dos botoes no `fromTick`

### 3. Verdade sobre o fim da run

O cliente pode dizer "a run ainda nao acabou", mas o servidor pode descobrir que o jogador morreu no meio do chunk.

Nesse caso, o servidor precisa:

- encerrar a run ali
- rejeitar chunks posteriores
- marcar a run como `validated` ou `rejected` conforme a regra definida

### 4. Abandono e expiracao

Se o cliente parar de mandar chunks, a run nao pode ficar indefinidamente "em andamento". A proposta e expirar runs sem progresso por algo como 10 minutos.

## Estrategia de API

### Endpoint incremental

O projeto agora usa:

```text
POST /api/run/:runId/chunks
```

Payload sugerido:

```ts
{
  submitToken: string;
  chunkIndex: number;
  fromTick: number;
  toTick: number;
  initialButtons: number;
  inputs: InputFrame[];
}
```

Resposta sugerida:

```ts
{
  success: boolean;
  runId: string;
  acceptedChunkIndex: number;
  validationStatus: 'receiving' | 'validated';
  lastValidatedTick: number;
  reason?: string;
}
```

### Papel atual de `POST /api/run/submit`

Ele continua existindo por 3 motivos:

- fechamento oficial da run
- compatibilidade com clientes antigos
- fallback caso nem todos os chunks tenham sido enviados

## Estrategia de persistencia no D1

### Persistencia atual

#### `run_input_chunks`

Pode ser reaproveitada, mas precisa deixar de assumir um unico `chunk_index = 0`.

Campos ja existentes que continuam uteis:

- `run_id`
- `chunk_index`
- `from_tick`
- `to_tick`
- `input_count`
- `payload_json`

#### Tabela `run_validation_checkpoints`

Sugestao:

```text
run_id
chunk_index
from_tick
to_tick
world_snapshot_json
final_state_hash
score
end_reason
created_at
```

Objetivo:

- guardar o ultimo estado autoritativo validado
- permitir retomar a simulacao sem reprocessar tudo
- ajudar em debug e auditoria

#### Campos adicionados em `runs`

- `last_validated_chunk_index`
- `last_validated_tick`
- `last_chunk_received_at`

## Status e transicoes

O schema de status nao ganhou um estado `receiving`. A run continua em `started` enquanto recebe chunks e so muda para `validated` ou `rejected` no fechamento. `queued/processing` continuam reservados para o pipeline legado/fallback.

## Estrategia de engine

### Onde a engine atual ajuda

Na `v-1.2.1`, a engine ja expoe:

- `createEngineSession(ctx)`
- `snapshotWorld(world)`
- `WorldState` serializavel

Isso e um sinal forte de que a engine foi desenhada com um estado deterministico bem definido.

### O que foi refatorado

- `EngineDefinition` ganhou suporte opcional a `simulateChunk(...)`
- a `v-1.2.1` agora consegue retomar a simulacao de um `WorldState`
- o servidor salva checkpoints por chunk
- o cliente envia chunks periodicos durante a gameplay
- o submit final reaproveita checkpoint em vez de sempre recomputar do tick `0`

#### 1. Contrato publico de checkpoint

Hoje o contrato publico da engine (`packages/visao-engine/src/definition.ts` e `packages/visao-engine/src/session.ts`) nao define um tipo estavel de checkpoint entre versoes.

Precisamos introduzir algo como:

```ts
type EngineCheckpoint = unknown;
```

Idealmente com API explicita por versao:

```ts
type EngineDefinition = {
  ...
  createSession: (ctx: RunContext) => EngineSession;
  createSessionFromCheckpoint: (
    ctx: RunContext,
    checkpoint: EngineCheckpoint
  ) => EngineSession;
  serializeCheckpoint: (session: EngineSession) => EngineCheckpoint;
  simulateChunk: (
    ctx: RunContext,
    checkpoint: EngineCheckpoint | null,
    inputs: InputFrame[],
    toTick: number
  ) => ChunkSimulationResult;
};
```

#### 2. Restauracao de sessao

Hoje `createEngineSession(...)` sempre parte de `createInitialWorld(seed)`.

Precisamos permitir:

```ts
createEngineSession(ctx, { checkpoint });
```

ou uma funcao separada:

```ts
createEngineSessionFromCheckpoint(ctx, checkpoint);
```

#### 3. Simulacao incremental no servidor

Hoje `core.ts` expoe `simulate(ctx, inputs, finalTick)` e sempre reprocessa desde o inicio.

Precisamos de uma funcao incremental, por exemplo:

```ts
simulateChunk(ctx, checkpoint, inputs, toTick);
```

Ela deve:

1. restaurar o mundo inicial ou checkpoint
2. aplicar os inputs do trecho
3. rodar ate `toTick` ou ate a run terminar
4. devolver:
   - novo checkpoint
   - score parcial
   - hash parcial/final
   - `endReason`
   - tick final atingido

#### 4. Reuso da logica de step

Essa parte ja esta no lugar certo:

- `step(world, buttons)` e a unidade de evolucao do mundo
- tanto runtime quanto replay e servidor usam a mesma base

O objetivo do refactor nao e mudar a logica do jogo, e sim mudar como o servidor inicializa e retoma o mundo.

## Estrategia de validacao server-side

### Hoje

`validateRun(...)`:

- valida ordenacao dos inputs
- chama `engine.simulate(...)`
- compara o claim final do cliente

### Proposta

Separar em duas camadas:

#### `validateChunk(...)`

Responsavel por:

- garantir que o chunk esta em ordem
- garantir que o `chunkIndex` esperado bate
- simular so o trecho novo
- devolver checkpoint novo

#### `finalizeRunFromChunks(...)`

Responsavel por:

- processar o ultimo chunk
- confirmar `finalTick`
- confirmar razao final
- consolidar score oficial
- gravar rank e estado terminal

## Estrategia de cliente

O cliente precisa parar de guardar tudo para o final.

### Mudancas sugeridas no `GameScene`

- acumular input log em memoria por janela fixa, ex. 60 segundos
- fazer flush do chunk para o servidor
- se o flush confirmar, limpar o buffer local daquele trecho
- manter o ultimo `chunkIndex` confirmado

### No ultimo chunk

- enviar `isFinal = true`
- incluir `finalTick`
- parar de aceitar novos flushes depois de confirmacao terminal

### Robustez

Se um chunk falhar por rede:

- o cliente pode reenviar o mesmo `chunkIndex`
- o servidor deve tratar esse retry de forma idempotente

## Compatibilidade com replay

Replay nao precisa mudar de conceito.

A diferenca e que, no fim da run, o servidor pode:

- guardar todos os chunks validados em `run_input_chunks`
- opcionalmente guardar checkpoints intermediarios

O endpoint de replay continua podendo devolver:

- `seed`
- `config`
- `engineVersion`
- `inputs`
- `finalTick`

Ou, no futuro, pode ate suportar replay parcial por checkpoint. Mas isso e opcional.

## Vantagens

- reduz pico de CPU por request
- nao precisa introduzir infra nova agora
- detecta divergencia mais cedo
- deixa o banco com rastreabilidade melhor do processo de validacao

## Desvantagens e trade-offs

- aumenta numero de requests por run
- exige contrato de checkpoint por versao da engine
- complica um pouco o cliente e o schema
- exige politica clara para runs abandonadas e chunks fora de ordem

## Nota de CPU no Workers Free

Em 2026-04-13, o projeto estava rodando no plano Cloudflare Workers Free. Esse plano tem limite pratico muito baixo para CPU por request, e a validacao de chunks de 10s ainda fica acima desse limite em cenarios de endgame.

Benchmark local da engine `v-1.2.2`, em um chunk de 10s acima de 100k de score:

```text
Score inicial       : 108.729
Tick inicial        : 1.800
Ticks do chunk      : 600
Entidades antes     : 101
Entidades depois    : 113
Rodadas             : 7
CPU do chunk best   : 59.55 ms
CPU do chunk media  : 63.29 ms
CPU do chunk worst  : 70.44 ms
Media por tick      : 99.25 us
Chunks em 30s CPU   : 503.8
Checkpoint JSON     : 14.0 KiB
JSON.stringify      : 0.15 ms
```

Antes da otimizacao headless da engine, o mesmo cenario simples media aproximadamente `99.52 ms` para um chunk de 10s. Depois das otimizacoes, a media caiu para aproximadamente `63 ms`, mas isso ainda e varias vezes maior que o alvo de `10 ms` do Workers Free.

### Maior gargalo

O gargalo principal e a simulacao deterministica tick a tick, nao a serializacao do checkpoint.

Sinais que apontam para isso:

- `JSON.stringify` do checkpoint medido ficou em aproximadamente `0.15 ms`.
- o checkpoint ficou com cerca de `14 KiB`, pequeno perto do custo total.
- o custo medio por tick ficou perto de `99 us`.
- 600 ticks de um chunk de 10s acumulam cerca de `60 ms` so de simulacao.

O servidor nao pode pular ticks de 1s em 1s sem mudar o modelo de validacao. O estado de cada tick depende dos ticks anteriores: movimento, colisao, RNG, cooldowns, buffs, score passivo, boss, railgun, kamikaze, ghosts e destroyer. Se o servidor aceitar snapshots intermediarios enviados pelo cliente, ele deixa de validar autoritativamente a run.

### Otimizacoes ja aplicadas

- `simulateChunk` passou a usar um caminho headless (`stepWorld`) em vez de `step`.
- o caminho headless nao constroi `EngineFrame` para renderizacao Phaser em cada tick.
- eventos de renderer/audio nao sao emitidos durante simulacao server-side.
- raio de colisao de inimigo passou a ser cacheado no estado da entidade.
- balas orbitais passaram a consultar inimigo por mapa de ids, evitando `find` repetido.
- gravidade passou a iterar apenas asteroides, nao todos os inimigos.

Essas mudancas reduzem custo sem alterar regras de gameplay, porque a mutacao do `WorldState` continua seguindo a mesma ordem de simulacao.

### Estrategias possiveis a partir daqui

#### 1. Micro-chunks sincronizados

Reduzir `RUN_CHUNK_SECONDS` de `10s` para algo entre `0.5s` e `1s`.

Estimativa grosseira pelo benchmark atual:

- `10s` / 600 ticks: `~63 ms` medio.
- `1s` / 60 ticks: `~6.3 ms` so de simulacao.
- `0.5s` / 30 ticks: `~3.1 ms` so de simulacao.

O custo real do request tambem inclui parse JSON, schema, hash do token, consultas D1, inserts e update de checkpoint. Por isso `1s` pode ainda ficar apertado no Free, enquanto `0.5s` tende a ter mais folga.

Trade-off: aumenta muito o numero de requests por run.

#### 2. Endpoint de chunk mais barato

Separar o endpoint em duas responsabilidades:

- request do jogador persiste input bruto e retorna rapido;
- validacao/checkpoint roda fora do caminho critico.

Mesmo antes de usar Queue, da para reduzir trabalho sincrono do `/chunks` removendo tudo que nao precisa bloquear a resposta. No Free, porem, qualquer validacao de 10s continua grande demais.

#### 3. Cloudflare Queues com micro-validacao

Usar Cloudflare Queues para processar validacao em background. O `/chunks` vira produtor de mensagens e retorna rapido. O consumer valida pedacos pequenos e salva checkpoint.

Importante: Queue nao remove o limite de CPU por execucao do Worker Free. Se o consumer processar 10s de uma vez, o problema reaparece. Para Free, a Queue precisa processar micro-chunks, por exemplo `0.5s` ou `1s`, e reenfileirar o proximo trecho ate alcançar o fim.

Trade-offs:

- adiciona infra e fluxo assincrono;
- score pode ficar pendente por alguns segundos;
- exige idempotencia forte no consumer;
- melhora robustez contra request timeout e conexao ruim do jogador.

#### 4. Workers Paid

Se a meta for manter chunks de `10s`, o caminho mais simples e migrar para Workers Paid e configurar um limite de CPU maior. Nesse caso, o benchmark atual indica que 10s de chunk tem folga ampla contra 30s de CPU, mas ainda vale manter observabilidade para picos de endgame extremo.

Trade-off: custo financeiro, mas reduz complexidade tecnica.

#### 5. Otimizacoes profundas de engine

Ainda existem caminhos de otimizacao, principalmente em colisao, gravidade e estruturas de entidades. Exemplos:

- particionar entidades espacialmente para reduzir comparacoes de colisao;
- manter listas auxiliares de inimigos por tipo;
- reduzir uso de `Set`/`Map` nos trechos quentes;
- revisar gravidade de asteroide e balas orbitais;
- medir custo de D1 e parse JSON separadamente em ambiente Worker.

Essas mudancas podem ajudar, mas sao mais arriscadas porque aproximam a otimizacao da logica de gameplay. A meta de `10 ms` para 10s de gameplay provavelmente nao e realista so com micro-otimizacoes mantendo a mesma simulacao tick a tick.

### Recomendacao atual

Para continuar no Workers Free, a direcao mais realista e:

1. reduzir chunks para `0.5s` ou `1s`;
2. medir `/chunks` completo em ambiente Worker, nao so `simulateChunk`;
3. se `1s` ainda estourar, usar `0.5s`;
4. depois mover a validacao para Queue, mas mantendo micro-chunks no consumer;
5. se a quantidade de requests ficar ruim demais, comparar custo/complexidade contra Workers Paid.

## Ordem recomendada de implementacao

### Fase 1: preparar a engine

1. definir tipo de checkpoint publico por versao
2. permitir criar sessao a partir de checkpoint
3. implementar `simulateChunk(...)`
4. manter `simulate(...)` atual como wrapper que usa a API nova desde o estado inicial

### Fase 2: preparar persistencia

1. permitir multiplos `run_input_chunks`
2. criar `run_validation_checkpoints`
3. adicionar campos de progresso em `runs`

### Fase 3: endpoint incremental

1. criar `POST /api/run/:runId/chunks`
2. validar ordem, idempotencia e token
3. persistir chunk
4. simular trecho
5. persistir checkpoint
6. finalizar a run quando `isFinal = true`

### Fase 4: cliente

1. cortar o input log em janelas fixas
2. enviar chunk durante a run
3. reenviar chunk em caso de falha
4. mandar chunk final com `isFinal`

### Fase 5: transicao

1. manter `POST /api/run/submit` funcionando por compatibilidade
2. migrar o cliente oficial para chunks
3. remover o caminho antigo quando nao houver mais dependencia

## Recomendacao final

Se a equipe quiser minimizar risco e manter a stack atual, esta parece a proxima evolucao mais pragmatica:

- sem Cloudflare Queues por enquanto
- validacao incremental por chunk
- checkpoint autoritativo no D1
- refactor pequeno e focado na engine para suportar resume a partir de estado salvo

O criterio para considerar essa abordagem bem-sucedida e simples:

- o servidor nao pode mais precisar re-simular do tick `0` a cada novo trecho
- a maior parte do custo precisa ficar distribuida ao longo da partida, e nao concentrada no ultimo request
