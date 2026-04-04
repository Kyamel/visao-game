<script lang="ts">
  import type { Snippet } from 'svelte';
  import Container from './Container.svelte';

  let { children, gap = 'md', width = 'default' }: {
    children: Snippet;
    gap?: 'sm' | 'md' | 'lg';
    width?: 'default' | 'wide';
  } = $props();
</script>

<section class="page-section">
  <Container {width}>
    <div class="page-section__inner" class:page-section__inner--sm={gap === 'sm'} class:page-section__inner--lg={gap === 'lg'}>
      {@render children()}
    </div>
  </Container>
</section>

<style>
  .page-section {
    padding: var(--space-section) 0;
  }

  .page-section__inner {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
  }

  .page-section__inner--sm {
    gap: var(--space-sm);
  }

  .page-section__inner--lg {
    gap: var(--space-lg);
  }
</style>
