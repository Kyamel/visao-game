<script lang="ts">
	import { Button } from '$lib/components';
	import Trophy from '@lucide/svelte/icons/trophy';
	import User from '@lucide/svelte/icons/user';
	import { formatScore } from '$lib/client/format';
	import type { SubmitRunResponse } from '@visao/game/types';

	/** Presentational summary shown once a run has been submitted: either the
	 * "still validating" queue state or the final rank badges + navigation. */
	let {
		result,
		leaderboardHref
	}: {
		result: NonNullable<SubmitRunResponse['result']>;
		leaderboardHref: string;
	} = $props();

	const isPendingValidation = $derived(
		result.validationStatus === 'receiving' ||
			result.validationStatus === 'queued' ||
			result.validationStatus === 'processing'
	);

	function queueStatusLabel(status: typeof result.validationStatus) {
		if (status === 'receiving') return 'Sua run ainda está enviando chunks.';
		if (status === 'processing') return 'Validando sua partida...';
		return 'Sua partida entrou na fila de validação.';
	}
</script>

<div class="result-section">
	{#if isPendingValidation}
		<div class="summary-card">
			<p><strong>{queueStatusLabel(result.validationStatus)}</strong></p>
			<p>
				Score enviado:
				<strong>{formatScore(result.score)}</strong>
			</p>
			{#if result.queueDepth > 0}
				<p>
					Na sua frente:
					<strong>{result.queueDepth}</strong>
				</p>
			{/if}
			<p class="meta-copy">
				O leaderboard e o histórico vão mostrar esta run com o ícone de pendente até a validação
				terminar.
			</p>
		</div>
	{:else}
		<div class="result-badges">
			<div class="rank">
				{result.arcadeRank ? `#${result.arcadeRank}` : '—'}
			</div>
			<p class="rank-label">Posicao no arcade</p>
		</div>

		{#if result.leaderboardKind === 'authenticated'}
			<div class="summary-card">
				<p>
					Melhor rankeado:
					<strong>{result.bestRankedScore?.toLocaleString('pt-BR') ?? '—'}</strong>
				</p>
				<p>
					Posicao rankeada:
					<strong>{result.rankedRank ? `#${result.rankedRank}` : '—'}</strong>
				</p>
				<p>
					Posicao institucional:
					<strong>{result.institutionalRank ? `#${result.institutionalRank}` : '—'}</strong>
				</p>
				{#if !result.verified}
					<p class="meta-copy">
						Confirme seu email na sua conta para liberar o selo institucional quando aplicável.
					</p>
				{/if}
			</div>
		{/if}
	{/if}

	<div class="actions">
		<Button href={leaderboardHref} size="xl">
			<Trophy size={18} aria-hidden="true" />
			Ver leaderboard
		</Button>
		{#if result.playerId}
			<Button href="/me" variant="secondary">
				<User size={18} aria-hidden="true" />
				Meu perfil
			</Button>
		{/if}
	</div>
</div>

<style>
	.result-section,
	.summary-card {
		display: grid;
		gap: 10px;
	}

	.summary-card p {
		margin: 0;
	}

	.summary-card {
		padding: 12px;
		border-radius: 14px;
		background: var(--color-white-alpha-4);
	}

	.meta-copy,
	.rank-label {
		margin: 0;
		color: rgba(244, 239, 229, 0.72);
	}

	.actions {
		display: grid;
		grid-template-columns: 1fr;
		gap: 8px;
	}

	.actions > :global(*) {
		width: 100%;
		min-width: 0;
	}

	.rank {
		font-size: 1.7rem;
		font-weight: 900;
	}

	@media (max-width: 480px) {
		.summary-card {
			padding: 10px;
		}

		.rank {
			font-size: 1.45rem;
		}
	}
</style>
