<script lang="ts">
  import './layout.css';
  import '$lib/styles.css';
  import PageSection from '$lib/components/layout/PageSection.svelte';
  import SectionHeading from '$lib/components/layout/SectionHeading.svelte';
	import Footer from '$lib/components/layout/Footer.svelte';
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

  <Footer />
</PageSection>
