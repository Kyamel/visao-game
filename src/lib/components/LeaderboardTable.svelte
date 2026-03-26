<script lang="ts">
  import { resolve } from '$app/paths';
  import Panel from './Panel.svelte';
  import Pagination from './Pagination.svelte';
  import StatusChip from './StatusChip.svelte';
  import type { TableRow } from '$lib/types';

  let {
    rows = [],
    title = 'Top jogadores',
    total = 0,
    page = 1,
    perPage = 50,
    onPageChange = undefined
  } = $props<{
    rows?: TableRow[];
    title?: string;
    total?: number;
    page?: number;
    perPage?: number;
    onPageChange?: (p: number) => void;
  }>();

  const totalPages = $derived(perPage > 0 ? Math.ceil(total / perPage) : 1);
</script>

<Panel>
  <section class="leaderboard-table">
    <div class="heading">
      <div>
        <p class="eyebrow">Leaderboard</p>
        <h2>{title}</h2>
      </div>
      {#if total > 0}
        <p class="total">{total.toLocaleString('pt-BR')} jogadores</p>
      {/if}
    </div>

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
              <th></th>
            </tr>
          </thead>
          <tbody>
            {#each rows as row (row.rank)}
              <tr>
                <td><span class="rank-badge">{row.rank}</span></td>
                <td>
                  <div class="player-cell">
                    {#if row.publicIdentity?.avatarUrl}
                      <img class="avatar"
                           src={row.publicIdentity.avatarUrl}
                           alt={row.publicIdentity.name ?? row.playerName} />
                    {/if}
                    <div>
                      {#if row.playerId}
                        <a href={resolve(`/player/${row.playerId}`)} class="player-link">
                          <strong>{row.publicIdentity?.name ?? row.playerName}</strong>
                        </a>
                      {:else}
                        <strong>{row.publicIdentity?.name ?? row.playerName}</strong>
                      {/if}
                      {#if row.publicIdentity?.email}
                        <small class="email">{row.publicIdentity.email}</small>
                      {/if}
                    </div>
                  </div>
                </td>
                <td class="muted sm">{row.course}</td>
                <td>
                  {#if row.verifiedInstitutionalEmail}
                    <StatusChip variant="verified">Institucional</StatusChip>
                  {:else}
                    <StatusChip>Aberto</StatusChip>
                  {/if}
                </td>
                <td><strong>{row.score.toLocaleString('pt-BR')}</strong></td>
                <td>
                  {#if row.runId}
                    <a href={resolve(`/replay/${row.runId}`)} class="replay-link" title="Ver replay">▶</a>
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

  .player-cell { display: flex; align-items: center; gap: var(--space-sm); }

  .avatar {
    width: 42px; height: 42px;
    border-radius: 50%;
    background: var(--color-surface-alt);
    border: 2px solid var(--color-brand-alpha-22);
  }

  .email {
    display: block;
    color: var(--color-muted);
    font-size: var(--text-xs);
  }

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
