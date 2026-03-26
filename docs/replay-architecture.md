# Replay Architecture

> Replay e um efeito direto da engine deterministica: se o input log e igual, o resultado e igual.

---

## Principio Central

A engine deterministica e a fonte unica de verdade do estado do jogo.
O Phaser e apenas um **renderer** — ele exibe o estado que a engine produz,
seja durante uma partida ao vivo ou durante um replay.

---

## Como funciona hoje

### 1. Server replay (runs validadas)

- O servidor salva o input log (`run_input_chunks`) ao validar a run.
- O endpoint `GET /api/run/:runId/replay` retorna seed, config e inputs.
- O cliente cria um replay com `createReplayRunner(...)`.

### 2. Offline replay (standalone)

- No modo `/game`, o input log e salvo em `localStorage`.
- O painel de historico lista as runs offline.
- Ao clicar, o cliente re-simula localmente.

---

## Fluxo do replay

```
1. Jogador termina a run
2. Servidor valida e salva inputs
3. Usuario abre /replay/:runId
4. Cliente chama /api/run/:runId/replay
5. ReplayScene re-simula e renderiza
```

---

## Implementacao no cliente

- `createReplayRunner(container, data)` cria uma instancia Phaser dedicada
- `ReplayScene` pre-simula os frames com `createReplaySession(...)`
- HUD de replay mostra tempo, score, vidas e status

---

## Observacao sobre versoes

O replay usa a **engine atual**. Se a engine mudar, replays antigos podem divergir.
Quando isso for um problema, a mitigacao e:

- versionar a engine e escolher a versao correta no replay, ou
- congelar a engine para replays antigos.
