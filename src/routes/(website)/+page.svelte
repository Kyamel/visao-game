<script lang="ts">
  import Container from '$lib/components/layout/Container.svelte';
  import HeroPanel from '$lib/components/layout/HeroPanel.svelte';
  import SectionHeading from '$lib/components/layout/SectionHeading.svelte';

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
      desc: 'Salve seu score no leaderboard e compare com outros estudantes. Verifique seu e-mail UFOP para o leaderboard institucional.'
    }
  ];
</script>

<svelte:head>
  <title>Visão Júnior Challenge — Campanha de Recrutamento</title>
</svelte:head>

<HeroPanel />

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
          <img src={step.icon} alt={step.title} class="h-18 mb-4 filter brightness-0 invert mx-auto"/>
          <h3>{step.title}</h3>
          <p>{step.desc}</p>
        </article>
      {/each}
    </div>
  </Container>
</section>

<style>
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
    .about__grid {
      grid-template-columns: 1fr;
    }
  }
</style>
