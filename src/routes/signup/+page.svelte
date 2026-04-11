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
  import { COURSE_LABELS, COURSES } from '$lib/constants';
  import type { AuthPlayer, AuthSessionResponse } from '$lib/types';

  let authPlayer = $state<AuthPlayer | null>(null);
  let loading = $state(true);
  let message = $state('');
  let errorMsg = $state('');
  let registerUsername = $state('');
  let registerCourse = $state('nenhum');
  let registerEmail = $state('');
  let registerPassword = $state('');
  let pendingRunNotice = $derived(readPendingAuthRun() !== null);

  async function finalizePendingRun() {
    if (!readPendingAuthRun()) return;

    try {
      const result = await submitPendingAuthRun();
      if (result) {
        message = 'Conta criada e sua última run foi vinculada à conta com sucesso.';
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

  async function submitRegister() {
    errorMsg = '';
    message = '';

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          username: registerUsername,
          course: registerCourse,
          email: registerEmail,
          password: registerPassword
        })
      });

      if (!response.ok) {
        throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
      }

      const session = (await response.json()) as AuthSessionResponse;
      authPlayer = session.player;
      persistPlayer(session.player);
      message = session.verificationEmailSent === false
        ? 'Conta criada, mas não foi possível enviar o email de verificação agora. Você pode pedir um novo link na página de verificação.'
        : 'Conta criada. Verifique seu email para ativá-la por completo.';
      await finalizePendingRun();
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao criar conta.';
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
  <title>Criar conta — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Criar conta"
    title="Entre nos placares autenticados"
    description="Crie sua conta com nome único e verifique seu email."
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
              Ao criar a conta, sua última run pendente será vinculada automaticamente.
            </p>
          {/if}

          <label>
            <span>Nome único</span>
            <input bind:value={registerUsername} type="text" placeholder="seu_nome" />
          </label>

          <label>
            <span>Curso (opcional)</span>
            <select bind:value={registerCourse}>
              {#each COURSES as course (course)}
                <option value={course}>{COURSE_LABELS[course]}</option>
              {/each}
            </select>
          </label>

          <label>
            <span>Email</span>
            <input bind:value={registerEmail} type="email" placeholder="voce@exemplo.com" />
          </label>

          <label>
            <span>Senha</span>
            <input bind:value={registerPassword} type="password" placeholder="Mínimo de 8 caracteres" />
          </label>

          <Button onclick={submitRegister}>Criar conta</Button>
          <div class="inline-links">
            <a href={resolve('/login')}>Já tenho conta</a>
            <a href={resolve('/recover')}>Esqueci minha senha</a>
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

  label {
    display: grid;
    gap: var(--space-xs);
  }

  input,
  select {
    width: 100%;
    min-height: 48px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    padding: 0 14px;
    background: var(--color-input-bg);
    color: var(--color-text);
  }
</style>
