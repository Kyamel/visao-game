<script lang="ts">
	import { page } from '$app/state';
	import { faviconUrl } from '$lib/assets/visao';
	import { locales, localizeHref } from '$lib/paraglide/runtime';
	import '$lib/styles.css';
	import Header from '$lib/components/layout/Header.svelte';
	import Footer from '$lib/components/layout/Footer.svelte';
	let { children } = $props();
</script>

<svelte:head><link rel="icon" href={faviconUrl} type="image/png" /></svelte:head>

<Header current={page.url.pathname} />

{@render children()}

<Footer />

<div style="display:none">
	{#each locales as locale (locale)}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
		<a href={localizeHref(page.url.pathname, { locale })}>{locale}</a>
	{/each}
</div>
