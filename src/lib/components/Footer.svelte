<footer class="bg-[var(--color-nav)] text-[var(--color-on-dark)] mt-auto">
  <div class="container mx-auto px-4 py-10 flex flex-col md:flex-row gap-10 justify-between">

    <!-- Brand -->
    <div class="flex flex-col gap-4 max-w-xs">
      <a href="https://www.visaojunior.com.br/" target="_blank" rel="noopener noreferrer">
        <img src="/assets/visao/footer-logo.png" alt="Visão Júnior" class="h-12 object-contain" />
      </a>
      <p class="text-sm text-[var(--color-on-dark-muted)] leading-relaxed">
        Empresa júnior de tecnologia da UFOP. Campanha gamificada de recrutamento.
      </p>
      <!-- Social links -->
      <div class="flex gap-3 mt-1">
        <a href="https://www.facebook.com/visaojrufop/" target="_blank" rel="noopener noreferrer"
           class="w-9 h-9 rounded-full bg-white/8 hover:bg-[var(--color-brand)] flex items-center justify-center transition-colors"
           aria-label="Facebook">
          <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
        </a>
        <a href="https://www.instagram.com/visaojrufop/" target="_blank" rel="noopener noreferrer"
           class="w-9 h-9 rounded-full bg-white/8 hover:bg-[var(--color-brand)] flex items-center justify-center transition-colors"
           aria-label="Instagram">
          <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" ry="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" fill="none" stroke="currentColor" stroke-width="2"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </a>
        <a href="https://www.linkedin.com/company/visaojr/" target="_blank" rel="noopener noreferrer"
           class="w-9 h-9 rounded-full bg-white/8 hover:bg-[var(--color-brand)] flex items-center justify-center transition-colors"
           aria-label="LinkedIn">
          <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z"/><circle cx="4" cy="4" r="2"/></svg>
        </a>
      </div>
    </div>

    <!-- Nav links -->
    <div class="flex flex-col gap-2 text-sm">
      <span class="font-bold text-[var(--color-brand)] uppercase tracking-widest text-xs mb-1">Campanha</span>
      <a href="/"            class="text-[var(--color-on-dark-muted)] hover:text-[var(--color-brand)] transition-colors">Início</a>
      <a href="/play"        class="text-[var(--color-on-dark-muted)] hover:text-[var(--color-brand)] transition-colors">Jogar agora</a>
      <a href="/leaderboard" class="text-[var(--color-on-dark-muted)] hover:text-[var(--color-brand)] transition-colors">Leaderboard</a>
      <a href="/me"          class="text-[var(--color-on-dark-muted)] hover:text-[var(--color-brand)] transition-colors">Meu perfil</a>
    </div>

    <!-- External & contact -->
    <div class="flex flex-col gap-2 text-sm">
      <span class="font-bold text-[var(--color-brand)] uppercase tracking-widest text-xs mb-1">Visão Júnior</span>
      <a href="https://www.visaojunior.com.br/" target="_blank" rel="noopener noreferrer"
         class="text-[var(--color-on-dark-muted)] hover:text-[var(--color-brand)] transition-colors">
        visaojunior.com.br ↗
      </a>
      <span class="text-[var(--color-on-dark-muted)]">(31) 99332-7631</span>
      <span class="text-[var(--color-on-dark-muted)]">contato@visaojunior.com.br</span>
    </div>

  </div>

  <div class="border-t border-white/8 text-center text-xs text-[var(--color-on-dark-muted)] py-4 px-4">
    © {new Date().getFullYear()} Visão Tecnologia e Sistemas · Todos os direitos reservados
  </div>
</footer>
