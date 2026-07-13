<script lang="ts">
	import { Button, ShareButton } from '$lib/components';
	import Trophy from '@lucide/svelte/icons/trophy';
	import { onDestroy, onMount } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { COURSE_LABELS } from '$lib/constants';
	import { fetchAuthSession } from '$lib/client/auth';
	import { savePendingAuthRun } from '$lib/client/pending-auth-run';
	import { submitRun, SubmitRunHttpError } from '../../../game/api/runClient';
	import type { GameOverData, SubmitRunResponse } from '../../../game/types';
	import type { AuthPlayer } from '$lib/types';
	import { formatScore } from '$lib/client/format';
	import { RunRejectionReason } from '$lib/types';
	import ghostIconUrl from '../../../game/assets/sprites/animations/ghost/ghost_0.svg?url';

	let {
		data,
		isPersonalBest,
		onrestart
	}: {
		data: GameOverData;
		isPersonalBest: boolean;
		onrestart: () => void;
	} = $props();

	function loadStoredPlayer(): { name: string } {
		try {
			const stored = localStorage.getItem('vj_last_player');
			if (stored) {
				const parsed = JSON.parse(stored) as { name?: string };
				return {
					name: parsed.name ?? ''
				};
			}
		} catch (err) {
			console.warn('Não foi possível ler dados locais do jogador.', err);
		}

		return {
			name: ''
		};
	}

	const storedPlayer = loadStoredPlayer();

	let authPlayer = $state<AuthPlayer | null>(null);
	let authLoading = $state(true);
	let playerName = $state(storedPlayer.name);
	let formError = $state('');
	let saveError = $state('');
	let saveErrorRetryable = $state(false);
	let isSaving = $state(false);
	let submitResult = $state<SubmitRunResponse['result'] | null>(null);
	let statusPollTimer: ReturnType<typeof setTimeout> | null = null;

	let isInvalidRun = $derived(data.invalidRun === true);
	let isPendingValidation = $derived(
		submitResult?.validationStatus === 'receiving' ||
			submitResult?.validationStatus === 'queued' ||
			submitResult?.validationStatus === 'processing'
	);

	function ghostBonusCount(): number {
		return data.ghostBonusCount ?? Math.floor((data.ghostBonus ?? 0) / 10000);
	}

	function ghostBonusScore(): number {
		return ghostBonusCount() * 10000;
	}

	function ghostBonusIcons(): number[] {
		return Array.from({ length: ghostBonusCount() }, (_, index) => index);
	}

	onMount(() => {
		void fetchAuthSession()
			.then(async (session) => {
				authPlayer = session.player;
				if (session.player) {
					localStorage.setItem('vj_player_id', session.player.id);
					if (!isInvalidRun && !submitResult && !isSaving) {
						await handleSubmit(session.player);
					}
				}
			})
			.catch((err) => {
				console.warn('Não foi possível carregar a sessão atual.', err);
			})
			.finally(() => {
				authLoading = false;
			});
	});

	onDestroy(() => {
		if (statusPollTimer) {
			clearTimeout(statusPollTimer);
			statusPollTimer = null;
		}
	});

	function rejectReasonLabel(reason: string | undefined): string {
		switch (reason) {
			case RunRejectionReason.Abandoned:
				return 'Partida expirou por inatividade.';
			case RunRejectionReason.RunExpired:
				return 'Partida expirou (iniciada há mais de 2 horas).';
			case RunRejectionReason.DurationTooLong:
				return 'Duração da partida acima do limite.';
			case RunRejectionReason.InvalidChunkSimulation:
				return 'Simulação de inputs inválida.';
			case RunRejectionReason.ChunkFinalTickMismatch:
				return 'Inconsistência nos dados da partida.';
			case RunRejectionReason.RunEndedBeforeFinalSubmit:
				return 'Partida terminou antes do envio final.';
			case RunRejectionReason.UnsupportedEngineVersion:
				return 'Versão do jogo não suportada.';
			case RunRejectionReason.MissingPrevalidatedInputs:
				return 'Inputs incompletos para validação.';
			case RunRejectionReason.RunFinalizeFailed:
				return 'Falha ao finalizar a partida no servidor.';
			case RunRejectionReason.NoInputs:
				return 'Nenhum input registrado na partida.';
			case RunRejectionReason.RunRejected:
				return 'Partida rejeitada pelo servidor.';
			default:
				return 'Score não aceito pelo servidor.';
		}
	}

	function queueStatusLabel(
		status: 'receiving' | 'queued' | 'processing' | 'validated' | undefined
	) {
		if (status === 'receiving') return 'Sua run ainda está enviando chunks.';
		if (status === 'processing') return 'Validando sua partida...';
		return 'Sua partida entrou na fila de validação.';
	}

	function scheduleStatusPoll(runId: string, delayMs = 2200) {
		if (statusPollTimer) {
			clearTimeout(statusPollTimer);
		}

		statusPollTimer = setTimeout(() => {
			void refreshRunStatus(runId);
		}, delayMs);
	}

	async function fetchRanks(runId: string) {
		try {
			const response = await fetch(`/api/run/${runId}/ranks`);
			if (!response.ok) return;
			const data = (await response.json()) as {
				ready: boolean;
				arcadeRank: number | null;
				rankedRank: number | null;
				institutionalRank: number | null;
				bestRankedScore: number | null;
				verified: boolean;
			};
			if (!data.ready || !submitResult) return;
			submitResult = {
				...submitResult,
				arcadeRank: data.arcadeRank,
				rankedRank: data.rankedRank,
				institutionalRank: data.institutionalRank,
				bestRankedScore: data.bestRankedScore,
				verified: data.verified
			};
		} catch (err) {
			console.warn('Não foi possível carregar os ranks.', err);
		}
	}

	async function refreshRunStatus(runId: string) {
		try {
			const response = await fetch(`/api/run/${runId}/status`);
			const result = (await response.json()) as SubmitRunResponse;

			if (!response.ok || !result.success || !result.result) {
				saveError = rejectReasonLabel(result.reason);
				return;
			}

			submitResult = result.result;
			if (submitResult.validationStatus !== 'validated') {
				scheduleStatusPoll(runId, 2500);
			} else {
				void fetchRanks(runId);
			}
		} catch (error) {
			console.warn('Não foi possível consultar o status da validação.', error);
			scheduleStatusPoll(runId, 4000);
		}
	}

	async function handleSubmit(playerOverride: AuthPlayer | null = authPlayer) {
		formError = '';
		saveError = '';
		saveErrorRetryable = false;

		if (!playerOverride) {
			const name = playerName.trim();

			if (!name) {
				formError = 'Digite seu nome.';
				return;
			}

			localStorage.setItem('vj_last_player', JSON.stringify({ name }));
		}

		isSaving = true;

		try {
			const result = await submitRun({
				runId: data.runId,
				submitToken: data.submitToken,
				finalTick: data.finalTick,
				inputs: data.inputs,
				anonymousProfile: playerOverride
					? null
					: {
							name: playerName.trim()
						},
				clientSummary: {
					score: data.score,
					durationMs: data.duration * 1000,
					reason: data.endReason
				}
			});

			if (!result.success || !result.result) {
				saveError = rejectReasonLabel(result.reason);
				saveErrorRetryable = false;
				return;
			}

			submitResult = result.result;
			if (result.result.playerId) {
				localStorage.setItem('vj_player_id', result.result.playerId);
			}
			if (result.result.validationStatus !== 'validated') {
				scheduleStatusPoll(result.result.runId);
			} else {
				void fetchRanks(result.result.runId);
			}
		} catch (error) {
			if (error instanceof SubmitRunHttpError && error.status === 503) {
				saveError =
					'O servidor demorou demais para processar sua partida (503). Clique em "Tentar de novo" para reenviar.';
			} else {
				saveError =
					error instanceof Error ? error.message : 'Falha inesperada ao conectar com o servidor.';
			}
			saveErrorRetryable = true;

			if (error instanceof SubmitRunHttpError) {
				void fetch('/api/bug/submit-error', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({
						runId: data.runId,
						status: error.status,
						responseHeaders: error.responseHeaders,
						payload: {
							runId: data.runId,
							submitToken: data.submitToken,
							finalTick: data.finalTick,
							inputs: data.inputs,
							clientSummary: {
								score: data.score,
								durationMs: data.duration * 1000,
								reason: data.endReason
							}
						}
					})
				}).catch(() => {});
			}
		} finally {
			isSaving = false;
		}
	}

	async function goToAuth(path: '/login' | '/signup' = '/login') {
		saveError = '';
		formError = '';

		if (!playerName.trim()) {
			formError = 'Digite seu nome.';
			return;
		}

		localStorage.setItem('vj_last_player', JSON.stringify({ name: playerName.trim() }));
		savePendingAuthRun(data);
		location.assign(path);
	}

	let shareText = $derived(
		authPlayer?.username
			? `${authPlayer.username} fez ${formatScore(data.score)} pts no Visão Game Challenge!`
			: playerName.trim()
				? `${playerName.trim()} fez ${formatScore(data.score)} pts no Visão Game Challenge!`
				: `Fiz ${formatScore(data.score)} pts no Visão Game Challenge!`
	);

	const LEADERBOARD_PER_PAGE = 50;

	let leaderboardHref = $derived.by(() => {
		const r = submitResult;
		if (!r) return '/leaderboard';

		let targetMode: string;
		let targetRank: number | null;

		if (r.leaderboardKind === 'authenticated') {
			if (r.institutionalRank) {
				targetMode = 'institutional';
				targetRank = r.institutionalRank;
			} else {
				targetMode = 'ranked';
				targetRank = r.rankedRank;
			}
		} else {
			targetMode = 'arcade';
			targetRank = r.arcadeRank;
		}

		const params = new SvelteURLSearchParams({ mode: targetMode });
		if (r.validationStatus === 'validated' && targetRank && targetRank > LEADERBOARD_PER_PAGE) {
			params.set('page', String(Math.ceil(targetRank / LEADERBOARD_PER_PAGE)));
		}
		return '/leaderboard?' + params;
	});
