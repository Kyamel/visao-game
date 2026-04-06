<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import PageSection from '$lib/components/layout/PageSection.svelte';
  import Panel from '$lib/components/ui/Panel.svelte';
  import SectionHeading from '$lib/components/layout/SectionHeading.svelte';
  import { fetchAuthSession } from '$lib/client/auth';

  type Session = {
    id: string;
    user_agent: string | null;
    created_at: string;
    last_seen_at: string;
    expires_at: string;
    isCurrent: boolean;
  };

  type Device = {
    id: string;
    device_label: string;
    user_agent: string | null;
    first_seen_at: string;
    last_seen_at: string;
  };

  let authenticated = $state(false);
  let loading = $state(true);
  let sessions = $state<Session[]>([]);
  let devices = $state<Device[]>([]);
  let errorMsg = $state('');
  let deletingSession = $state<string | null>(null);
  let deletingDevice = $state<string | null>(null);

  function formatDatetime(iso: string) {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async function load() {
    loading = true;
    errorMsg = '';
    try {
      const session = await fetchAuthSession();
      if (!session.player) {
        authenticated = false;
        return;
      }
      authenticated = true;

      const [sessionsRes, devicesRes] = await Promise.all([
        fetch('/api/auth/sessions'),
        fetch('/api/auth/devices')
      ]);

      if (!sessionsRes.ok || !devicesRes.ok) throw new Error('Falha ao carregar dados.');

      sessions = await sessionsRes.json();
      devices = await devicesRes.json();
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha inesperada.';
    } finally {
      loading = false;
    }
  }

  async function terminateSession(id: string) {
    deletingSession = id;
    try {
      const res = await fetch(`/api/auth/sessions/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      sessions = sessions.filter((s) => s.id !== id);
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao encerrar sessão.';
    } finally {
      deletingSession = null;
    }
  }

  async function deleteDevice(id: string) {
    deletingDevice = id;
    try {
      const res = await fetch(`/api/auth/devices/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      devices = devices.filter((d) => d.id !== id);
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao remover dispositivo.';
    } finally {
      deletingDevice = null;
    }
  }

  onMount(() => {
    void load();
  });
</script>

<svelte:head>
  <title>Sessões e dispositivos — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Segurança"
    title="Sessões e dispositivos"
    description="Gerencie onde sua conta está conectada e quais dispositivos são reconhecidos."
  />

  {#if loading}
    <Panel><p class="muted">Carregando…</p></Panel>
  {:else if !authenticated}
    <Panel>
      <p>Você precisa estar autenticado para ver esta página.</p>
      <Button href="/login">Entrar</Button>
    </Panel>
  {:else}
    {#if errorMsg}
      <p class="danger">{errorMsg}</p>
    {/if}

    <Panel>
      <h3 class="section-title">Sessões ativas</h3>
      {#if sessions.length === 0}
        <p class="muted">Nenhuma sessão ativa.</p>
      {:else}
        <ul class="item-list">
          {#each sessions as s (s.id)}
            <li class="item">
              <div class="item-info">
                <span class="item-label">
                  {s.user_agent ?? 'Dispositivo desconhecido'}
                  {#if s.isCurrent}
                    <span class="badge">Esta sessão</span>
                  {/if}
                </span>
                <span class="item-meta">
                  Iniciada em {formatDatetime(s.created_at)} · Última atividade {formatDatetime(s.last_seen_at)}
                </span>
              </div>
              <Button
                variant="danger"
                disabled={s.isCurrent || deletingSession === s.id}
                onclick={() => void terminateSession(s.id)}
              >
                {deletingSession === s.id ? 'Encerrando…' : 'Encerrar'}
              </Button>
            </li>
          {/each}
        </ul>
      {/if}
    </Panel>

    <Panel>
      <h3 class="section-title">Dispositivos conhecidos</h3>
      <p class="muted hint">
        Dispositivos reconhecidos não geram alerta de novo login. Remova os que não reconhecer.
      </p>
      {#if devices.length === 0}
        <p class="muted">Nenhum dispositivo registrado.</p>
      {:else}
        <ul class="item-list">
          {#each devices as d (d.id)}
            <li class="item">
              <div class="item-info">
                <span class="item-label">{d.device_label}</span>
                <span class="item-meta">
                  Primeira vez em {formatDatetime(d.first_seen_at)} · Visto por último em {formatDatetime(d.last_seen_at)}
                </span>
              </div>
              <Button
                variant="danger"
                disabled={deletingDevice === d.id}
                onclick={() => void deleteDevice(d.id)}
              >
                {deletingDevice === d.id ? 'Removendo…' : 'Remover'}
              </Button>
            </li>
          {/each}
        </ul>
      {/if}
    </Panel>
  {/if}
</PageSection>

<style>
  .muted {
    color: var(--color-muted);
    margin: 0;
  }

  .danger {
    color: var(--color-danger);
  }

  .section-title {
    margin: 0 0 var(--space-md);
  }

  .hint {
    margin-bottom: var(--space-md);
  }

  .item-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: var(--space-sm);
  }

  .item {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: var(--space-md);
    padding: var(--space-sm) 0;
    border-bottom: 1px solid var(--color-border);
  }

  .item:last-child {
    border-bottom: none;
  }

  .item-info {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .item-label {
    font-weight: var(--fw-black);
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    flex-wrap: wrap;
    word-break: break-all;
  }

  .item-meta {
    color: var(--color-muted);
    font-size: var(--text-sm);
  }

  .badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: var(--radius-full);
    background: var(--color-brand);
    color: var(--color-on-brand);
    font-size: var(--text-xs, 0.7rem);
    font-weight: var(--fw-black);
    white-space: nowrap;
  }
</style>
