<script lang="ts">
	import { PageSection, Panel, SectionHeading, StatusMessage } from '$lib/components';
	import { onMount } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import Gamepad2 from '@lucide/svelte/icons/gamepad-2';
	import Landmark from '@lucide/svelte/icons/landmark';
	import Medal from '@lucide/svelte/icons/medal';
	import LeaderboardTable from '$lib/views/data/LeaderboardTable.svelte';
	import { COURSE_LABELS, COURSES } from '$lib/constants';
	import type { Course } from '$lib/constants';
	import type { LeaderboardMode, LeaderboardResponse, TableRow } from '$lib/types';
	import { rpc } from '$lib/client/rpc';

	let mode = $state<LeaderboardMode>('arcade');
	let version = $state('');
	let course = $state<Course | ''>('');
	let loading = $state(true);
	let errorMsg = $state('');
	let rows = $state<TableRow[]>([]);
	let pendingRows = $state<TableRow[]>([]);
	let total = $state(0);
	let page = $state(1);
	let availableVersions = $state<string[]>([]);
	const allVersionsValue = '';
	const perPage = 50;
	let latestRequestId = 0;

	const VALID_MODES: LeaderboardMode[] = ['arcade', 'ranked', 'institutional'];

	function toCourse(value: string | null): Course | '' {
		return COURSES.includes(value as Course) ? (value as Course) : '';
	}

	function readUrlParams() {
		const params = new SvelteURLSearchParams(window.location.search);
		const modeParam = params.get('mode') as LeaderboardMode;
		if (modeParam && VALID_MODES.includes(modeParam)) mode = modeParam;
		const pageParam = parseInt(params.get('page') ?? '1', 10);
		if (pageParam > 0) page = pageParam;
		const versionParam = params.get('version');
		if (versionParam) version = versionParam;
		const courseParam = params.get('course');
		course = toCourse(courseParam);
	}

	function syncUrl() {
		const params = new SvelteURLSearchParams({ mode });
		if (page > 1) params.set('page', String(page));
		if (version) params.set('version', version);
		if (course) params.set('course', course);
		history.replaceState({}, '', '?' + params.toString());
	}

	async function load() {
		const requestId = ++latestRequestId;
		loading = true;
		errorMsg = '';

		try {
			const data: LeaderboardResponse = await rpc.listLeaderboard({
				query: {
					mode,
					page,
					version: version || undefined,
					course: mode === 'institutional' && course ? course : undefined
				}
			});
			if (requestId !== latestRequestId) {
				return;
			}

			availableVersions = data.availableVersions;
			total = data.total;
			rows = data.entries.map((entry) => ({
				rank: entry.rank,
				playerId: entry.playerId,
				playerName: entry.name,
				course: COURSE_LABELS[entry.course as keyof typeof COURSE_LABELS] ?? entry.course,
				score: entry.score,
				verified: entry.verified,
				institutional: entry.institutional,
				runId: entry.runId,
				engineVersion: entry.engineVersion,
				leaderboardVersion: entry.leaderboardVersion,
				leaderboardKind: entry.leaderboardKind,
				validationStatus: entry.validationStatus,
				isPlaying: entry.isPlaying
			}));
			pendingRows = data.pendingEntries.map((entry) => ({
				rank: entry.rank,
				playerId: entry.playerId,
				playerName: entry.name,
				course: COURSE_LABELS[entry.course as keyof typeof COURSE_LABELS] ?? entry.course,
				score: entry.score,
				verified: entry.verified,
				institutional: entry.institutional,
				runId: entry.runId,
				engineVersion: entry.engineVersion,
				leaderboardVersion: entry.leaderboardVersion,
				leaderboardKind: entry.leaderboardKind,
				validationStatus: entry.validationStatus,
				isPlaying: entry.isPlaying
			}));
		} catch (err) {
			if (requestId === latestRequestId) {
				errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
				pendingRows = [];
			}
		} finally {
			if (requestId === latestRequestId) {
				loading = false;
			}
		}
	}

	function setMode(nextMode: LeaderboardMode) {
		mode = nextMode;
		page = 1;
		if (nextMode !== 'institutional') course = '';
		syncUrl();
		void load();
	}

	function handlePageChange(nextPage: number) {
		page = nextPage;
		syncUrl();
		void load();
	}

	function handleVersionChange(nextVersion: string) {
		version = nextVersion;
		page = 1;
		syncUrl();
		void load();
	}

	function handleCourseChange(nextCourse: string) {
		course = toCourse(nextCourse);
		page = 1;
		syncUrl();
		void load();
	}

	onMount(() => {
		readUrlParams();
		void load();
	});
