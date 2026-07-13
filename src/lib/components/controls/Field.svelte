<script lang="ts">
	/**
	 * A labelled text input. The label is tied to the input by id/for, an error
	 * (when present) is announced via `aria-describedby` + `aria-invalid`, and
	 * `autocomplete` is a first-class prop so login/signup forms fill correctly.
	 */
	let {
		label,
		value = $bindable(''),
		type = 'text',
		placeholder = '',
		autocomplete,
		name,
		maxlength = undefined,
		required = false,
		error = ''
	} = $props<{
		label: string;
		value?: string;
		type?: 'text' | 'email' | 'password';
		placeholder?: string;
		autocomplete?: string;
		name?: string;
		maxlength?: number;
		required?: boolean;
		error?: string;
	}>();

	const uid = $props.id();
	const inputId = `field-${uid}`;
	const errorId = `field-${uid}-error`;
</script>

<div class="field">
	<label for={inputId}>{label}</label>
	<input
		id={inputId}
		{name}
		{type}
		{placeholder}
		{autocomplete}
		{maxlength}
		{required}
		bind:value
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={error ? errorId : undefined}
	/>
	{#if error}
		<p id={errorId} class="field__error">{error}</p>
	{/if}
</div>

<style>
	.field {
		display: grid;
		gap: var(--space-xs);
	}

	label {
		font-size: var(--text-sm);
	}

	input {
		width: 100%;
		min-height: 48px;
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		padding: 0 14px;
		background: var(--color-input-bg);
		color: var(--color-text);
		transition: border-color var(--transition-fast);
	}

	input:focus-visible {
		outline: none;
		border-color: var(--color-brand);
		box-shadow: 0 0 0 2px var(--color-brand-light);
	}

	input[aria-invalid='true'] {
		border-color: var(--color-danger);
	}

	.field__error {
		margin: 0;
		font-size: var(--text-sm);
		color: var(--color-danger);
	}
</style>
