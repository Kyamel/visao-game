<svelte:head>
  <title>Visão Júnior Challenge — Campanha de Recrutamento</title>
</svelte:head>

<script lang="ts">
  const statsCards = [
    { label: 'Ranking geral', title: 'Competição aberta', sub: 'Qualquer estudante pode participar' },
    { label: 'Ranking institucional', title: '@ufop.edu.br', sub: 'Verificado por e-mail universitário' },
    { label: 'Por curso', title: '4 cursos disputando', sub: 'Eng. Computação · Produção · Elétrica · SI' }
  ];

  const steps = [
    {
      file: 'jogue.svg',
      title: 'Jogue',
      desc: 'Use as setas do teclado para mover sua nave e destrua inimigos. O jogo fica progressivamente mais difícil.'
    },
    {
      file: 'pontue.svg',
      title: 'Pontue',
      desc: 'Acumule pontos destruindo inimigos e sobrevivendo. Colete power-ups para multiplicar seu score.'
    },
    {
      file: 'dispute.svg',
      title: 'Dispute',
      desc: 'Salve seu score no ranking e compare com outros estudantes. Verifique seu e-mail UFOP para o ranking institucional.'
    }
  ];
</script>

<!-- Hero -->
<section class="hero-galaxy-bg relative">
  <!-- Decorative grid overlay -->
  <div class="absolute inset-0 opacity-10 pointer-events-none"></div>

  <div class="relative container mx-auto px-4 py-20 lg:py-28">
    <div class="grid lg:grid-cols-2 gap-12 items-center">
      <div>
        <p class="text-xs font-extrabold tracking-widest uppercase text-[var(--color-brand)] mb-3">
          Campanha de recrutamento · Visão Júnior
        </p>

        <h1 class="text-4xl lg:text-6xl font-black leading-[1.05] mb-5">
          Prove seu valor<br />na batalha.
        </h1>

        <p class="text-white/75 text-lg max-w-md mb-8 leading-relaxed">
          Destrua inimigos, enfrente o boss e coloque seu nome no ranking.
          Os melhores de cada curso entram no radar da Visão Júnior.
        </p>

        <div class="flex flex-wrap gap-3">
          <a
            href="/play"
            class="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-[#07110c] font-extrabold transition-colors text-base"
          >
            Jogar agora →
          </a>

          <a
            href="/leaderboard"
            class="inline-flex items-center gap-2 px-7 py-3.5 rounded-full border border-white/20 hover:bg-white/10 font-bold transition-colors text-base"
          >
            Ver ranking
          </a>
        </div>
      </div>

      <!-- Stats cards -->
      <div class="grid gap-4">
        {#each statsCards as card (card.label)}
          <div
            class="rounded-2xl border border-white/8 bg-white/4 backdrop-blur-sm px-5 py-4"
            style="background:rgba(141,179,75,0.05)"
          >
            <p class="text-[var(--color-brand)] text-xs font-bold uppercase tracking-widest mb-1">
              {card.label}
            </p>
            <p class="font-extrabold text-lg">{card.title}</p>
            <p class="text-white/50 text-sm mt-0.5">{card.sub}</p>
          </div>
        {/each}
      </div>
    </div>
  </div>
</section>

<!-- About -->
<section class="py-16" style="background:var(--color-surface)">
  <div class="container mx-auto px-4">
    <div class="max-w-2xl mx-auto text-center mb-12">
      <p class="text-xs font-extrabold tracking-widest uppercase text-[var(--color-brand)] mb-2">
        Sobre
      </p>
      <h2 class="text-3xl lg:text-4xl font-black text-[var(--color-text)] mb-4">
        O que é a Visão Júnior Challenge?
      </h2>
      <p class="text-[var(--color-muted)] leading-relaxed">
        Uma competição gamificada onde estudantes de engenharia e sistemas de informação
        disputam a maior pontuação em um jogo de navinha — a melhor forma de mostrar
        foco, raciocínio rápido e determinação, qualidades que a Visão Júnior busca.
      </p>
    </div>

    <div class="grid md:grid-cols-3 gap-6">
      {#each steps as step (step.title)}
        <div
          class="rounded-2xl border border-[var(--color-border)] p-6"
          style="background:var(--color-surface-raise)"
        >
          <img src={`/images/${step.file}`} alt={step.title} class="h-20 mb-4 filter brightness-0 invert mx-auto" />
          <h3 class="font-extrabold text-lg text-[var(--color-text)] mb-2">{step.title}</h3>
          <p class="text-[var(--color-muted)] text-sm leading-relaxed">{step.desc}</p>
        </div>
      {/each}
    </div>
  </div>
</section>