</script>

<svelte:head>
	<title>Leaderboard — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Ranking da campanha"
		title="Leaderboards"
		description="Arcade com runs anônimas, rankeado por conta autenticada e institucional para contas verificadas da UFOP."
	/>

	<Panel>
		<div class="filters">
			<div class="btn-group">
				<button class:active={mode === 'arcade'} onclick={() => setMode('arcade')}>
					<Gamepad2 size={16} aria-hidden="true" />
					Arcade
				</button>
				<button class:active={mode === 'ranked'} onclick={() => setMode('ranked')}>
					<Medal size={16} aria-hidden="true" />
					Rankeada
				</button>
				<button class:active={mode === 'institutional'} onclick={() => setMode('institutional')}>
					<Landmark size={16} aria-hidden="true" />
					Institucional
				</button>
			</div>

			{#if mode === 'institutional'}
				<label class="field">
					<span>Curso</span>
					<select
						bind:value={course}
						onchange={(event) =>
							handleCourseChange((event.currentTarget as HTMLSelectElement).value)}
					>
						<option value={allVersionsValue}>Todos</option>
						{#each COURSES as item (item)}
							<option value={item}>{COURSE_LABELS[item]}</option>
						{/each}
					</select>
				</label>
			{/if}

			<label class="field">
				<span>Versão</span>
				<select
					bind:value={version}
					onchange={(event) =>
						handleVersionChange((event.currentTarget as HTMLSelectElement).value)}
				>
					<option value={allVersionsValue}>Todos</option>
					{#each availableVersions as item (item)}
						<option value={item}>{item}</option>
					{/each}
				</select>
			</label>
		</div>
	</Panel>

	{#if loading}
		<Panel><StatusMessage>Carregando leaderboard…</StatusMessage></Panel>
	{:else if errorMsg}
		<Panel variant="error"><StatusMessage variant="danger">{errorMsg}</StatusMessage></Panel>
	{:else}
		<LeaderboardTable
			{rows}
			{pendingRows}
			{total}
			{page}
			{perPage}
			onPageChange={handlePageChange}
			title={mode === 'arcade'
				? version
					? `Placares gerais (${version})`
					: 'Placares gerais'
				: mode === 'ranked'
					? version
						? `Placares autenticadas (${version})`
						: 'Placares autenticadas'
					: `${version ? `Placares UFOP verificadas (${version})` : 'Placares UFOP verificadas'}${course ? ` - ${COURSE_LABELS[course as keyof typeof COURSE_LABELS] ?? course}` : ''}`}
		/>
	{/if}
</PageSection>

<style>
	.filters {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: var(--space-lg);
		flex-wrap: wrap;
	}

	.btn-group {
		display: flex;
		gap: var(--space-sm);
		flex-wrap: wrap;
	}
	.btn-group button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		border: 1px solid var(--color-brand-alpha-30);
		background: var(--color-surface);
		color: var(--color-muted);
		padding: 12px var(--space-md);
		border-radius: var(--radius-full);
		font-weight: var(--fw-bold);
		cursor: pointer;
		transition:
			background var(--transition-fast),
			color var(--transition-fast);
	}
	.btn-group button.active {
		background: var(--color-brand);
		color: var(--color-on-brand);
	}

	.field {
		display: grid;
		gap: var(--space-sm);
		min-width: 220px;
	}
	.field span {
		font-size: var(--text-base);
		color: var(--color-muted);
	}
	.field select {
		width: 100%;
		min-height: 48px;
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		padding: 0 14px;
		background: var(--color-input-bg);
		color: var(--color-text);
	}
</style>
