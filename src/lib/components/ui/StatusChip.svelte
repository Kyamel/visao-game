<script lang="ts">
  import type { Snippet } from 'svelte';

  let { variant = 'default', children }: {
    variant?: 'default' | 'verified';
    children: Snippet;
  } = $props();
</script>

<span class="chip" class:chip--verified={variant === 'verified'}>
  {@render children()}
</span>

<style>
  .chip {
    display: inline-flex;
    min-height: 32px;
    align-items: center;
    border-radius: var(--radius-full);
    padding: 0 12px;
    background: var(--color-surface-alt);
    color: var(--color-muted);
    font-size: var(--text-sm);
  }

  .chip--verified {
    background: var(--color-brand-light);
    color: var(--color-brand-dark);
  }
</style>
