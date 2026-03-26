<script lang="ts">
  import { resolve } from '$app/paths';
  import Container from './Container.svelte';

  let { current = '/' } = $props<{ current?: string }>();

  const links: { href: string; label: string }[] = [
    { href: resolve('/leaderboard'), label: 'Leaderboard' },
  ];
  let dropdownOpen = $state(false);

  function toggleDropdown() {
    dropdownOpen = !dropdownOpen;
  }

  function closeDropdown() {
    dropdownOpen = false;
  }
</script>


<!-- Main nav -->
<nav class="site-nav">
  <div class="container mx-auto px-4 flex items-center justify-between h-16 gap-4">

    <!-- Logo -->
    <a href="/" class="flex items-center gap-3 shrink-0">
      <img src="/visao/logo.png" alt="Visão Tecnologia e Sistemas" class="h-10 object-contain" />
      <h1 class="text-center">Visão</h1>
    </a>

    <!-- Links -->
    <div class="flex items-center gap-1 flex-wrap">
      {#each links as link (link.href)}
      <div>
        <a
          href={link.href}
          class="nav-link hidden sm:inline-block"
          class:nav-link--active={current === link.href}
        >
          {link.label}
        </a>
      </div>
      {/each}

      <div class="relative inline-block">
        <!-- Botão -->
        <button
          class="px-4 py-2 text-white rounded-md"
          onclick={toggleDropdown}
        >
          Menu
        </button>

        <!-- Dropdown -->
        {#if dropdownOpen}
          <div class="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-50">
            
            <a href="/play" class="dropdown-item" onclick={closeDropdown}>
              Jogar
            </a>

            <a href="/leaderboard" class="dropdown-item" onclick={closeDropdown}>
              Leaderboard
            </a>

            <a href="/me" class="dropdown-item" onclick={closeDropdown}>
              Meu Perfil
            </a>
            
          </div>
          {#if dropdownOpen}
            <button
              type="button"
              class="fixed inset-0 z-40 bg-transparent border-0 p-0 m-0"
              aria-label="Fechar menu"
              onclick={closeDropdown}
            ></button>
          {/if}
          
        {/if}
      </div>
    </div>

  </div>
</nav>
<style>
  .text-center{
    text-align: center;
    font-family: 'Montserrat Black', sans-serif;
    font-weight: 900;
    font-size: 1.5rem !important;
    /* font-family: 'Franklin Gothic Medium', 'Arial Narrow', Arial, sans-serif; */
  }
  .dropdown-item {
    display: block;
    padding: 10px 16px;
    font-size: 14px;
    color: #333;
    text-decoration: none;
    transition: background 0.15s;
  }

  .dropdown-item:hover {
    background: #f3f4f6;
  }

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
  /* --bp-md = 768px */
  @media (max-width: 768px) {
    .logo-link { display: none; }
  }
</style>