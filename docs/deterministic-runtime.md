# Deterministic Runtime Architecture

> Objetivo: o navegador e o servidor executam a mesma simulação.
> O Phaser deixa de ser a implementação do jogo e vira apenas a camada de apresentação.

---

## Resumo

O projeto já tem três peças valiosas:

- `src/lib/engine/` já contém uma engine determinística compartilhada
- o servidor já valida runs reexecutando essa engine
- o replay já é persistido no banco via snapshots comprimidos

O principal desalinhamento atual é que o jogo ao vivo ainda roda sua própria lógica em [`src/game/scenes/GameScene.ts`](../src/game/scenes/GameScene.ts), enquanto o servidor usa [`src/lib/engine/core.ts`](../src/lib/engine/core.ts). Isso cria duas fontes de verdade para spawn, colisão, score e progressão.

Se o objetivo é ter replay confiável e anti-cheat forte, a regra arquitetural precisa ser:

```text
inputs -> engine compartilhada -> estado autoritativo -> Phaser renderiza
```

Nunca:

```text
inputs -> Phaser calcula gameplay -> servidor tenta aproximar depois
```

---

## Estado Atual

### O que já está no lugar certo

- [`src/lib/engine/core.ts`](../src/lib/engine/core.ts) já simula ticks, RNG, inimigos, balas, colisões e score
- [`src/lib/server/engine/validator.ts`](../src/lib/server/engine/validator.ts) já reexecuta a run no servidor
- [`src/lib/server/services/submit-run.service.ts`](../src/lib/server/services/submit-run.service.ts) já remonta chunks + submit final e persiste o resultado oficial
- [`src/lib/server/repositories/run-repository.ts`](../src/lib/server/repositories/run-repository.ts) já comprime e salva snapshots no banco
- [`src/routes/api/run/[id]/replay/+server.ts`](../src/routes/api/run/%5Bid%5D/replay/+server.ts) já devolve os snapshots persistidos
- [`src/game/scenes/ReplayScene.ts`](../src/game/scenes/ReplayScene.ts) já consegue renderizar replay a partir de `EngineSnapshot[]`

### Onde está a divergência

- [`src/game/scenes/GameScene.ts`](../src/game/scenes/GameScene.ts) ainda implementa spawn, tiros, dano, score, boss, power-up e game over no Phaser
- [`src/game/systems/DifficultySystem.ts`](../src/game/systems/DifficultySystem.ts) duplica regras que já existem na engine
- [`src/game/entities/*`](../src/game/entities) carregam comportamento de gameplay, não apenas visualização
- [`src/game/engine/input-recorder.ts`](../src/game/engine/input-recorder.ts) redefine `InputBits`, em vez de importar os tipos compartilhados

Hoje o replay é fiel ao que o servidor simulou, mas a partida jogada no cliente ainda pode divergir do replay oficial.

---

## Arquitetura Alvo

## 1. Engine Compartilhada

`src/lib/engine/` deve concentrar toda a simulação determinística e todos os contratos públicos da partida:

- tipos de input
- estado completo do mundo
- step por tick
- serialização de replay
- reconstrução de run a partir de `seed + config + inputs`

Estrutura sugerida:

```text
src/lib/engine/
  types.ts
  constants.ts
  rng.ts
  world.ts
  step.ts
  session.ts
  replay.ts
  codec.ts
```

### Contratos principais

- `createEngineSession(ctx): EngineSession`
- `session.step(buttons): EngineFrame`
- `simulate(ctx, frames, finalTick): SimulationResult`
- `buildReplay(result): ReplayPayload`

`simulate(...)` continua útil para o servidor.
`EngineSession` é o que falta para o cliente usar a mesma lógica em runtime.

---

## 2. Phaser Como Adapter de Render

`src/game/` deve parar de decidir o que acontece no jogo. A função dela passa a ser:

- capturar input do teclado/touch
- avançar a `EngineSession`
- sincronizar sprites com o snapshot/frame retornado
- tocar efeitos visuais e sonoros derivados de eventos da engine

Em outras palavras:

- engine decide `playerX`, `enemy[]`, `score`, `lives`, `reason`
- Phaser decide sprite, tween, shake, partículas, HUD e áudio

### Regra prática

Se uma regra altera resultado da partida, ela pertence à engine.

Exemplos:

- spawn de inimigo: engine
- colisão: engine
- score passivo: engine
- boss threshold: engine
- animação de explosão: Phaser
- cor do HUD: Phaser
- shake de câmera: Phaser

---

## 3. Formato de Estado para Runtime

O replay atual usa snapshots esparsos, 1 por segundo. Isso é bom para persistência, mas insuficiente para o jogo ao vivo, porque o render precisa de estado a cada tick.

Por isso vale separar dois formatos:

### `EngineFrame`

Estado completo e efêmero de um tick, usado em runtime por cliente e servidor:

```ts
type EngineFrame = {
  tick: number;
  player: {
    x: number;
    y: number;
    lives: number;
  };
  score: number;
  reason: 'running' | 'death' | 'finished' | 'timeout';
  enemies: Array<{
    id: number;
    x: number;
    y: number;
    hp: number;
    kind: 'fighter' | 'asteroid' | 'boss';
  }>;
  playerBullets: Array<{ id: number; x: number; y: number }>;
  enemyBullets: Array<{ id: number; x: number; y: number }>;
  events: EngineEvent[];
};
```

### `EngineSnapshot`

Versão compacta para persistência e replay no banco:

- a cada 60 ticks
- no tick final
- opcionalmente em checkpoints relevantes

