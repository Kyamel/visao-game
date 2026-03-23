# Visão Júnior — Space Runner (Phaser)

Protótipo inicial do jogo em **Phaser + TypeScript**, isolado do frontend.  
O jogo conversa apenas com uma **API mockada** no final da run.

## O que já tem

- movimento em 8 direções
- tiro automático
- inimigos e asteroides
- naves inimigas atirando de volta
- boss a cada 1000 pontos
- dificuldade escalando com o tempo
- 3 vidas por run
- powerups:
  - escudo
  - tiro 2x
  - score 2x
- formulário de fim de jogo dentro do Phaser
- mock de chamada HTTP para salvar:
  - nome
  - score
  - email opcional

## Estrutura

```txt
src/
  game/
    config.ts
    services.ts
    ui.css
    entities/
      Bullet.ts
      Enemy.ts
      Player.ts
      PowerUp.ts
    scenes/
      BootScene.ts
      GameScene.ts
    systems/
      DifficultySystem.ts
    types.ts
  main.ts
public/
  assets/
  audio/
```

## Rodando

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Onde trocar o mock pela API real

Arquivo:

```ts
src/game/services.ts
```

Hoje ele faz isso:

```ts
export async function saveScoreMock(payload) {
  console.log('Mock API payload =>', payload);
  await wait(900);
  return {
    ok: true,
    rank: 7,
    runId: 'run_xxx',
    message: 'Score salvo com sucesso no mock local.'
  };
}
```

Depois você pode trocar por algo assim:

```ts
export async function saveScoreMock(payload) {
  const response = await fetch('/api/scores', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error('Falha ao salvar score');
  }

  return response.json();
}
```

## Observações

- Os assets visuais são SVGs simples gerados localmente para facilitar customização.
- Os sons `.wav` também foram gerados localmente como placeholders livres de copyright.
- O jogo foi separado para depois encaixar fácil em uma página Svelte/SvelteKit sem acoplamento direto.

## Próximo passo recomendado

O próximo passo certo é:
1. encaixar esse jogo numa rota Svelte,
2. criar a API real de score,
3. depois fazer leaderboard e `/me`.
