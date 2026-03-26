<script lang="ts">
  let { page, totalPages, onPageChange }: {
    page: number;
    totalPages: number;
    onPageChange: (p: number) => void;
  } = $props();
</script>

{#if totalPages > 1}
  <div class="pagination">
    <button disabled={page <= 1} onclick={() => onPageChange(page - 1)}>← Anterior</button>
    <span>Página {page} de {totalPages}</span>
    <button disabled={page >= totalPages} onclick={() => onPageChange(page + 1)}>Próxima →</button>
  </div>
{/if}

<style>
  .pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-md);
    padding: var(--space-md) 0 var(--space-xs);
    font-size: var(--text-sm);
    color: var(--color-muted);
  }
  button {
    background: var(--color-white-alpha-6);
    border: 1px solid var(--color-white-alpha-10);
    border-radius: var(--radius-sm);
    color: var(--color-text);
    padding: 6px 14px;
    cursor: pointer;
    transition: background var(--transition-fast);
  }
  button:disabled { opacity: 0.35; cursor: default; }
</style>