Isso permite:

- jogo ao vivo fluido no cliente
- replay barato no banco
- validação autoritativa no servidor

---

## 4. Replay Persistido

Há dois caminhos possíveis para replay.

### Opção A: persistir snapshots do servidor

É o que o projeto já faz hoje.

Vantagens:

- abertura instantânea do replay
- payload pequeno
- não precisa ressimular no cliente

Limitação:

- o replay fica preso ao formato salvo
- se a UI de replay quiser detalhes extras, o snapshot precisa evoluir

### Opção B: persistir apenas seed + config + inputs

O cliente baixa o input log e ressimula localmente.

Vantagens:

- storage mínimo
- replay sempre usa a engine mais próxima da simulação real
- ótimo para auditoria

Limitações:

- mais CPU no cliente ao abrir replay
- replay exige compatibilidade exata de versão da engine

### Recomendação para este projeto

Usar um formato híbrido:

- canônico para auditoria: `seed + engineVersion + config + input log`
- otimizado para UX: `state_snapshots_json`

Assim:

- o servidor consegue validar 100% da run
- o replay pode abrir rápido com snapshots
- se um dia for preciso, também é possível reprocessar a run inteira a partir dos inputs

---

## 5. Fonte Canônica do Replay

Para anti-cheat, a prova da partida não é o snapshot.
A prova da partida é:

```text
run metadata + seed + engineVersion + config + inputs completos
```

Os snapshots são derivados dessa prova.

No banco, a run idealmente deve ser suficiente para:

1. reexecutar a partida do zero
2. conferir o resultado oficial
3. regenerar snapshots se o formato mudar
4. exibir replay rápido sem ressimular tudo

### Recomendações de persistência

Além do que já existe em `runs` e `run_input_chunks`, vale tratar como obrigatórios para auditoria:

- `seed`
- `engine_version`
- `config_json`
- `final_tick`
- chunks completos de input
- `official_score`
- `end_reason`
- `state_snapshots_json`
- `final_state_hash`

Hoje o `hash` final é calculado pela engine, mas não está sendo persistido em `runs`.

---

## 6. Anti-Cheat

O fluxo correto de validação fica:

```text
POST /api/run/start
  -> servidor cria run + seed + version + config + submitToken

durante a partida
  -> cliente envia chunks de input

POST /api/run/submit
  -> servidor recompõe inputs
  -> servidor reexecuta a engine compartilhada
  -> servidor compara resultado oficial com a telemetria do cliente
  -> servidor persiste score oficial
  -> servidor salva replay derivado da simulação oficial
```

### O que o cliente pode mandar sem autoridade

- score estimado para UX
- duração em ms
- métricas de dispositivo
- telemetria

### O que o cliente não pode decidir

- score oficial
- morte
- colisões
- RNG
- drops
- boss spawn
- resultado final

Se o score enviado "não faz sentido" para a seed e para os inputs, a run deve ser rejeitada ou marcada.
O projeto já está próximo disso; o ganho real agora é fazer o cliente jogar exatamente a mesma simulação que o servidor valida.

---

## 7. Migração Recomendada

### Fase 1. Unificar contratos

- fazer `src/game/engine/input-recorder.ts` importar `InputBits` e `InputFrame` de `$lib/engine/types`
- parar de duplicar enum e tipos de input no cliente
- centralizar constantes compartilhadas da simulação em `src/lib/engine`

### Fase 2. Introduzir runtime incremental

- extrair de [`src/lib/engine/core.ts`](../src/lib/engine/core.ts) uma API incremental, por exemplo `createEngineSession`
- cada `step()` retorna um `EngineFrame`
- `simulate()` passa a ser apenas um loop em cima dessa sessão

### Fase 3. Reescrever `GameScene` como renderer

- remover de [`src/game/scenes/GameScene.ts`](../src/game/scenes/GameScene.ts) a lógica de spawn, score, dano e boss
- manter apenas captura de input, relógio fixo de 60 ticks e sincronização visual
- usar `EngineFrame.events` para explosão, hit, boss warning e sons

### Fase 4. Evoluir o replay

- manter snapshots comprimidos para abrir rápido
- opcionalmente oferecer modo "replay ressimulado" a partir de inputs para auditoria
- expandir snapshot se o replay precisar mostrar balas, power-ups ou outros elementos que hoje não estão serializados

### Fase 5. Persistir evidência completa

- salvar `final_state_hash` em `runs`
- garantir que a sequência de chunks seja suficiente para remontar todos os inputs sem ambiguidade
- versionar explicitamente qualquer mudança no formato de replay

---

## 8. Decisão Importante: Snapshot vs Input Log

Se você precisa escolher qual é a verdade da partida, escolha o input log.

Resumo:

- input log é a evidência
- snapshots são cache derivado
- Phaser é só visualização
- score oficial nasce apenas da simulação do servidor

Esse ponto é o que torna replay e anti-cheat compatíveis em vez de conflitantes.

---

## 9. Próximo Passo de Implementação

O passo mais valioso agora não é mexer no banco nem no replay.
É criar a camada incremental da engine e migrar o `GameScene` para consumir essa engine.

Enquanto isso não acontecer, o projeto continua com:

- replay oficial do servidor
- validação forte no backend
- mas partida ao vivo potencialmente diferente da simulação oficial

Quando essa convergência acontecer, você ganha de uma vez:

- replay fiel ao que o jogador viu
- anti-cheat muito mais confiável
- testes determinísticos melhores
- menos duplicação entre cliente e servidor
