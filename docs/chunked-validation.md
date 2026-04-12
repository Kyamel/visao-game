# Validacao incremental por chunk

## Status

Proposta de evolucao. Este documento descreve uma estrategia para substituir o submit final pesado por validacao incremental baseada em chunks, sem introduzir Cloudflare Queues neste primeiro passo.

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

No ultimo chunk, o cliente marca `isFinal = true` e informa `finalTick`. Se tudo bater, a run vira `validated`. Se algum chunk divergir, a run vira `rejected`.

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

### No ultimo chunk

```text
1. Cliente envia chunk N com isFinal = true e finalTick
2. Servidor valida o trecho
3. Servidor confirma que o estado terminal bate com a simulacao oficial
4. Run vira validated ou rejected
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

O grande ponto aqui e: esse estado precisa virar um contrato de checkpoint suportado oficialmente por cada versao da engine.

### 2. Ordem e idempotencia

- chunk `3` nao pode ser aplicado antes do `2`
- reenviar chunk `2` nao pode duplicar efeito
- cada chunk precisa ter `chunkIndex`, `fromTick` e `toTick`

### 3. Verdade sobre o fim da run

O cliente pode dizer "a run ainda nao acabou", mas o servidor pode descobrir que o jogador morreu no meio do chunk.

Nesse caso, o servidor precisa:

- encerrar a run ali
- rejeitar chunks posteriores
- marcar a run como `validated` ou `rejected` conforme a regra definida

### 4. Abandono e expiracao

Se o cliente parar de mandar chunks, a run nao pode ficar indefinidamente "em andamento". A proposta e expirar runs sem progresso por algo como 10 minutos.

## Estrategia de API

### Opcao recomendada

Manter `POST /api/run/start` e introduzir um endpoint incremental, por exemplo:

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
  inputs: InputFrame[];
  isFinal: boolean;
  finalTick?: number;
  anonymousProfile?: {
    name: string;
    course?: string;
  } | null;
}
```

Resposta sugerida:

```ts
{
  success: boolean;
  runId: string;
  acceptedChunkIndex: number;
  validationStatus: 'receiving' | 'validated' | 'rejected';
  lastValidatedTick: number;
  reason?: string;
}
```

### O que fazer com `POST /api/run/submit`

Duas opcoes razoaveis:

#### Opcao A

Descontinuar `submit` e migrar tudo para chunks.

#### Opcao B

Manter `submit` apenas como adaptador de compatibilidade temporaria:

- clientes antigos continuam mandando tudo no final
- clientes novos passam a usar chunks

Para rollout gradual, a opcao B e mais segura.

## Estrategia de persistencia no D1

### Tabelas novas sugeridas

#### `run_input_chunks`

Pode ser reaproveitada, mas precisa deixar de assumir um unico `chunk_index = 0`.

Campos ja existentes que continuam uteis:

- `run_id`
- `chunk_index`
- `from_tick`
- `to_tick`
- `input_count`
- `payload_json`

#### Nova tabela: `run_validation_checkpoints`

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

#### Campos novos em `runs`

Sugestao minima:

- `last_validated_chunk_index`
- `last_validated_tick`
- `last_chunk_received_at`
- `expires_at` ou algum marcador de stale

Opcional:

- `client_finished_at`
- `final_chunk_received_at`

## Estrategia de status da run

O fluxo atual usa:

```text
started -> queued -> processing -> validated/rejected
```

Para chunking incremental, a sugestao e separar "run ainda recebendo dados" de "run pronta para fechamento":

```text
started -> receiving -> finalized -> validated
                           \-> rejected
                           \-> expired
```

Se quiser minimizar mudanca, tambem da para reaproveitar os estados atuais, mas conceitualmente `queued/processing` deixam de representar bem a fase de upload de chunks.

## Estrategia de engine

### Onde a engine atual ajuda

Na `v-1.2.1`, a engine ja expoe:

- `createEngineSession(ctx)`
- `snapshotWorld(world)`
- `WorldState` serializavel

Isso e um sinal forte de que a engine foi desenhada com um estado deterministico bem definido.

### O que falta refatorar

#### 1. Contrato publico de checkpoint

Hoje o contrato publico da engine (`src/lib/engine/definition.ts` e `src/lib/engine/session.ts`) nao define um tipo estavel de checkpoint entre versoes.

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
