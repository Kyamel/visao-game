<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { createGame } from '$lib/game/createGame';

  let container: HTMLDivElement;
  let game: Phaser.Game | null = null;

  onMount(async () => {
    game = createGame(container);
  });

  onDestroy(() => {
    game?.destroy(true);
    game = null;
  });
</script>

<svelte:head>
  <title>Jogar | Visão Júnior Challenge</title>
</svelte:head>

<h1>Jogo</h1>
<p>Use as setas esquerda e direita para desviar.</p>

<div
  bind:this={container}
  style="width: 360px; height: 640px; margin: 0 auto; border: 1px solid #444;"
></div>