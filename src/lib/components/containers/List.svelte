<script lang="ts">
	import type { Snippet } from 'svelte';

	/** An unstyled `<ul>` with a gap — the surface for `ListItem`s. */
	let { gap = 'sm', children } = $props<{ gap?: 'xs' | 'sm' | 'md'; children: Snippet }>();
</script>

<ul class="list" style:gap="var(--space-{gap})">
	{@render children()}
</ul>

<style>
	.list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
	}
</style>
