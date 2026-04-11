<script lang="ts">
  import type { Snippet } from 'svelte';

  let { variant = 'default', children }: {
    variant?: 'default' | 'verified' | 'pending';
    children: Snippet;
  } = $props();
</script>

<span class="chip" class:chip--verified={variant === 'verified'} class:chip--pending={variant === 'pending'}>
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

  .chip--pending {
    background: color-mix(in srgb, var(--color-warning, #f59e0b) 16%, white);
    color: #8a5a00;
  }
</style>