</script>

<div class="overlay">
	<div class="card">
		<p class="eyebrow">Fim da run</p>
		<div class="score-row">
			<div class="score">{formatScore(data.score)}</div>
			{#if submitResult?.validationStatus === 'validated'}
				<ShareButton runId={data.runId} score={data.score} iconOnly direction="down" {shareText} />
			{/if}
		</div>
		{#if submitResult?.validationStatus === 'validated'}
			<div class="share-copy">{shareText}</div>
		{/if}
		<p class="meta">Pontos · {data.duration}s</p>

		{#if ghostBonusCount() > 0}
			<div class="ghost-bonus">
				<div class="ghost-bonus-label">Ghosts Capturados:</div>
				<div class="ghost-bonus-icons">
					{#each ghostBonusIcons() as index (index)}
						<img class="ghost-icon" src={ghostIconUrl} alt="" aria-hidden="true" />
					{/each}
				</div>
				<div class="ghost-bonus-score">+{formatScore(ghostBonusScore())}</div>
			</div>
		{/if}

		{#if isPersonalBest}
			<div class="badge"><Trophy size={15} aria-hidden="true" /> Novo recorde pessoal</div>
		{/if}

		<hr />

		{#if isInvalidRun}
			<div class="form-section">
				<p class="section-title">Run inválida</p>
				<p class="error">Debugger ativo, score não será enviado ao leaderboard.</p>
			</div>
		{:else if !submitResult}
			<div class="form-section">
				{#if authLoading}
					<p class="meta-copy">Verificando sessao…</p>
				{:else if authPlayer}
					<div class="account-box">
						<strong>{authPlayer.username}</strong>
						<p>{COURSE_LABELS[authPlayer.course] ?? authPlayer.course}</p>
						<p class="meta-copy">
							Esta run será salva automaticamente no arcade e também no leaderboard rankeado.
						</p>
					</div>
				{:else}
					<div class="anonymous-fields">
						<label>
							<span>Nome da run</span>
							<input
								type="text"
								maxlength="24"
								placeholder="Seu nome"
								bind:value={playerName}
								onkeydown={(event) => event.key === 'Enter' && void handleSubmit()}
							/>
						</label>

						<div class="anonymous-copy">
							<p>Sem login, seu score entra apenas no leaderboard arcade como uma run anônima.</p>
							<div class="anonymous-actions">
								<Button variant="secondary" onclick={() => void goToAuth('/login')}>Entrar</Button>
								<Button variant="ghost" onclick={() => void goToAuth('/signup')}>Criar conta</Button
								>
							</div>
						</div>
					</div>
				{/if}

				{#if formError}
					<p class="error">{formError}</p>
				{/if}

				{#if saveError}
					<p class="error">{saveError}</p>
				{/if}

				{#if !authPlayer}
					<Button size="xl" onclick={() => void handleSubmit()} disabled={isSaving || authLoading}>
						{isSaving ? 'Salvando score...' : saveError ? 'Tentar de novo' : 'Salvar score'}
					</Button>
				{:else if saveErrorRetryable}
					<Button
						size="xl"
						variant="secondary"
						onclick={() => void handleSubmit()}
						disabled={isSaving}
					>
						{isSaving ? 'Reenviando...' : 'Tentar de novo'}
					</Button>
				{:else if !saveError}
					<p class="meta-copy autosave-status">
						{isSaving
							? 'Salvando score automaticamente...'
							: 'Aguardando confirmacao do servidor...'}
					</p>
				{/if}
			</div>
		{:else}
			<div class="result-section">
				{#if isPendingValidation}
					<div class="summary-card">
						<p><strong>{queueStatusLabel(submitResult.validationStatus)}</strong></p>
						<p>
							Score enviado:
							<strong>{formatScore(submitResult.score)}</strong>
						</p>
						{#if submitResult.queueDepth > 0}
							<p>
								Na sua frente:
								<strong>{submitResult.queueDepth}</strong>
							</p>
						{/if}
						<p class="meta-copy">
							O leaderboard e o histórico vão mostrar esta run com o ícone de pendente até a
							validação terminar.
						</p>
					</div>
				{:else}
					<div class="result-badges">
						<div class="rank">
							{submitResult.arcadeRank ? `#${submitResult.arcadeRank}` : '—'}
						</div>
						<p class="rank-label">Posicao no arcade</p>
					</div>

					{#if submitResult.leaderboardKind === 'authenticated'}
						<div class="summary-card">
							<p>
								Melhor rankeado:
								<strong>{submitResult.bestRankedScore?.toLocaleString('pt-BR') ?? '—'}</strong>
							</p>
							<p>
								Posicao rankeada:
								<strong>{submitResult.rankedRank ? `#${submitResult.rankedRank}` : '—'}</strong>
							</p>
							<p>
								Posicao institucional:
								<strong
									>{submitResult.institutionalRank
										? `#${submitResult.institutionalRank}`
										: '—'}</strong
								>
							</p>
							{#if !submitResult.verified}
								<p class="meta-copy">
									Confirme seu email na sua conta para liberar o selo institucional quando
									aplicável.
								</p>
							{/if}
						</div>
					{/if}
				{/if}

				<div class="actions">
					<Button href={leaderboardHref} size="xl">Ver leaderboard</Button>
					{#if submitResult.playerId}
						<Button href="/me" variant="secondary">Minha conta</Button>
					{/if}
				</div>
			</div>
		{/if}

		<button class="restart-button" onclick={onrestart}>Jogar de novo</button>
	</div>
</div>

<style>
	.overlay {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: color-mix(in srgb, #040b14 78%, transparent);
		padding: 16px;
	}

	.card {
		width: min(100%, 430px);
		display: grid;
		gap: 12px;
		padding: 18px;
		border-radius: 20px;
		background: #0b1524;
		color: #f4efe5;
		border: 1px solid var(--color-white-alpha-8);
		box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
		max-height: min(100%, 720px);
		overflow: auto;
	}

	.eyebrow,
	.meta,
	.meta-copy,
	.rank-label,
	.anonymous-copy p {
		margin: 0;
		color: rgba(244, 239, 229, 0.72);
	}

	.eyebrow {
		text-transform: uppercase;
		letter-spacing: 0.12em;
		font-size: 0.72rem;
	}

	.score-row {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.score {
		font-size: clamp(2.2rem, 7vw, 3.8rem);
		line-height: 1;
		font-weight: 900;
		flex: 1;
	}

	.badge {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		width: fit-content;
		padding: 6px 10px;
		border-radius: 999px;
		background: rgba(255, 201, 71, 0.16);
		color: #ffd36a;
		font-weight: 700;
		font-size: 0.92rem;
	}

	.form-section,
	.result-section,
	.summary-card {
		display: grid;
		gap: 10px;
	}

	.section-title,
	.summary-card p {
		margin: 0;
	}

	.account-box,
	.anonymous-fields,
	.anonymous-copy,
	.summary-card {
		display: grid;
		gap: 6px;
		padding: 12px;
		border-radius: 14px;
		background: var(--color-white-alpha-4);
	}

	.anonymous-copy {
		background: linear-gradient(180deg, rgba(255, 154, 60, 0.16), rgba(255, 154, 60, 0.08));
		border: 1px solid rgba(255, 166, 77, 0.28);
	}

	.anonymous-copy p {
		color: #ffbf80;
	}

	.anonymous-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.account-box p {
		margin: 0;
	}

	label {
		display: grid;
		gap: 4px;
	}

	input {
		min-height: 42px;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.12);
		background: var(--color-white-alpha-6);
		color: inherit;
		padding: 0 12px;
	}

	.error {
		margin: 0;
		color: #ff8f8f;
	}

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

	.actions {
		display: flex;
		gap: 8px;
	}

	.actions > :global(*) {
		flex: 1;
	}

	.rank {
		font-size: 1.7rem;
		font-weight: 900;
	}

	.restart-button {
		width: 100%;
		min-height: 50px;
		border: 1px solid rgba(168, 109, 255, 0.34);
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(179, 126, 255, 0.96), rgba(124, 77, 255, 0.96));
		color: #150724;
		font-size: 0.95rem;
		font-weight: 900;
		letter-spacing: 0.01em;
		cursor: pointer;
		box-shadow:
			0 14px 28px rgba(124, 77, 255, 0.24),
			inset 0 1px 0 rgba(240, 229, 255, 0.35);
		transition:
			transform 120ms ease,
			box-shadow 120ms ease,
			filter 120ms ease;
	}

	.restart-button:hover {
		filter: brightness(1.03);
		transform: translateY(-1px);
		box-shadow:
			0 18px 34px rgba(124, 77, 255, 0.3),
			inset 0 1px 0 rgba(240, 229, 255, 0.4);
	}

	.restart-button:active {
		transform: translateY(0);
	}

	.autosave-status {
		text-align: center;
		font-weight: 700;
	}

	@media (max-width: 480px) {
		.overlay {
			padding: 10px;
		}

		.card {
			gap: 10px;
			padding: 14px;
			border-radius: 18px;
			max-height: min(100%, 640px);
		}

		.score {
			font-size: clamp(1.9rem, 10vw, 3rem);
		}

		.account-box,
		.anonymous-fields,
		.anonymous-copy,
		.summary-card {
			padding: 10px;
		}

		.rank {
			font-size: 1.45rem;
		}

		.restart-button {
			min-height: 46px;
			font-size: 0.9rem;
		}
	}
</style>
