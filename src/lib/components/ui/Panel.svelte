<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children, variant = 'default' }: {
    children: Snippet;
    variant?: 'default' | 'error';
  } = $props();
</script>

<div class="panel" class:panel--error={variant === 'error'}>
  {@render children()}
</div>

<style>
  .panel {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow);
    padding: var(--space-panel);
  }
  .panel--error {
    border-color: var(--color-danger-bg-panel);
  }
</style>
