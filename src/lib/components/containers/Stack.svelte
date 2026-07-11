<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A flex gap layout. Replaces the many one-off `display: grid/flex; gap`
	 * blocks in pages (`.form`, `.auth-grid`, `.actions`, `.inline-links`). Rows
	 * wrap by default so button/link groups reflow on narrow screens.
	 */
	let {
		direction = 'column',
		gap = 'md',
		wrap = direction === 'row',
		align = 'stretch',
		children
	} = $props<{
		direction?: 'column' | 'row';
		gap?: 'xs' | 'sm' | 'md' | 'lg';
		wrap?: boolean;
		align?: 'start' | 'center' | 'stretch';
		children: Snippet;
	}>();
</script>

<div
	class="stack"
	style:flex-direction={direction}
	style:flex-wrap={wrap ? 'wrap' : 'nowrap'}
	style:align-items={align}
	style:gap="var(--space-{gap})"
>
	{@render children()}
</div>

<style>
	.stack {
		display: flex;
	}
</style>
