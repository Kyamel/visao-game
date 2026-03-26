<script lang="ts">
  import { resolve } from '$app/paths';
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

<section class="panel">
  <div class="section-heading">
    <div>
      <p class="eyebrow">Leaderboard</p>
      <h2>{title}</h2>
    </div>
    {#if total > 0}
      <p style="color:var(--color-muted); font-size:.9rem; align-self:flex-end">
        {total.toLocaleString('pt-BR')} jogadores
      </p>
    {/if}
  </div>

  {#if rows.length === 0}
    <p style="color:var(--color-muted); padding: 16px 0">Nenhum resultado encontrado.</p>
  {:else}
    <div class="table-shell">
      <table class="leaderboard-table">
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
                      <small style="display:block; color:var(--color-muted); font-size:.8rem">
                        {row.publicIdentity.email}
                      </small>
                    {/if}
                  </div>
                </div>
              </td>
              <td style="color:var(--color-muted); font-size:.9rem">{row.course}</td>
              <td>
                {#if row.verifiedInstitutionalEmail}
                  <span class="chip chip--verified">Institucional</span>
                {:else}
                  <span class="chip">Aberto</span>
                {/if}
              </td>
              <td><strong>{row.score.toLocaleString('pt-BR')}</strong></td>
              <td>
                {#if row.runId}
                  <a href={resolve(`/replay/${row.runId}`)} class="replay-btn" title="Ver replay">▶</a>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    {#if onPageChange && totalPages > 1}
      <div class="pagination">
        <button disabled={page <= 1} onclick={() => onPageChange(page - 1)}>← Anterior</button>
        <span>Página {page} de {totalPages}</span>
        <button disabled={page >= totalPages} onclick={() => onPageChange(page + 1)}>Próxima →</button>
      </div>
    {/if}
  {/if}
</section>

<style>
  .player-link {
    color: inherit;
    text-decoration: none;
  }
  .player-link:hover strong {
    color: var(--color-brand, #8db34b);
    text-decoration: underline;
  }
  .pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding: 16px 0 4px;
    font-size: .9rem;
    color: var(--color-muted);
  }
  .pagination button {
    background: rgba(255,255,255,.06);
    border: 1px solid rgba(255,255,255,.1);
    border-radius: 8px;
    color: var(--color-text, #ddecc8);
    padding: 6px 14px;
    cursor: pointer;
  }
  .pagination button:disabled {
    opacity: .35;
    cursor: default;
  }
</style>
