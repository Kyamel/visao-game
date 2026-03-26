<script lang="ts">
  import './layout.css';
  import '$lib/styles.css';
  import PageSection from '$lib/components/PageSection.svelte';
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

  <Footer />
</PageSection>
