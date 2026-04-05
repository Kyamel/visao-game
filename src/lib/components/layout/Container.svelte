<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children, width = 'default' }: {
    children: Snippet;
    width?: 'default' | 'wide';
  } = $props();
</script>

<div class="container" class:container--wide={width === 'wide'}>
  {@render children()}
</div>

<style>
  .container {
    width: min(var(--bp-xl), calc(100% - 32px));
    margin: 0 auto;
  }

  .container--wide {
    width: min(1240px, calc(100% - 32px));
  }
</style>
