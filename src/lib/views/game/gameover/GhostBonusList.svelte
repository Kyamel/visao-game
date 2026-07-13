<script lang="ts">
	import { formatScore } from '$lib/client/format';
	import ghostIconUrl from '../../../../game/assets/sprites/animations/ghost/ghost_0.svg?url';

	/** Ghost capture bonus summary. Renders one ghost icon per captured ghost
	 * and the total bonus. Self-contained: the caller only passes the count. */
	let { count, perGhost = 10000 }: { count: number; perGhost?: number } = $props();

	const icons = $derived(Array.from({ length: count }, (_, index) => index));
	const total = $derived(count * perGhost);
</script>

<div class="ghost-bonus">
	<div class="ghost-bonus-label">Ghosts Capturados:</div>
	<div class="ghost-bonus-icons">
		{#each icons as index (index)}
			<img class="ghost-icon" src={ghostIconUrl} alt="" aria-hidden="true" />
		{/each}
	</div>
	<div class="ghost-bonus-score">+{formatScore(total)}</div>
</div>

<style>
	.ghost-bonus {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 16px;
		border-radius: 16px;
		background: var(--color-white-alpha-4);
		border: 1px solid var(--color-white-alpha-8);
	}

	.ghost-bonus-label {
		font-size: 0.85rem;
		color: rgba(244, 239, 229, 0.72);
		text-transform: uppercase;
		letter-spacing: 0.1em;
		white-space: nowrap;
	}

	.ghost-bonus-icons {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.ghost-icon {
		display: inline-block;
		width: 24px;
		height: 24px;
	}

	.ghost-bonus-score {
		font-size: 1rem;
		font-weight: 700;
		color: #ffd36a;
		margin-left: auto;
	}
</style>
