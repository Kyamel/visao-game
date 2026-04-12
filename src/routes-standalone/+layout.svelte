<script lang="ts">
	import { faviconUrl } from '$lib/assets/visao';
	import '$lib/tokens.css';
	import '$lib/styles.css';
	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={faviconUrl} type="image/png" />
</svelte:head>

{@render children()}
