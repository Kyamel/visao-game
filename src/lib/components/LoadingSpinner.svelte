<script lang="ts">
  let { label = 'Carregando...', size = 'md' }: {
    label?: string;
    size?: 'sm' | 'md' | 'lg';
  } = $props();
</script>

<div class="loading-spinner">
  <div
    class="loading-spinner__ring"
    class:loading-spinner__ring--sm={size === 'sm'}
    class:loading-spinner__ring--lg={size === 'lg'}
    aria-hidden="true"
  ></div>
  <p>{label}</p>
</div>

<style>
  .loading-spinner {
    display: grid;
    justify-items: center;
    gap: var(--space-md);
    color: var(--color-muted);
    text-align: center;
  }

  .loading-spinner p {
    margin: 0;
  }

  .loading-spinner__ring {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    border: 4px solid var(--color-brand-alpha-18);
    border-top-color: var(--color-brand);
    animation: spin 0.85s linear infinite;
    box-shadow: 0 0 0 1px var(--color-white-alpha-8);
  }

  .loading-spinner__ring--sm {
    width: 36px;
    height: 36px;
    border-width: 3px;
  }

  .loading-spinner__ring--lg {
    width: 72px;
    height: 72px;
    border-width: 5px;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
