<script lang="ts">
	let {
		stats
	}: {
		stats: { value: string; label: string }[];
	} = $props();
</script>

<div class="stat-grid">
	{#each stats as s (s.label)}
		<div class="stat-card">
			<span class="stat-value">{s.value}</span>
			<span class="stat-label">{s.label}</span>
		</div>
	{/each}
</div>

<style>
	.stat-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(136px, 1fr));
		gap: var(--space-sm);
		margin-top: var(--space-sm);
	}
	.stat-card {
		background: var(--color-white-alpha-6);
		border: 1px solid var(--color-white-alpha-8);
		border-radius: var(--radius-sm);
		padding: var(--space-sm) var(--space-md);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 92px;
		min-width: 88px;
		text-align: center;
	}
	.stat-value {
		font-size: var(--text-xl);
		font-weight: var(--fw-black);
		color: var(--color-brand);
		font-variant-numeric: tabular-nums;
		line-height: 1.1;
	}
	.stat-label {
		font-size: var(--text-xs);
		color: var(--color-muted);
		margin-top: var(--space-xs);
		line-height: 1.25;
	}
</style>
