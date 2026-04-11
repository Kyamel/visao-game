<script lang="ts">
  import { resolve } from '$app/paths';
  import Panel from '../ui/Panel.svelte';
  import Pagination from '../ui/Pagination.svelte';
  import StatusChip from '../ui/StatusChip.svelte';
  import ShareButton from '../ui/ShareButton.svelte';
  import type { TableRow } from '$lib/types';
import { formatScore, formatDate } from '$lib/client/format';

  let {
    rows = [],
    pendingRows = [],
    title = 'Top jogadores',
    total = 0,
    page = 1,
    perPage = 50,
    onPageChange = undefined
  } = $props<{
    rows?: TableRow[];
    pendingRows?: TableRow[];
    title?: string;
    total?: number;
    page?: number;
    perPage?: number;
    onPageChange?: (p: number) => void;
  }>();

  const totalPages = $derived(perPage > 0 ? Math.ceil(total / perPage) : 1);

  function statusLabel(row: TableRow) {
    if (row.validationStatus !== 'validated') return 'Validacao pendente';
    if (row.leaderboardKind === 'anonymous') return 'Run anonima';
    if (row.institutional) return 'Conta UFOP';
    return 'Conta';
  }

  function statusVariant(row: TableRow) {
    if (row.validationStatus !== 'validated') return 'pending';
    return row.institutional ? 'verified' : 'default';
  }
</script>

<Panel>
  <section class="leaderboard-table">
    <div class="heading">
      <div>
        <p class="eyebrow">Leaderboard</p>
        <h2>{title}</h2>
      </div>
      {#if total > 0}
        <p class="total">{formatScore(total)} resultados</p>
      {/if}
    </div>

    {#if pendingRows.length > 0}
      <div class="pending-list">
        <p class="pending-title">Em validação</p>
        <div class="table-shell">
          <table>
            <tbody>
              {#each pendingRows as row (row.runId)}
                <tr>
                  <td><span class="rank-badge rank-badge--pending">…</span></td>
                  <td>
                    {#if row.playerId}
                      <a href={resolve(`/player/${row.playerId}`)} class="player-link">
                        <strong>{row.playerName}</strong>
                      </a>
                    {:else}
                      <strong>{row.playerName}</strong>
                    {/if}
                  </td>
                  <td class="muted sm">{row.course}</td>
                  <td>
                    <StatusChip variant={statusVariant(row)}>
                      {statusLabel(row)}
                    </StatusChip>
                  </td>
                  <td><strong>{formatScore(row.score)}</strong></td>
                  <td class="muted sm">{row.leaderboardVersion}</td>
                  <td class="muted sm">—</td>
                  <td class="muted sm">—</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    {/if}

    {#if rows.length === 0}
      <p class="empty">Nenhum resultado encontrado.</p>
    {:else}
      <div class="table-shell">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Jogador</th>
              <th>Curso</th>
              <th>Status</th>
              <th>Pontuação</th>
              <th>Versão</th>
              <th></th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {#each rows as row (row.runId)}
              <tr>
                <td><span class="rank-badge">{row.rank ?? '—'}</span></td>
                <td>
                  {#if row.playerId}
                    <a href={resolve(`/player/${row.playerId}`)} class="player-link">
                      <strong>{row.playerName}</strong>
                    </a>
                  {:else}
                    <strong>{row.playerName}</strong>
                  {/if}
                </td>
                <td class="muted sm">{row.course}</td>
                <td>
                  <StatusChip variant={statusVariant(row)}>
                    {statusLabel(row)}
                  </StatusChip>
                </td>
                <td><strong>{formatScore(row.score)}</strong></td>
                <td class="muted sm">{row.leaderboardVersion}</td>
                <td>
                  {#if row.validationStatus === 'validated'}
                    <a href={resolve(`/replay/${row.runId}`)} class="replay-link" title="Ver replay">▶</a>
                  {:else}
                    <span class="muted sm">—</span>
                  {/if}
                </td>
                <td>
                  {#if row.validationStatus === 'validated'}
                    <ShareButton
                      runId={row.runId}
                      score={row.score}
                      iconOnly
                      shareText={`${row.playerName} fez ${formatScore(row.score)} pts no Visão Game Challenge!`}
                    />
                  {:else}
                    <span class="muted sm">—</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      {#if onPageChange}
        <Pagination {page} {totalPages} onPageChange={onPageChange} />
      {/if}
    {/if}
  </section>
</Panel>

<style>
  .leaderboard-table {
    display: grid;
    gap: var(--space-md);
  }

  .heading {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-md);
  }

  .eyebrow {
    margin: 0 0 10px;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    font-size: var(--text-sm);
    font-weight: var(--fw-black);
    color: var(--color-brand);
  }

  .heading h2 { font-size: clamp(1.8rem, 4vw, 2.6rem); margin: 0; }
  .total { color: var(--color-muted); font-size: var(--text-sm); }
  .empty { margin: 0; color: var(--color-muted); padding: var(--space-md) 0; }
  .pending-list { display: grid; gap: var(--space-sm); }
  .pending-title { margin: 0; color: var(--color-muted); font-size: var(--text-sm); }

  .table-shell { overflow-x: auto; }

  table { width: 100%; border-collapse: collapse; }
  th, td {
    padding: var(--space-md) var(--space-sm);
    border-bottom: 1px solid var(--color-border);
    text-align: left;
  }
  th { color: var(--color-muted); font-size: var(--text-sm); }
  td.muted { color: var(--color-muted); }
  td.sm { font-size: var(--text-sm); }

  .player-link { color: inherit; text-decoration: none; }
  .player-link:hover strong {
    color: var(--color-brand);
    text-decoration: underline;
  }

  .rank-badge {
    min-width: 34px; height: 34px;
    border-radius: var(--radius-full);
    background: var(--color-brand-light);
    color: var(--color-brand-dark);
    display: inline-grid;
    place-items: center;
    font-weight: var(--fw-900);
  }

  .rank-badge--pending {
    background: color-mix(in srgb, var(--color-warning, #f59e0b) 16%, white);
    color: #8a5a00;
  }

  .replay-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px; height: 30px;
    border-radius: var(--radius-sm);
    background: var(--color-brand-light);
    color: var(--color-brand-dark);
    font-size: var(--text-sm);
    transition: background var(--transition-fast);
  }
  .replay-link:hover { background: var(--color-brand-alpha-30); }
</style>
