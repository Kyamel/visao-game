<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import { COURSE_LABELS, COURSES } from '$lib/constants';
  import { fetchAuthSession, logout } from '$lib/client/auth';
  import type { AuthPlayer, AuthSessionResponse } from '$lib/types';

  type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

  function readInitialMode(): AuthMode {
    const mode = page.url.searchParams.get('mode');
    const token = page.url.searchParams.get('token');

    if (mode === 'reset') {
      return token ? 'reset' : 'forgot';
    }

    if (mode === 'register' || mode === 'forgot') {
      return mode;
    }

    return 'login';
  }

  const initialMode = readInitialMode();
  const initialResetToken = page.url.searchParams.get('token') ?? '';
  const verified = page.url.searchParams.get('verified');
  const reset = page.url.searchParams.get('reset');
  const initialMessage =
    verified === 'false'
      ? 'O link de verificação é inválido ou expirou.'
      : reset === 'success'
        ? 'Senha redefinida. Entre novamente com a nova senha.'
        : '';

  let mode = $state<AuthMode>(initialMode as AuthMode);
  let authPlayer = $state<AuthPlayer | null>(null);
  let loading = $state(true);
  let message = $state(initialMessage);
  let errorMsg = $state('');

  let loginValue = $state('');
  let loginPassword = $state('');

  let registerUsername = $state('');
  let registerCourse = $state('nenhum');
  let registerEmail = $state('');
  let registerPassword = $state('');

  let forgotLogin = $state('');
  let resetToken = $state(initialResetToken ?? '');
  let resetPassword = $state('');
  let resetPasswordConfirm = $state('');

  function replaceAuthUrl(nextMode: AuthMode, token?: string) {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete('mode');
    nextUrl.searchParams.delete('token');
    nextUrl.searchParams.delete('verified');
    nextUrl.searchParams.delete('reset');

    if (nextMode !== 'login') {
      nextUrl.searchParams.set('mode', nextMode);
    }

    if (nextMode === 'reset' && token) {
      nextUrl.searchParams.set('token', token);
    }

    window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}`);
  }

  function setMode(nextMode: AuthMode, options?: { token?: string }) {
    mode = nextMode;
    errorMsg = '';
    message = '';

    if (nextMode !== 'reset') {
      resetToken = '';
    } else {
      resetToken = options?.token ?? resetToken;
    }

    replaceAuthUrl(nextMode, options?.token);
  }

  async function readErrorMessage(response: Response, fallback: string) {
    try {
      const text = await response.text();
      return text || fallback;
    } catch {
      return fallback;
    }
  }

  async function loadSession() {
    loading = true;
    try {
      const session = await fetchAuthSession();
      authPlayer = session.player;
      if (session.player) {
        localStorage.setItem('vj_player_id', session.player.id);
      }
    } catch (err) {
      console.warn('Falha ao carregar sessão.', err);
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

      const session = await response.json() as AuthSessionResponse;
      authPlayer = session.player;
      if (session.player) {
        localStorage.setItem('vj_player_id', session.player.id);
      }
      message = 'Sessão iniciada com sucesso.';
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
        throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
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
      if (!response.ok) throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
      message = 'Link de verificação enviado.';
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao reenviar verificação.';
    }
  }

  async function submitPasswordResetRequest() {
    errorMsg = '';
    message = '';

    try {
      const response = await fetch('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ login: forgotLogin })
      });

      if (!response.ok) {
        throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
      }

      message = 'Se a conta existir, enviaremos um link de redefinição para o email cadastrado.';
      forgotLogin = '';
      setMode('login');
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao solicitar redefinição.';
    }
  }

  async function submitPasswordResetConfirm() {
    errorMsg = '';
    message = '';

    if (!resetToken) {
      errorMsg = 'Link de redefinição inválido.';
      return;
    }

    if (resetPassword !== resetPasswordConfirm) {
      errorMsg = 'As senhas não conferem.';
      return;
    }

    try {
      const response = await fetch('/api/auth/password-reset/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          password: resetPassword,
          passwordConfirm: resetPasswordConfirm
        })
      });

      if (!response.ok) {
        throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
      }

      resetPassword = '';
      resetPasswordConfirm = '';
      resetToken = '';
      localStorage.removeItem('vj_player_id');
      setMode('login');
      message = 'Senha redefinida. Entre novamente com a nova senha.';
      await loadSession();
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao redefinir senha.';
    }
  }

  async function handleLogout() {
    errorMsg = '';
    message = '';
    try {
      await logout();
      localStorage.removeItem('vj_player_id');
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
  <title>Conta — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Conta"
    title="Autenticação e email"
    description="Crie uma conta com nome único para disputar o leaderboard rankeado, recuperar a senha por email e validar seu email para o institucional."
  />

  {#if loading && mode !== 'reset' && mode !== 'forgot'}
    <Panel><p class="muted">Carregando conta…</p></Panel>
  {:else if mode === 'reset'}
    <Panel>
      <div class="form">
        <p class="eyebrow">Recuperação</p>
        <h2>Definir nova senha</h2>
        <p class="muted">Escolha uma nova senha para concluir a recuperação da conta.</p>

        <label>
          <span>Nova senha</span>
          <input bind:value={resetPassword} type="password" placeholder="Mínimo de 8 caracteres" />
        </label>

        <label>
          <span>Confirmar nova senha</span>
          <input bind:value={resetPasswordConfirm} type="password" placeholder="Repita a nova senha" />
        </label>

        <div class="account-actions">
          <Button onclick={submitPasswordResetConfirm}>Salvar nova senha</Button>
          <Button variant="secondary" onclick={() => setMode('login')}>Voltar ao login</Button>
        </div>
      </div>

      {#if message}
        <p class="success">{message}</p>
      {/if}
      {#if errorMsg}
        <p class="danger">{errorMsg}</p>
      {/if}
    </Panel>
  {:else if mode === 'forgot'}
    <Panel>
      <div class="form">
        <p class="eyebrow">Recuperação</p>
        <h2>Esqueci minha senha</h2>
        <p class="muted">Informe seu email ou nome de jogador para receber um link de redefinição.</p>

        <label>
          <span>Email ou nome</span>
          <input bind:value={forgotLogin} type="text" placeholder="voce@exemplo.com ou seu_nome" />
        </label>

        <div class="account-actions">
          <Button onclick={submitPasswordResetRequest}>Enviar link</Button>
          <Button variant="secondary" onclick={() => setMode('login')}>Voltar ao login</Button>
        </div>
      </div>

      {#if message}
        <p class="success">{message}</p>
      {/if}
      {#if errorMsg}
        <p class="danger">{errorMsg}</p>
      {/if}
    </Panel>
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
            <Button variant="secondary" onclick={resendVerification}>Reenviar verificação</Button>
          {/if}
          <Button variant="secondary" onclick={() => setMode('forgot')}>Redefinir senha</Button>
          <Button variant="secondary" onclick={handleLogout}>Sair</Button>
        </div>
      </div>

      {#if !authPlayer.emailVerified}
        <p class="notice">Seu email ainda não foi confirmado. Você já entra no rankeado, mas o selo institucional só aparece depois da verificação.</p>
      {:else if authPlayer.institutional}
        <p class="notice notice--ok">Conta verificada com email institucional UFOP.</p>
      {:else}
        <p class="notice">Conta verificada com email geral. Para o leaderboard institucional, use um email do domínio <code>ufop.edu.br</code>, incluindo subdomínios como <code>@aluno.ufop.edu.br</code>.</p>
      {/if}
    </Panel>
  {:else}
    <div class="auth-grid">
      <Panel>
        <div class="btn-group">
          <button class:active={mode === 'login'} onclick={() => setMode('login')}>Entrar</button>
          <button class:active={mode === 'register'} onclick={() => setMode('register')}>Criar conta</button>
          <button onclick={() => setMode('forgot')}>Recuperar senha</button>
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
            <button class="text-link" type="button" onclick={() => setMode('forgot')}>
              Esqueci minha senha
            </button>
          </div>
        {:else if mode === 'register'}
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
          </div>
        {:else}
          <div class="form">
            <label>
              <span>Email ou nome</span>
              <input bind:value={forgotLogin} type="text" placeholder="voce@exemplo.com ou seu_nome" />
            </label>

            <Button onclick={submitPasswordResetRequest}>Enviar link de recuperação</Button>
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
          <li>Se você redefinir a senha, encerramos as sessões antigas por segurança.</li>
          <li>Logins em novos dispositivos geram um aviso por email.</li>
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

  .text-link {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--color-brand);
    padding: 0;
    text-align: left;
    cursor: pointer;
    font: inherit;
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
