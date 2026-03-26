<script lang="ts">
  import Button from './Button.svelte';
  import Container from './Container.svelte';
</script>

<section class="hero">
  <Container>
    <div class="hero__grid">
      <div class="hero__copy">
        <p class="hero__eyebrow">Campanha gamificada Visão Júnior</p>
        <h1>Desvie, atire, sobreviva e coloque seu curso no topo do ranking.</h1>
        <p class="hero__text">
          Um desafio mobile-first com estética espacial, pontuação progressiva e ranking coletivo por curso.
          A dinâmica mistura presença no campus e ativação digital para gerar recorrência, competição e compartilhamento.
        </p>

        <div class="hero__actions">
          <Button href="/play" size="xl">Jogar agora</Button>
          <Button href="/leaderboard" variant="ghost" size="xl">Ver leaderboard</Button>
        </div>
      </div>

      <div class="hero__cards" aria-hidden="true">
        <div class="preview-card preview-card--stack">
          <span>01.</span>
          <strong>Stack de projetos</strong>
          <small>Score por sobrevivência + destruição</small>
        </div>
        <div class="preview-card preview-card--bridge">
          <span>02.</span>
          <strong>Ponte para o futuro</strong>
          <small>Boss a cada 1000 pontos</small>
        </div>
        <div class="preview-card preview-card--scan">
          <span>03.</span>
          <strong>Diagnóstico rápido</strong>
          <small>Powerups, escudo e score 2x</small>
        </div>
      </div>
    </div>
  </Container>
</section>

<style>
  .hero {
    padding: 72px 0;
  }

  .hero__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 48px;
    align-items: center;
  }

  .hero__copy {
    display: grid;
    gap: var(--space-lg);
  }

  .hero__eyebrow {
    margin: 0;
    color: var(--color-brand);
    font-size: var(--text-sm);
    font-weight: var(--fw-black);
    letter-spacing: 0.16em;
    text-transform: uppercase;
  }

  h1 {
    margin: 0;
    font-size: clamp(2.8rem, 6vw, 4.4rem);
    line-height: var(--leading-tight);
  }

  .hero__text {
    margin: 0;
    color: var(--color-muted);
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

  .preview-card {
    display: grid;
    gap: 4px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    padding: 18px;
    background: var(--color-surface-raise);
  }

  .preview-card span,
  .preview-card small {
    color: var(--color-muted);
  }

  .preview-card strong {
    font-size: var(--text-lg);
  }

  @media (max-width: 900px) {
    .hero__grid {
      grid-template-columns: 1fr;
    }
  }
</style>
