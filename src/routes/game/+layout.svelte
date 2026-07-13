<script lang="ts">
	import { faviconUrl } from '$assets/visao';
	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={faviconUrl} type="image/png" />
</svelte:head>

{@render children()}
