<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import { COURSE_LABELS, COURSES } from '$lib/constants';
  import { fetchAuthSession, logout } from '$lib/client/auth';
  import type { AuthPlayer, AuthSessionResponse } from '$lib/types';

  let mode = $state<'login' | 'register'>('login');
  let authPlayer = $state<AuthPlayer | null>(null);
  let loading = $state(true);
  let message = $state('');
  let errorMsg = $state('');

  let loginValue = $state('');
  let loginPassword = $state('');

  let registerUsername = $state('');
  let registerCourse = $state(COURSES[0]);
  let registerEmail = $state('');
  let registerPassword = $state('');

  async function loadSession() {
    loading = true;
    try {
      const session = await fetchAuthSession();
      authPlayer = session.player;
      if (session.player) {
        localStorage.setItem('vj_player_id', session.player.id);
      }
    } catch (err) {
      console.warn('Falha ao carregar sessao.', err);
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
        throw new Error(`Erro ${response.status}`);
      }

      const session = await response.json() as AuthSessionResponse;
      authPlayer = session.player;
      if (session.player) {
        localStorage.setItem('vj_player_id', session.player.id);
      }
      message = 'Sessao iniciada com sucesso.';
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao entrar.';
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
        throw new Error(`Erro ${response.status}`);
      }

      const session = await response.json() as AuthSessionResponse;
      authPlayer = session.player;
      if (session.player) {
        localStorage.setItem('vj_player_id', session.player.id);
      }
      message = 'Conta criada. Verifique seu email para ativar o selo.';
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao criar conta.';
    }
  }

  async function resendVerification() {
    errorMsg = '';
    message = '';
    try {
      const response = await fetch('/api/auth/verify-email', { method: 'POST' });
      if (!response.ok) throw new Error(`Erro ${response.status}`);
      message = 'Link de verificacao enviado.';
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao reenviar verificacao.';
    }
  }

  async function handleLogout() {
    errorMsg = '';
    message = '';
    try {
      await logout();
      localStorage.removeItem('vj_player_id');
      authPlayer = null;
      message = 'Sessao encerrada.';
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao sair.';
    }
  }

  onMount(() => {
    void loadSession();
  });
</script>

<svelte:head>
  <title>Conta — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Conta"
    title="Autenticação e email"
    description="Crie uma conta com nome único para disputar o leaderboard rankeado e validar seu email para o institucional."
  />

  {#if loading}
    <Panel><p class="muted">Carregando conta…</p></Panel>
  {:else if authPlayer}
    <Panel>
      <div class="account-grid">
        <div>
          <p class="eyebrow">Conta ativa</p>
          <h2>{authPlayer.username}</h2>
          <p class="muted">{COURSE_LABELS[authPlayer.course] ?? authPlayer.course}</p>
          <p class="muted">{authPlayer.email ?? 'Sem email'}</p>
        </div>
        <div class="account-actions">
          <Button href="/me">Minha conta</Button>
          {#if !authPlayer.emailVerified}
            <Button variant="secondary" onclick={resendVerification}>Reenviar verificacao</Button>
          {/if}
          <Button variant="secondary" onclick={handleLogout}>Sair</Button>
        </div>
      </div>

      {#if !authPlayer.emailVerified}
        <p class="notice">Seu email ainda nao foi confirmado. Voce ja entra no rankeado, mas o selo institucional so aparece depois da verificacao.</p>
      {:else if authPlayer.institutional}
        <p class="notice notice--ok">Conta verificada com email institucional UFOP.</p>
      {:else}
        <p class="notice">Conta verificada com email geral. Para o leaderboard institucional, use um email <code>@ufop.edu.br</code>.</p>
      {/if}
    </Panel>
  {:else}
    <div class="auth-grid">
      <Panel>
        <div class="btn-group">
          <button class:active={mode === 'login'} onclick={() => (mode = 'login')}>Entrar</button>
          <button class:active={mode === 'register'} onclick={() => (mode = 'register')}>Criar conta</button>
        </div>

        {#if mode === 'login'}
          <div class="form">
            <label>
              <span>Email ou nome</span>
              <input bind:value={loginValue} type="text" placeholder="voce@exemplo.com ou seu_nome" />
            </label>

            <label>
              <span>Senha</span>
              <input bind:value={loginPassword} type="password" placeholder="Sua senha" />
            </label>

            <Button onclick={submitLogin}>Entrar</Button>
          </div>
        {:else}
          <div class="form">
            <label>
              <span>Nome único</span>
              <input bind:value={registerUsername} type="text" placeholder="seu_nome" />
            </label>

            <label>
              <span>Curso</span>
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
              <input bind:value={registerPassword} type="password" placeholder="Minimo de 8 caracteres" />
            </label>

            <Button onclick={submitRegister}>Criar conta</Button>
          </div>
        {/if}

        {#if message}
          <p class="success">{message}</p>
        {/if}
        {#if errorMsg}
          <p class="danger">{errorMsg}</p>
        {/if}
      </Panel>

      <Panel>
        <h3>Como funciona</h3>
        <ul class="rules">
          <li>Sem login, cada run entra apenas no leaderboard arcade.</li>
          <li>Com conta autenticada, seu nome fica único e só sua melhor run entra no rankeado.</li>
          <li>Com email UFOP verificado, sua melhor run também entra no institucional.</li>
        </ul>
      </Panel>
    </div>
  {/if}
</PageSection>

<style>
  .muted { color: var(--color-muted); }
  .danger { color: var(--color-danger); }
  .success { color: var(--color-brand); }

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

  .btn-group { display: flex; gap: var(--space-sm); flex-wrap: wrap; }
  .btn-group button {
    border: 1px solid var(--color-brand-alpha-30);
    background: var(--color-surface);
    color: var(--color-muted);
    padding: 12px var(--space-md);
    border-radius: var(--radius-full);
    font-weight: var(--fw-bold);
    cursor: pointer;
  }
  .btn-group button.active { background: var(--color-brand); color: var(--color-on-brand); }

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

  .notice {
    margin: var(--space-md) 0 0;
    padding: var(--space-md);
    border-radius: var(--radius);
    background: var(--color-surface-alt);
  }

  .notice--ok {
    color: var(--color-brand);
  }

  .rules {
    margin: 0;
    padding-left: 18px;
    display: grid;
    gap: var(--space-sm);
  }
</style>
