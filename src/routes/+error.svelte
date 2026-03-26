<script lang="ts">
  import './layout.css';
  import '$lib/styles.css';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
	import Footer from '$lib/components/Footer.svelte';
</script>

<svelte:head>
  <title>Página não encontrada — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Ops"
    title="Tá perdido, irmão?"
    description="Essa página não existe. Aqui alguns links úteis:"
  />

  <Panel>
    <div class="link-grid">
      <Button href="/">Campanha</Button>
      <Button href="/play" variant="primary">Jogar</Button>
      <Button href="/leaderboard" variant="secondary">Leaderboard</Button>
      <Button href="/me" variant="ghost">Meu perfil</Button>
      <Button href="/offline" variant="ghost">Jogar offline</Button>
    </div>
  </Panel>

  <Footer />
</PageSection>

<style>
  .link-grid {
    display: grid;
    gap: var(--space-sm);
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  }
</style>
