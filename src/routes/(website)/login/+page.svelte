<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import AuthHowItWorksPanel from '$lib/components/auth/AuthHowItWorksPanel.svelte';
  import { logout } from '$lib/client/auth';
  import { loadAuthPlayer, persistPlayer, readErrorMessage } from '$lib/client/auth-page';
  import { COURSE_LABELS } from '$lib/constants';
  import type { AuthPlayer, AuthSessionResponse } from '$lib/types';

  let authPlayer = $state<AuthPlayer | null>(null);
  let loading = $state(true);
  let message = $state('');
  let errorMsg = $state('');
  let loginValue = $state('');
  let loginPassword = $state('');

  async function loadSession() {
    loading = true;
    try {
      authPlayer = await loadAuthPlayer();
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

      if (!response.ok) {
        throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
      }

      const session = (await response.json()) as AuthSessionResponse;
      authPlayer = session.player;
      persistPlayer(session.player);
      message = 'Sessão iniciada com sucesso.';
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
      <div class="account-grid">
        <div>
          <p class="eyebrow">Conta atual</p>
          <h2>{authPlayer.username}</h2>
          <p class="muted">{COURSE_LABELS[authPlayer.course] ?? authPlayer.course}</p>
          <p class="muted">{authPlayer.email ?? 'Sem email cadastrado'}</p>
        </div>
        <div class="account-actions">
          <Button href="/me">Minha conta</Button>
          <Button href="/verify" variant="secondary">Verificar email</Button>
          <Button href="/recover" variant="secondary">Redefinir senha</Button>
          <Button variant="secondary" onclick={handleLogout}>Sair</Button>
        </div>
      </div>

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
            <a href="/recover">Esqueci minha senha</a>
            <a href="/signup">Criar conta</a>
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

  .auth-grid,
  .account-grid,
  .form {
    display: grid;
    gap: var(--space-md);
  }

  .account-actions {
    display: flex;
    gap: var(--space-sm);
    flex-wrap: wrap;
    align-items: start;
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
