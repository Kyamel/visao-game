<script lang="ts">
  import { page } from '$app/state';
  import Button from '$lib/components/ui/Button.svelte';
  import PageSection from '$lib/components/layout/PageSection.svelte';
  import Panel from '$lib/components/ui/Panel.svelte';
  import SectionHeading from '$lib/components/layout/SectionHeading.svelte';
  import { persistPlayer, readErrorMessage } from '$lib/client/auth-page';

  const resetTokenFromUrl = page.url.searchParams.get('token') ?? '';
  const isResetFlow = resetTokenFromUrl.length > 0;

  let message = $state('');
  let errorMsg = $state('');
  let forgotLogin = $state('');
  let resetToken = $state(resetTokenFromUrl);
  let resetPassword = $state('');
  let resetPasswordConfirm = $state('');
  let cooldownSeconds = $state(0);
  let cooldownInterval: ReturnType<typeof setInterval> | null = null;

  function startCooldown(seconds: number) {
    cooldownSeconds = seconds;
    cooldownInterval = setInterval(() => {
      cooldownSeconds -= 1;
      if (cooldownSeconds <= 0) {
        cooldownSeconds = 0;
        if (cooldownInterval) clearInterval(cooldownInterval);
      }
    }, 1000);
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

      if (response.status === 429) {
        const text = await response.text();
        const match = text.match(/(\d+)s/);
        startCooldown(match ? parseInt(match[1]) : 60);
        errorMsg = match ? `Aguarde ${match[1]}s antes de solicitar outro email.` : 'Aguarde antes de solicitar outro email.';
        return;
      }
      if (!response.ok) {
        throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
      }

      message = 'Se a conta existir, enviaremos um link de redefinição para o email cadastrado.';
      forgotLogin = '';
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

      persistPlayer(null);
      window.location.href = '/login?reset=success';
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao redefinir a senha.';
    }
  }
</script>

<svelte:head>
  <title>Recuperar conta — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Recuperação de senha"
    title={isResetFlow ? 'Defina uma nova senha' : 'Recupere sua conta'}
    description={isResetFlow
      ? 'Escolha uma nova senha para recuperar o acesso à sua conta.'
      : 'Peça um link de redefinição usando seu email ou nome de jogador.'}
  />

  <div class="auth-grid">
    <Panel>
      <div class="form">
        <p class="eyebrow">Recuperação de senha</p>
        <h2>{isResetFlow ? 'Definir nova senha' : 'Esqueceu sua senha?'}</h2>
        <p class="muted">
          {#if isResetFlow}
            Escolha uma nova senha para recuperar o acesso à sua conta.
          {:else}
            Informe seu email ou nome de jogador e enviaremos um link de redefinição.
          {/if}
        </p>

        {#if isResetFlow}
          <label>
            <span>Nova senha</span>
            <input bind:value={resetPassword} type="password" placeholder="Mínimo de 8 caracteres" />
          </label>

          <label>
            <span>Confirmar nova senha</span>
            <input bind:value={resetPasswordConfirm} type="password" placeholder="Repita a nova senha" />
          </label>

          <div class="actions">
            <Button onclick={submitPasswordResetConfirm}>Salvar nova senha</Button>
            <Button variant="secondary" href="/login">Voltar ao login</Button>
          </div>
        {:else}
          <label>
            <span>Email ou nome de jogador</span>
            <input bind:value={forgotLogin} type="text" placeholder="voce@exemplo.com ou seu_nome" />
          </label>

          <div class="actions">
            <Button onclick={submitPasswordResetRequest} disabled={cooldownSeconds > 0}>
              {cooldownSeconds > 0 ? `Aguardar ${cooldownSeconds}s` : 'Enviar link'}
            </Button>
            <Button variant="secondary" href="/login">Voltar ao login</Button>
          </div>
        {/if}
      </div>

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
        <li>Links de redefinição são de uso único e expiram automaticamente.</li>
        <li>Depois da troca de senha, sessões antigas são encerradas por segurança.</li>
        <li>Se o email não chegar, confira a caixa de spam e tente novamente.</li>
      </ul>
    </Panel>
  </div>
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
  .form {
    display: grid;
    gap: var(--space-md);
  }

  .actions {
    display: flex;
    gap: var(--space-sm);
    flex-wrap: wrap;
    align-items: start;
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

  .rules {
    margin: 0;
    padding-left: 18px;
  }

  .rules li + li {
    margin-top: 10px;
  }
</style>
