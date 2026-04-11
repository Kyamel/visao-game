<script lang="ts">
  import { resolve } from '$app/paths';
  import Pagination from '../ui/Pagination.svelte';
  import StatusChip from '../ui/StatusChip.svelte';
  import ShareButton from '../ui/ShareButton.svelte';
  import type { PaginatedRuns } from '$lib/types';
import { formatScore } from '$lib/client/format';

  let { runs, page, perPage = 50, loading, error, onPageChange }: {
    runs: PaginatedRuns | null;
    page: number;
    perPage?: number;
    loading: boolean;
    error: string;
    onPageChange: (p: number) => void;
  } = $props();

  function fmtDuration(secs: number) {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }

  function fmtDate(iso: string) {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit'
    });
  }

  const effectivePerPage = $derived(runs?.perPage ?? perPage);
  const totalPages = $derived(runs ? Math.ceil(runs.total / effectivePerPage) : 1);

  function statusVariant(run: PaginatedRuns['runs'][number]) {
    if (run.validationStatus !== 'validated') return 'pending';
    return run.leaderboardKind === 'authenticated' ? 'verified' : 'default';
  }

  function statusLabel(run: PaginatedRuns['runs'][number]) {
    if (run.validationStatus === 'processing') return 'Validando';
    if (run.validationStatus === 'queued') return 'Na fila';
    return run.leaderboardKind === 'authenticated' ? 'Conta' : 'Anonima';
  }
</script>

{#if loading}
  <p class="muted">Carregando partidas…</p>
{:else if error}
  <p class="danger">{error}</p>
{:else if !runs || runs.runs.length === 0}
  <p class="muted">Nenhuma partida encontrada.</p>
{:else}
  <div class="table-shell">
    <table class="runs-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Score</th>
          <th>Duração</th>
          <th>Tipo</th>
          <th>Fim</th>
          <th>Versão</th>
          <th>Data</th>
          <th></th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {#each runs.runs as run, i (run.id)}
          <tr>
            <td class="muted">{(page - 1) * effectivePerPage + i + 1}</td>
            <td><strong>{formatScore(run.score)}</strong></td>
            <td class="muted">{fmtDuration(run.durationSecs)}</td>
            <td>
              <StatusChip variant={statusVariant(run)}>
                {statusLabel(run)}
              </StatusChip>
            </td>
            <td class="muted sm">{run.endReason}</td>
            <td class="muted sm">{run.leaderboardVersion}</td>
            <td class="muted sm">{fmtDate(run.finishedAt)}</td>
            <td>
              {#if run.validationStatus === 'validated'}
                <a href={resolve(`/replay/${run.id}`)} class="replay-link" title="Ver replay">▶</a>
              {:else}
                <span class="muted sm">—</span>
              {/if}
            </td>
            <td>
              {#if run.validationStatus === 'validated'}
                <ShareButton runId={run.id} score={run.score} iconOnly />
              {:else}
                <span class="muted sm">—</span>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <Pagination {page} {totalPages} {onPageChange} />
{/if}

<style>
  .muted { color: var(--color-muted); }
  .danger { color: var(--color-danger); }

  .table-shell { overflow-x: auto; }

  .runs-table {
    width: 100%;
    border-collapse: collapse;
  }
  .runs-table th,
  .runs-table td {
    padding: var(--space-md) var(--space-sm);
    border-bottom: 1px solid var(--color-border);
    text-align: left;
  }
  .runs-table th { color: var(--color-muted); font-size: var(--text-sm); }
  .runs-table td.sm { font-size: var(--text-sm); }

  .replay-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: var(--radius-sm);
    background: var(--color-brand-light);
    color: var(--color-brand-dark);
    font-size: var(--text-sm);
    transition: background var(--transition-fast);
  }
  .replay-link:hover { background: var(--color-brand-alpha-30); }
</style>
