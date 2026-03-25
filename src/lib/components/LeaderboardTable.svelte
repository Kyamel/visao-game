<script lang="ts">
  import { resolve } from '$app/paths';
  import type { TableRow } from '$lib/types';

  let { rows = [], title = 'Top jogadores' } = $props<{
    rows?: TableRow[];
    title?: string;
  }>();
</script>

<section class="panel">
  <div class="section-heading">
    <div>
      <p class="eyebrow">Leaderboard</p>
      <h2>{title}</h2>
    </div>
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
                    <strong>{row.publicIdentity?.name ?? row.playerName}</strong>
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
  {/if}
</section>
