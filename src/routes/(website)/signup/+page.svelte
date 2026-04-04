<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import AuthHowItWorksPanel from '$lib/components/auth/AuthHowItWorksPanel.svelte';
  import { logout } from '$lib/client/auth';
  import { loadAuthPlayer, persistPlayer, readErrorMessage } from '$lib/client/auth-page';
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
      message = 'Conta criada. Verifique seu email para ativá-la por completo.';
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
    description="Crie sua conta com nome único, verificação por email e recuperação de senha."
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
            <a href="/login">Já tenho conta</a>
            <a href="/recover">Esqueci minha senha</a>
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
