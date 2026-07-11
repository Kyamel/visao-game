<script lang="ts">
	import { page } from '$app/state';
	import { faviconUrl } from '$assets/visao';
	import { locales, localizeHref } from '$lib/paraglide/runtime';
	import { SkipLink } from '$lib/components';
	import '$lib/styles.css';
	import Header from '$lib/views/shell/Header.svelte';
	import Footer from '$lib/views/shell/Footer.svelte';
	let { children } = $props();
</script>

<svelte:head><link rel="icon" href={faviconUrl} type="image/png" /></svelte:head>

<SkipLink />

<Header current={page.url.pathname} />

<main id="main-content">
	{@render children()}
</main>

<Footer />

<div style="display:none">
	{#each locales as locale (locale)}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
		<a href={localizeHref(page.url.pathname, { locale })}>{locale}</a>
	{/each}
</div>
