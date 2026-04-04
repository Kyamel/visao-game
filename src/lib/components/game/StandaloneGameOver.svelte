<script lang="ts">
  import Button from '$lib/components/ui/Button.svelte';
  import type { GameOverData } from '../../../game/types';
import { formatScore, formatDate } from '$lib/client/format';

  let {
    data,
    isPersonalBest,
    onrestart
  }: {
    data: GameOverData;
    isPersonalBest: boolean;
    onrestart: () => void;
  } = $props();
</script>

<div class="overlay">
  <div class="card">
    <p class="eyebrow">Fim da run</p>
    <div class="score">{formatScore(data.score)}</div>
    <p class="meta">Pontos · {data.duration}s</p>

    {#if isPersonalBest}
      <div class="badge">⭐ Novo recorde pessoal!</div>
      <p class="best-hint">Salvo no navegador.</p>
    {/if}

    <hr />

    <Button size="xl" onclick={onrestart}>Jogar de novo</Button>
  </div>
</div>

<style>
  .overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: clamp(20px, 4vh, 40px) clamp(14px, 3vw, 24px);
    background: rgba(4, 10, 20, 0.58);
    backdrop-filter: blur(3px);
    z-index: 15;
  }

  .card {
    width: min(100%, 400px);
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 28px 24px;
    border-radius: 24px;
    border: 1px solid var(--color-border);
    background: linear-gradient(180deg, rgba(8, 15, 26, 0.98), rgba(6, 12, 22, 0.98));
    box-shadow:
      0 24px 48px rgba(0, 0, 0, 0.45),
      inset 0 1px 0 rgba(255, 255, 255, 0.04);
  }

  .eyebrow {
    margin: 0;
    font-size: 0.75rem;
    font-weight: 800;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: var(--color-brand);
  }

  .score {
    font-size: clamp(2.75rem, 7vw, 4rem);
    line-height: 0.95;
    font-weight: 900;
    color: #b8de6b;
  }

  .meta {
    margin: 0;
    margin-top: -4px;
    font-size: 0.95rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-on-dark-muted);
  }

  .badge {
    align-self: flex-start;
    padding: 7px 14px;
    border-radius: 999px;
    border: 1px solid var(--color-brand-alpha-30);
    background: var(--color-brand-alpha-12);
    color: #b8de6b;
    font-size: 0.85rem;
    font-weight: 700;
  }

  .best-hint {
    margin: -4px 0 0;
    font-size: 0.78rem;
    color: var(--color-on-dark-muted);
  }

  hr {
    width: 100%;
    margin: 2px 0;
    border: none;
    border-top: 1px solid var(--color-border);
  }
</style>
