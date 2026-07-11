<script lang="ts">
	import { PageSection, SectionHeading } from '$lib/components';
	import '$lib/styles.css';
	import Footer from '$lib/views/shell/Footer.svelte';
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
