<script lang="ts">
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import Button from '$lib/components/ui/Button.svelte';
  import PageSection from '$lib/components/layout/PageSection.svelte';
  import Panel from '$lib/components/ui/Panel.svelte';
  import SectionHeading from '$lib/components/layout/SectionHeading.svelte';
  import AuthAccountPanel from '$lib/components/auth/AuthAccountPanel.svelte';
  import AuthHowItWorksPanel from '$lib/components/auth/AuthHowItWorksPanel.svelte';
  import { logout } from '$lib/client/auth';
  import { loadAuthPlayer, persistPlayer, readErrorMessage } from '$lib/client/auth-page';
  import { readPendingAuthRun, submitPendingAuthRun } from '$lib/client/pending-auth-run';
  import type { AuthPlayer, AuthSessionResponse } from '$lib/types';

  let authPlayer = $state<AuthPlayer | null>(null);
  let loading = $state(true);
  let message = $state('');
  let errorMsg = $state('');
  let rateLimited = $state(false);
  let loginValue = $state('');
  let loginPassword = $state('');
  let pendingRunNotice = $derived(readPendingAuthRun() !== null);

  async function finalizePendingRun() {
    if (!readPendingAuthRun()) return;

    try {
      const result = await submitPendingAuthRun();
      if (result) {
        message = 'Sessão iniciada e sua última run foi vinculada à conta com sucesso.';
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao salvar a run pendente.';
    }
  }

  async function loadSession() {
    loading = true;
    try {
      authPlayer = await loadAuthPlayer();
      if (authPlayer) {
        await finalizePendingRun();
      }
    } catch (err) {
      console.warn('Falha ao carregar a sessão.', err);
    } finally {
      loading = false;
    }
  }

  async function submitLogin() {
    errorMsg = '';
    message = '';

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          login: loginValue,
          password: loginPassword
        })
      });

      if (response.status === 429) {
        rateLimited = true;
        errorMsg = await readErrorMessage(response, 'Muitas tentativas. Tente novamente em 1 minuto.');
        return;
      }
      rateLimited = false;

      if (!response.ok) {
        throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
      }

      const session = (await response.json()) as AuthSessionResponse;
      authPlayer = session.player;
      persistPlayer(session.player);
      message = 'Sessão iniciada com sucesso.';
      await finalizePendingRun();
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao entrar.';
    }
  }

  async function handleLogout() {
    errorMsg = '';
    message = '';

    try {
      await logout();
      persistPlayer(null);
      authPlayer = null;
      message = 'Sessão encerrada.';
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao sair.';
    }
  }

  onMount(() => {
    void loadSession();
  });
</script>

<svelte:head>
  <title>Entrar — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Entrar"
    title="Acesse sua conta"
    description="Entre com seu nome único ou email para salvar runs rankeadas e gerenciar seu perfil."
  />

  {#if loading}
    <Panel><p class="muted">Carregando conta…</p></Panel>
  {:else if authPlayer}
    <Panel>
      <AuthAccountPanel {authPlayer} onLogout={handleLogout} />

      {#if message}
        <p class="success">{message}</p>
      {/if}
      {#if errorMsg}
        <p class="danger">{errorMsg}</p>
      {/if}
    </Panel>
  {:else}
    <div class="auth-grid">
      <Panel>
        <div class="form">
          {#if pendingRunNotice}
            <p class="pending-note">
              Ao entrar, sua última run pendente será vinculada automaticamente à conta.
            </p>
          {/if}

          <label>
            <span>Email ou nome de jogador</span>
            <input bind:value={loginValue} type="text" placeholder="voce@exemplo.com ou seu_nome" />
          </label>

          <label>
            <span>Senha</span>
            <input bind:value={loginPassword} type="password" placeholder="Sua senha" />
          </label>

          <Button onclick={submitLogin}>Entrar</Button>
          <div class="inline-links">
            <a href={resolve('/recover')} class:highlight={rateLimited}>Esqueci minha senha</a>
            <a href={resolve('/signup')}>Criar conta</a>
          </div>
        </div>

        {#if message}
          <p class="success">{message}</p>
        {/if}
        {#if errorMsg}
          <p class="danger">{errorMsg}</p>
        {/if}
      </Panel>

      <AuthHowItWorksPanel />
    </div>
  {/if}
</PageSection>

<style>
  .muted {
    color: var(--color-muted);
  }

  .danger {
    color: var(--color-danger);
  }

  .success {
    color: var(--color-brand);
  }

  .pending-note {
    margin: 0;
    color: var(--color-text);
    background: var(--color-brand-light);
    border: 1px solid var(--color-brand-alpha-35);
    border-radius: var(--radius);
    padding: 12px 14px;
  }

  .auth-grid,
  .form {
    display: grid;
    gap: var(--space-md);
  }

  .inline-links {
    display: flex;
    gap: var(--space-md);
    flex-wrap: wrap;
    font-size: var(--text-sm);
  }

  .inline-links a {
    color: var(--color-brand);
    text-decoration: none;
  }

  .inline-links a:hover {
    text-decoration: underline;
  }

  .inline-links a.highlight {
    font-weight: var(--fw-black);
    text-decoration: underline;
  }

  label {
    display: grid;
    gap: var(--space-xs);
  }

  input {
    width: 100%;
    min-height: 48px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    padding: 0 14px;
    background: var(--color-input-bg);
    color: var(--color-text);
  }
</style>
