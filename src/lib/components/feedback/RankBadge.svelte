<script lang="ts">
	/**
	 * A ranking position pill. The medal tier (gold/silver/bronze/top-10) is
	 * derived from the rank, so callers just pass the number. `pending` shows a
	 * placeholder for runs still being validated.
	 */
	let { rank = null, pending = false }: { rank?: number | null; pending?: boolean } = $props();

	const tier = $derived.by(() => {
		if (pending) return 'pending';
		if (rank === 1) return 'gold';
		if (rank === 2) return 'silver';
		if (rank === 3) return 'bronze';
		if (rank !== null && rank >= 4 && rank <= 10) return 'top10';
		return 'base';
	});
</script>

<span class="rank-badge rank-badge--{tier}">{pending ? '…' : (rank ?? '—')}</span>

<style>
	.rank-badge {
		min-width: 34px;
		height: 34px;
		border-radius: var(--radius-full);
		background: var(--color-brand-light);
		color: var(--color-brand-dark);
		display: inline-grid;
		place-items: center;
		font-weight: var(--fw-900);
	}

	.rank-badge--gold {
		background: linear-gradient(135deg, #eab308, #a16207);
		color: var(--color-brand-dark);
	}
	.rank-badge--silver {
		background: linear-gradient(135deg, #64748b, #1e293b);
		color: var(--color-brand-dark);
	}
	.rank-badge--bronze {
		background: linear-gradient(135deg, #cd7f32, #6b2100);
		color: var(--color-brand-dark);
	}
	.rank-badge--top10 {
		background: linear-gradient(180deg, #7c4dff, #3b0764);
		color: var(--color-brand-dark);
	}
	.rank-badge--pending {
		background: color-mix(in srgb, var(--color-warning, #f59e0b) 16%, white);
		color: #8a5a00;
	}
</style>
