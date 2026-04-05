<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import type { ReplayHandle } from '../../../game/runtime/types';

  let { handle }: { handle: ReplayHandle } = $props();

  const finalTick = $derived(handle.getFinalTick());
  const tickRate = $derived(handle.getTickRate());

  let currentTick = $state(0);
  let isDragging = $state(false);
  let wasPausedBeforeDrag = false;

  let unsubscribe: (() => void) | null = null;

  let isMobile = $state(false);

  let hoverTick = $state(0);
  let showTooltip = $state(false);
  let hoverPercent = $state(0);

  onMount(() => {
    isMobile = 'ontouchstart' in window;
  });

  function handleKey(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); handle.skipSeconds(-10); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); handle.skipSeconds(10); }
  }

  onMount(() => {
    unsubscribe = handle.onTickUpdate((tick) => {
      if (!isDragging) currentTick = tick;
    });
    window.addEventListener('keydown', handleKey);
  });

  onDestroy(() => {
    unsubscribe?.();
    window.removeEventListener('keydown', handleKey);
  });

  function formatTime(ticks: number): string {
    const totalSeconds = Math.floor(ticks / tickRate);
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  function onPointerDown() {
    isDragging = true;
    wasPausedBeforeDrag = handle.getIsPaused();
    handle.pause();
  }

  function onPointerUp(e: PointerEvent) {
    const input = e.currentTarget as HTMLInputElement;
    handle.seekToTick(parseInt(input.value));
    isDragging = false;
    if (!wasPausedBeforeDrag) handle.resume();
  }

  function onInput(e: Event) {
    currentTick = parseInt((e.currentTarget as HTMLInputElement).value);
  }

  function skipBack() {
    handle.skipSeconds(-10);
  }

  function skipForward() {
    handle.skipSeconds(10);
  }

  function onMouseMove(e: MouseEvent) {
    const rect = (e.currentTarget as HTMLInputElement).getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;

    hoverPercent = Math.max(0, Math.min(1, percent));
    hoverTick = Math.floor(hoverPercent * finalTick);
  }

  function onTouchMove(e: TouchEvent) {
    const rect = (e.currentTarget as HTMLInputElement).getBoundingClientRect();
    const touch = e.touches[0];
    const percent = (touch.clientX - rect.left) / rect.width;

    hoverPercent = Math.max(0, Math.min(1, percent));
    hoverTick = Math.floor(hoverPercent * finalTick);
  }

  function onTouchStart() {
    showTooltip = true;
  }

  function onTouchEnd() {
    showTooltip = false;
  }
</script>

<div class="timeline">
  <button class="skip-btn" type="button" onclick={skipBack} title="Voltar 10 segundos">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M11.99 5V1l-5 5 5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6h-2c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/>
      <text x="12" y="14.5" text-anchor="middle" font-size="6" font-weight="bold" fill="currentColor" font-family="sans-serif">10</text>
    </svg>
  </button>

  <div class="scrubber">
    <input
      class="slider"
      type="range"
      min="0"
      max={finalTick}
      value={currentTick}
      oninput={onInput}
      onpointerdown={onPointerDown}
      onpointerup={onPointerUp}
      onmousemove={onMouseMove}
      onmouseenter={() => showTooltip = true}
      onmouseleave={() => showTooltip = false}
      ontouchstart={onTouchStart}
      ontouchmove={onTouchMove}
      ontouchend={onTouchEnd}
    />
    <div class="progress-fill" style="width: {finalTick > 0 ? (currentTick / finalTick) * 100 : 0}%"></div>

    {#if showTooltip}
      <div
        class="tooltip"
        style="left: {hoverPercent * 100}%"
      >
        {formatTime(hoverTick)}
      </div>
    {/if}

  </div>

  <button class="skip-btn" type="button" onclick={skipForward} title="Avançar 10 segundos">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.01 5V1l5 5-5 5V7c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6h2c0 4.42-3.58 8-8 8s-8-3.58-8-8 3.58-8 8-8z"/>
      <text x="12" y="14.5" text-anchor="middle" font-size="6" font-weight="bold" fill="currentColor" font-family="sans-serif">10</text>
    </svg>
  </button>
</div>

<style>
  .timeline {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 10px 52px 10px 10px; /* padding-right reserva espaço p/ botão fullscreen */
    /*background: linear-gradient(to top, rgba(4, 10, 20, 0.88) 60%, transparent); */
    z-index: 15;
    pointer-events: none; /* só os filhos capturam eventos */
  }

  .timeline > * {
    pointer-events: auto;
  }

  .skip-btn {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 5px;
    border: none;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.1);
    color: #ddecc8;
    cursor: pointer;
    transition: background 0.15s;
  }

  .skip-btn:hover {
    background: rgba(255, 255, 255, 0.2);
  }

  .skip-btn svg {
    width: 100%;
    height: 100%;
  }

  .scrubber {
    position: relative;
    flex: 1;
    height: 4px;
    display: flex;
    align-items: center;
  }

  .progress-fill {
    position: absolute;
    left: 0;
    top: 0;
    height: 100%;
    background: #8db34b;
    border-radius: 2px;
    pointer-events: none;
  }

  .slider {
    position: relative;
    width: 100%;
    height: 4px;
    -webkit-appearance: none;
    appearance: none;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
    outline: none;
    cursor: pointer;
    z-index: 1;
  }

  .slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #8db34b;
    cursor: pointer;
    box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
    transition: transform 0.1s;
  }

  .slider::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border: none;
    border-radius: 50%;
    background: #8db34b;
    cursor: pointer;
    box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
  }

  .slider:active::-webkit-slider-thumb {
    transform: scale(1.3);
  }

  .tooltip {
    position: absolute;
    bottom: 12px;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.85);
    color: #ddecc8;
    font-size: 11px;
    padding: 2px 6px;
    border-radius: 4px;
    white-space: nowrap;
    pointer-events: none;
  }
  
</style>
