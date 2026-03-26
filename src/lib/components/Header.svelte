<script lang="ts">
  import { resolve } from '$app/paths';

  let { current = '/' } = $props<{ current?: string }>();

  const links: { href: string; label: string }[] = [
    { href: resolve('/'),            label: 'Campanha'    },
    { href: resolve('/play'),        label: 'Jogar'       },
    { href: resolve('/leaderboard'), label: 'Leaderboard' },
    { href: resolve('/me'),          label: 'Meu Perfil'  },
  ];
</script>

<!-- Top contact bar -->
<div class="topbar">
  <div class="container mx-auto px-4 flex flex-wrap items-center justify-between gap-4 py-2">

    <div class="flex flex-wrap items-center gap-5 text-sm">
      <span class="flex items-center gap-1.5 opacity-90">
        <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
            d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/>
        </svg>
        (31) 99332-7631
      </span>
      <span class="flex items-center gap-1.5 opacity-90">
        <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
        </svg>
        contato@visaojunior.com.br
      </span>
    </div>

    <div class="flex items-center gap-3">
      <a href="https://www.facebook.com/visaojrufop/" target="_blank" rel="noopener noreferrer"
         class="topbar-icon" aria-label="Facebook">
        <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
      </a>
      <a href="https://www.instagram.com/visaojrufop/" target="_blank" rel="noopener noreferrer"
         class="topbar-icon" aria-label="Instagram">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" stroke-linecap="round"/>
        </svg>
      </a>
      <a href="https://www.linkedin.com/company/visaojr/" target="_blank" rel="noopener noreferrer"
         class="topbar-icon" aria-label="LinkedIn">
        <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z"/><circle cx="4" cy="4" r="2"/></svg>
      </a>
      <a href="https://www.visaojunior.com.br/" target="_blank" rel="noopener noreferrer"
         class="topbar-icon text-xs font-bold ml-1">
        visaojunior.com.br ↗
      </a>
    </div>

  </div>
</div>

<!-- Main nav -->
<nav class="site-nav">
  <div class="container mx-auto px-4 flex items-center justify-between h-16 gap-4">

    <a href="/" class="logo-link flex items-center gap-3 shrink-0">
      <img src="/assets/visao/logo.png" alt="Visão Tecnologia e Sistemas" class="h-10 object-contain" />
    </a>

    <div class="flex items-center gap-1 flex-wrap">
      {#each links as link (link.href)}
        <a href={link.href} class="nav-link" class:nav-link--active={current === link.href}>
          {link.label}
        </a>
      {/each}
    </div>

  </div>
</nav>

<style>
  .topbar {
    background: var(--color-topbar);
    color: #ffffff;
  }
  .topbar-icon {
    color: #ffffff;
    opacity: 0.8;
    transition: opacity var(--transition-fast);
  }
  .topbar-icon:hover { opacity: 1; }

  .site-nav {
    background: var(--color-nav);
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
