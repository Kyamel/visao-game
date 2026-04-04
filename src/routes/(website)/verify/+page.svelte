<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import InstitutionalRulesPanel from '$lib/components/auth/InstitutionalRulesPanel.svelte';
  import { logout } from '$lib/client/auth';
  import { loadAuthPlayer, persistPlayer, readErrorMessage } from '$lib/client/auth-page';
  import { COURSE_LABELS } from '$lib/constants';
  import type { AuthPlayer } from '$lib/types';

  const verifiedStatus = page.url.searchParams.get('verified');

  let authPlayer = $state<AuthPlayer | null>(null);
  let loading = $state(true);
  let message = $state(
    verifiedStatus === 'true'
      ? 'Email verificado com sucesso.'
      : verifiedStatus === 'false'
        ? 'O link de verificação é inválido ou expirou.'
        : ''
  );
  let errorMsg = $state('');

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

  async function resendVerification() {
    errorMsg = '';
    message = '';

    try {
      const response = await fetch('/api/auth/verify-email', { method: 'POST' });
      if (!response.ok) {
        throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
      }

      message = 'Link de verificação enviado.';
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao reenviar verificação.';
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
  <title>Verificar email — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Verificação de email"
    title="Confirme o status do seu email"
    description="Gerencie seu link de verificação e libere o leaderboard institucional quando aplicável."
  />

  {#if loading}
    <Panel><p class="muted">Carregando conta…</p></Panel>
  {:else}
    <div class="auth-grid">
      <Panel>
        {#if authPlayer}
          <div class="account-grid">
            <div>
              <p class="eyebrow">Conta atual</p>
              <h2>{authPlayer.username}</h2>
              <p class="muted">{COURSE_LABELS[authPlayer.course] ?? authPlayer.course}</p>
              <p class="muted">{authPlayer.email ?? 'Sem email cadastrado'}</p>
            </div>
            <div class="account-actions">
              <Button href="/me">Minha conta</Button>
              {#if !authPlayer.emailVerified}
                <Button variant="secondary" onclick={resendVerification}>Reenviar verificação</Button>
              {/if}
              <Button variant="secondary" onclick={handleLogout}>Sair</Button>
            </div>
          </div>

          {#if authPlayer.emailVerified}
            <p class="notice notice--ok">
              Seu email está verificado. Se ele pertencer à UFOP, o leaderboard institucional já está liberado.
            </p>
          {:else}
            <p class="notice">
              Seu email ainda não foi verificado. Você já pode usar o rankeado, mas o institucional só aparece após a verificação.
            </p>
          {/if}
        {:else if verifiedStatus === 'true'}
          <div class="form">
            <p class="eyebrow">Verificação de email</p>
            <h2>Email verificado</h2>
            <p class="muted">Seu email foi confirmado com sucesso. Agora você já pode entrar.</p>
            <div class="account-actions">
              <Button href="/login">Ir para login</Button>
              <Button href="/signup" variant="secondary">Criar conta</Button>
            </div>
          </div>
        {:else}
          <div class="form">
            <p class="eyebrow">Verificação de email</p>
            <h2>Entre para verificar seu email</h2>
            <p class="muted">
              Faça login para reenviar o link de verificação ou gerenciar sua conta autenticada.
            </p>
            <div class="account-actions">
              <Button href="/login">Ir para login</Button>
              <Button href="/signup" variant="secondary">Criar conta</Button>
            </div>
          </div>
        {/if}

        {#if message}
          <p class="success">{message}</p>
        {/if}
        {#if errorMsg}
          <p class="danger">{errorMsg}</p>
        {/if}
      </Panel>

      <InstitutionalRulesPanel />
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

  .notice {
    margin: var(--space-md) 0 0;
    padding: var(--space-md);
    border-radius: var(--radius);
    background: var(--color-surface-alt);
  }

  .notice--ok {
    color: var(--color-brand);
  }
</style>
