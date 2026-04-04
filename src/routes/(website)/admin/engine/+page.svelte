<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let selected = $derived(data.active ?? '');
</script>

<main style="max-width:480px;margin:4rem auto;padding:1rem;font-family:monospace">
	<h1 style="font-size:1.25rem;margin-bottom:1.5rem">Engine — versão ativa</h1>

	{#if form?.ok}
		<p style="color:#22c55e;margin-bottom:1rem">Versão atualizada para <strong>{form.active}</strong>.</p>
	{:else if form?.error}
		<p style="color:#ef4444;margin-bottom:1rem">{form.error}</p>
	{/if}

	<form method="POST" action="?secret={data.secret}" use:enhance>
		<label for="version" style="display:block;margin-bottom:.5rem">Selecionar versão:</label>
		<select
			id="version"
			name="version"
			bind:value={selected}
			style="display:block;width:100%;padding:.5rem;margin-bottom:1rem;font-family:monospace;font-size:1rem"
		>
			{#each data.available as engine (engine.version)}
				<option value={engine.version}>{engine.displayName}</option>
			{/each}
		</select>

		<p style="font-size:.85rem;color:#888;margin-bottom:1rem">
			Versão atual: <strong>{data.active ?? '—'}</strong>
		</p>

		<button
			type="submit"
			style="padding:.5rem 1.25rem;font-family:monospace;font-size:1rem;cursor:pointer"
		>
			Aplicar
		</button>
	</form>
</main>
