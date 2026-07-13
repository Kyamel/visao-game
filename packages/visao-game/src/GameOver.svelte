<script lang="ts">
	import Trophy from '@lucide/svelte/icons/trophy';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import type { GameOverData } from './types';

	let {
		data,
		isPersonalBest,
		onrestart
	}: {
		data: GameOverData;
		isPersonalBest: boolean;
		onrestart: () => void;
	} = $props();

	function formatScore(score: number) {
		return score.toLocaleString('pt-BR');
	}
</script>

<div class="overlay">
	<div class="card">
		<p class="eyebrow">Fim da run</p>
		<div class="score">{formatScore(data.score)}</div>
		<p class="meta">Pontos · {data.duration}s</p>

		{#if isPersonalBest}
			<div class="badge"><Trophy size={15} aria-hidden="true" /> Novo recorde pessoal!</div>
			<p class="best-hint">Salvo no navegador.</p>
		{/if}

		<hr />

		<button class="restart-btn" type="button" onclick={onrestart}>
			<RotateCcw size={20} aria-hidden="true" />
			Jogar de novo
		</button>
	</div>
</div>

<style>
	.overlay {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: clamp(20px, 4vh, 40px) clamp(14px, 3vw, 24px);
		background: rgba(4, 10, 20, 0.58);
		backdrop-filter: blur(3px);
		z-index: 15;
	}

	.card {
		width: min(100%, 400px);
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 28px 24px;
		border-radius: 24px;
		border: 1px solid var(--color-border);
		background: linear-gradient(180deg, rgba(8, 15, 26, 0.98), rgba(6, 12, 22, 0.98));
		box-shadow:
			0 24px 48px rgba(0, 0, 0, 0.45),
			inset 0 1px 0 var(--color-white-alpha-4);
	}

	.eyebrow {
		margin: 0;
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--color-brand);
	}

	.score {
		font-size: clamp(2.75rem, 7vw, 4rem);
		line-height: 0.95;
		font-weight: 900;
		color: var(--color-brand-dark);
	}

	.meta {
		margin: 0;
		margin-top: -4px;
		font-size: 0.95rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-on-dark-muted);
	}

	.badge {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		align-self: flex-start;
		padding: 7px 14px;
		border-radius: 999px;
		border: 1px solid var(--color-brand-alpha-30);
		background: var(--color-brand-alpha-12);
		color: var(--color-brand-dark);
		font-size: 0.85rem;
		font-weight: 700;
	}

	.best-hint {
		margin: -4px 0 0;
		font-size: 0.78rem;
		color: var(--color-on-dark-muted);
	}

	hr {
		width: 100%;
		margin: 2px 0;
		border: none;
		border-top: 1px solid var(--color-border);
	}

	.restart-btn {
		min-height: 48px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 12px 18px;
		border: 0;
		border-radius: 8px;
		background: var(--color-brand);
		color: #07100b;
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		transition:
			transform 0.15s ease,
			background 0.15s ease;
	}

	.restart-btn:hover {
		background: var(--color-brand-dark);
		transform: translateY(-1px);
	}

	.restart-btn:focus-visible {
		outline: 3px solid var(--color-brand-alpha-30);
		outline-offset: 2px;
	}
</style>
