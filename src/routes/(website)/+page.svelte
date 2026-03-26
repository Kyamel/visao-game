<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Container from '$lib/components/Container.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';

  const highlightCards = [
    {
      label: 'Ranking geral',
      title: 'Competição aberta',
      sub: 'Qualquer estudante pode participar'
    },
    {
      label: 'Ranking institucional',
      title: '@ufop.edu.br',
      sub: 'Verificado por e-mail universitário'
    },
    {
      label: 'Por curso',
      title: '4 cursos disputando',
      sub: 'Eng. Computação, Produção, Elétrica e SI'
    }
  ];

  const campaignSteps = [
    {
      icon: '/assets/images/jogue.svg',
      title: 'Jogue',
      desc: 'Use as setas do teclado para mover sua nave e destrua inimigos. O jogo fica progressivamente mais difícil.'
    },
    {
      icon: '/assets/images/pontue.svg',
      title: 'Pontue',
      desc: 'Acumule pontos destruindo inimigos e sobrevivendo. Colete power-ups para multiplicar seu score.'
    },
    {
      icon: '/assets/images/dispute.svg',
      title: 'Dispute',
      desc: 'Salve seu score no ranking e compare com outros estudantes. Verifique seu e-mail UFOP para o ranking institucional.'
    }
  ];
</script>

<svelte:head>
  <title>Visão Júnior Challenge — Campanha de Recrutamento</title>
</svelte:head>

<section class="hero">
  <div class="hero__overlay"></div>

  <Container width="wide">
    <div class="hero__inner">
      <div class="hero__copy">
        <p class="hero__eyebrow">Campanha de recrutamento · Visão Júnior</p>
        <h1>Prove seu valor na batalha.</h1>
        <p class="hero__text">
          Destrua inimigos, enfrente o boss e coloque seu nome no ranking.
          Os melhores de cada curso entram no radar da Visão Júnior.
        </p>

        <div class="hero__actions">
          <Button href="/play" size="xl">Jogar agora →</Button>
          <Button href="/leaderboard" variant="ghost" size="xl">Ver ranking</Button>
        </div>
      </div>

      <div class="hero__cards">
        {#each highlightCards as card (card.label)}
          <article class="hero-card">
            <p class="hero-card__label">{card.label}</p>
            <p class="hero-card__title">{card.title}</p>
            <p class="hero-card__text">{card.sub}</p>
          </article>
        {/each}
      </div>
    </div>
  </Container>
</section>

<section class="about">
  <Container>
    <SectionHeading
      eyebrow="Sobre"
      title="O que é a Visão Júnior Challenge?"
      description="Uma competição gamificada onde estudantes de engenharia e sistemas de informação disputam a maior pontuação em um jogo de navinha. A melhor forma de mostrar foco, raciocínio rápido e determinação."
      align="center"
      level={2}
    />

    <div class="about__grid">
      {#each campaignSteps as step (step.title)}
        <article class="about-card">
          <div class="about-card__icon">
            <img src={step.icon} alt={step.title} />
          </div>
          <h3>{step.title}</h3>
          <p>{step.desc}</p>
        </article>
      {/each}
    </div>
  </Container>
</section>

<style>
  .hero {
    position: relative;
    min-height: 80vh;
    overflow: hidden;
    background-color: var(--color-bg);
    background-image:
      linear-gradient(135deg, rgba(12, 17, 10, 0.84) 0%, rgba(13, 26, 6, 0.42) 100%),
      url('/assets/images/bg-galaxy.png');
    background-size: cover;
    background-position: 90% 60%;
  }
  .hero::after {
  content: '';
  position: absolute;
  inset: 0;

  background-image: 
    radial-gradient(white 1px, transparent 1px),
    radial-gradient(white 1px, transparent 1px),
    radial-gradient(white 2px, transparent 2px);

  background-size: 
    40px 40px,
    60px 60px,
    100px 100px;

  background-position:
    0 0,
    20px 30px,
    50px 80px;

  opacity: 0.3;
  animation: moveStars 60s linear infinite;

  pointer-events: none;
}
@keyframes moveStars {
  from { transform: translateY(0); }
  to { transform: translateY(-200px); }
}

  .hero__overlay {
    position: absolute;
    inset: 0;
    opacity: 0.12;
    background-image:
      linear-gradient(var(--color-white-alpha-8) 1px, transparent 1px),
      linear-gradient(90deg, var(--color-white-alpha-8) 1px, transparent 1px);
    background-size: 48px 48px;
    mask-image: radial-gradient(circle at center, black 35%, transparent 90%);
  }

  .hero__inner {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 48px;
    align-items: center;
    padding: 80px 0 112px;
  }

  .hero__copy {
    display: grid;
    gap: var(--space-lg);
  }

  .hero__eyebrow {
    margin: 0;
    color: var(--color-brand);
    font-size: var(--text-xs);
    font-weight: var(--fw-black);
    letter-spacing: 0.16em;
    text-transform: uppercase;
  }

  .hero h1 {
    margin: 0;
    font-size: clamp(3rem, 7vw, 5rem);
    line-height: var(--leading-tight);
  }

  .hero__text {
    margin: 0;
    max-width: 32rem;
    color: var(--color-white-alpha-75);
    font-size: var(--text-lg);
    line-height: var(--leading-relaxed);
  }

  .hero__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .hero__cards {
    display: grid;
    gap: var(--space-md);
  }

  .hero-card {
    border: 1px solid var(--color-white-alpha-8);
    border-radius: var(--radius);
    padding: 20px;
    background: var(--color-brand-alpha-5);
    backdrop-filter: blur(14px);
  }

  .hero-card__label,
  .hero-card__title,
  .hero-card__text {
    margin: 0;
  }

  .hero-card__label {
    margin-bottom: 4px;
    color: var(--color-brand);
    font-size: var(--text-xs);
    font-weight: var(--fw-bold);
    letter-spacing: 0.16em;
    text-transform: uppercase;
  }

  .hero-card__title {
    font-size: var(--text-lg);
    font-weight: var(--fw-black);
  }

  .hero-card__text {
    margin-top: 4px;
    color: var(--color-white-alpha-50);
    font-size: var(--text-sm);
  }

  .about {
    padding: 64px 0;
    background: var(--color-surface);
  }

  .about__grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-lg);
  }

  .about-card {
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    padding: var(--space-lg);
    background: var(--color-surface-raise);
  }

  .about-card__icon {
    margin-bottom: 12px;
    width: 44px;
    height: 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .about-card__icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .about-card h3 {
    margin: 0 0 8px;
    font-size: var(--text-lg);
  }

  .about-card p {
    margin: 0;
    color: var(--color-muted);
    font-size: var(--text-sm);
    line-height: var(--leading-relaxed);
  }

  @media (max-width: 900px) {
    .hero__inner,
    .about__grid {
      grid-template-columns: 1fr;
    }

    .hero {
      min-height: auto;
      background-position: center;
    }

    .hero__inner {
      padding: 64px 0 80px;
    }
  }
</style>
