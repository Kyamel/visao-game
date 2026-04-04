<script lang="ts">
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import Container from './Container.svelte';
  import { fetchAuthSession, logout } from '$lib/client/auth';
  import type { AuthPlayer } from '$lib/types';

  let { current = '/' } = $props<{ current?: string }>();

  const links: { href: string; label: string }[] = [
    { href: resolve('/leaderboard'), label: 'Leaderboard' }
  ];
  let dropdownOpen = $state(false);
  let authPlayer = $state<AuthPlayer | null>(null);

  function toggleDropdown() {
    dropdownOpen = !dropdownOpen;
  }

  function closeDropdown() {
    dropdownOpen = false;
  }

  async function handleLogout() {
    try {
      await logout();
      localStorage.removeItem('vj_player_id');
      authPlayer = null;
      closeDropdown();
      location.href = '/';
    } catch (err) {
      console.warn('Falha ao encerrar sessao.', err);
    }
  }

  onMount(() => {
    void fetchAuthSession()
      .then((session) => {
        authPlayer = session.player;
        if (session.player) {
          localStorage.setItem('vj_player_id', session.player.id);
        }
      })
      .catch((err) => {
        console.warn('Nao foi possivel carregar a sessao atual.', err);
      });
  });
</script>

<nav class="site-nav">
  <Container>
    <div class="site-nav__inner">
      <a href="/" class="logo-link">
        <img src="/assets/visao/logo.png" alt="Visão Tecnologia e Sistemas" class="logo-image" />
        <span class="logo-text">Visão Júnior</span>
      </a>

      <div class="nav-actions">
        <div class="nav-links">
          {#each links as link (link.href)}
            <a href={link.href} class="nav-link" class:nav-link--active={current === link.href}>
              {link.label}
            </a>
          {/each}
          {#if authPlayer}
            <a href="/me" class="nav-link" class:nav-link--active={current === '/me'}>
              Minha conta
            </a>
          {:else}
            <a href="/auth" class="nav-link" class:nav-link--active={current === '/auth'}>
              Entrar
            </a>
          {/if}
        </div>

        <div class="menu">
          <button class="menu-btn" onclick={toggleDropdown} aria-expanded={dropdownOpen}>
            {authPlayer ? authPlayer.username : 'Menu'}
          </button>

          {#if dropdownOpen}
            <div class="menu-panel">
              <a href="/" class="dropdown-item" onclick={closeDropdown}>Início</a>
              <a href="/play" class="dropdown-item" onclick={closeDropdown}>Jogar</a>
              <a href="/leaderboard" class="dropdown-item" onclick={closeDropdown}>Leaderboards</a>
              {#if authPlayer}
                <a href="/me" class="dropdown-item" onclick={closeDropdown}>Minha conta</a>
                <a href={`/player/${authPlayer.id}`} class="dropdown-item" onclick={closeDropdown}>Perfil público</a>
                <button type="button" class="dropdown-item dropdown-item--button" onclick={handleLogout}>
                  Sair
                </button>
              {:else}
                <a href="/auth" class="dropdown-item" onclick={closeDropdown}>Entrar ou criar conta</a>
              {/if}
            </div>

            <button
              type="button"
              class="menu-backdrop"
              aria-label="Fechar menu"
              onclick={closeDropdown}
            ></button>
          {/if}
        </div>
      </div>
    </div>
  </Container>
</nav>
<style>
  .site-nav {
    background: var(--color-nav);
  }

  .site-nav__inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
    min-height: 64px;
  }

  .logo-link {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
  }

  .logo-image {
    height: 40px;
    object-fit: contain;
  }

  .logo-text {
    font-family: 'AquireBold', 'Aquire', sans-serif;
    font-weight: 900;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    font-size: 0.95rem;
    color: var(--color-on-dark);
  }

  .nav-actions {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
  }

  .nav-links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
  }

  .nav-link {
    padding: var(--space-sm) var(--space-md);
    border-radius: var(--radius-full);
    font-size: var(--text-sm);
    font-weight: var(--fw-bold);
    letter-spacing: 0.025em;
    color: var(--color-on-dark-muted);
    transition: background var(--transition-fast), color var(--transition-fast);
    text-decoration: none;
  }

  .nav-link:hover {
    color: #ffffff;
    background: var(--color-white-alpha-10);
  }

  .nav-link--active {
    background: var(--color-brand);
    color: var(--color-on-brand);
  }

  .nav-link--active:hover {
    background: var(--color-brand-hover);
    color: var(--color-on-brand);
  }

  .menu {
    position: relative;
  }

  .menu-btn {
    border: none;
    border-radius: var(--radius-full);
    padding: 8px 16px;
    background: var(--color-white-alpha-10);
    color: var(--color-on-dark);
    font-size: var(--text-sm);
    font-weight: var(--fw-bold);
    cursor: pointer;
    transition: background var(--transition-fast);
  }

  .menu-btn:hover {
    background: var(--color-white-alpha-20);
  }

  .menu-panel {
    position: absolute;
    right: 0;
    top: calc(100% + 8px);
    min-width: 220px;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    z-index: 50;
    padding: 6px 0;
  }

  .dropdown-item {
    display: block;
    width: 100%;
    padding: 10px 16px;
    font-size: 14px;
    color: var(--color-text);
    text-decoration: none;
    text-align: left;
    transition: background var(--transition-fast), color var(--transition-fast);
  }

  .dropdown-item--button {
    border: none;
    background: transparent;
    cursor: pointer;
  }

  .dropdown-item:hover {
    background: var(--color-white-alpha-10);
    color: #ffffff;
  }

  .menu-backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: transparent;
    border: none;
    padding: 0;
    margin: 0;
  }

  @media (max-width: 768px) {
    .nav-links { display: none; }
  }
</style>
