<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * The "nothing here / you need to sign in" block: a message and an optional
	 * action. Replaces the repeated `.empty-state` / auth-required markup.
	 */
	let { message, action } = $props<{
		message: string;
		/** Optional call to action (a Button, a link…). */
		action?: Snippet;
	}>();
</script>

<div class="empty-state">
	<p class="empty-state__message">{message}</p>
	{#if action}
		<div class="empty-state__action">{@render action()}</div>
	{/if}
</div>

<style>
	.empty-state {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		align-items: start;
	}

	.empty-state__message {
		margin: 0;
		color: var(--color-text);
	}
</style>
