<script lang="ts">
  let {
    eyebrow = '',
    title,
    description = '',
    level = 1,
    align = 'start'
  }: {
    eyebrow?: string;
    title: string;
    description?: string;
    level?: 1 | 2 | 3;
    align?: 'start' | 'center';
  } = $props();
</script>

<div class="section-heading" class:section-heading--center={align === 'center'}>
  {#if eyebrow}
    <p class="eyebrow">{eyebrow}</p>
  {/if}

  {#if level === 1}
    <h1>{title}</h1>
  {:else if level === 2}
    <h2>{title}</h2>
  {:else}
    <h3>{title}</h3>
  {/if}

  {#if description}
    <p class="description">{description}</p>
  {/if}
</div>

<style>
  .section-heading {
    display: grid;
    gap: 10px;
    margin-bottom: var(--space-section-heading);
  }

  .section-heading--center {
    justify-items: center;
    text-align: center;
  }

  .eyebrow {
    margin: 0;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    font-size: var(--text-sm);
    font-weight: var(--fw-black);
    color: var(--color-brand);
  }

  h1,
  h2,
  h3 {
    margin: 0;
  }

  h1 {
    font-size: clamp(2rem, 5vw, 3.4rem);
  }

  h2 {
    font-size: clamp(1.8rem, 4vw, 2.6rem);
  }

  h3 {
    font-size: clamp(1.4rem, 3vw, 1.8rem);
  }

  .description {
    margin: 0;
    max-width: 62ch;
    color: var(--color-muted);
  }
</style>
