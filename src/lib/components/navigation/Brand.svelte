<script lang="ts">
	import { resolve } from '$app/paths';
	import { logoUrl } from '$assets/visao';

	/** The app wordmark: logo image plus name, linking home. */
	let { href = resolve('/'), label = 'Visão Júnior' } = $props<{
		href?: string;
		label?: string;
	}>();
</script>

<!-- href arrives already resolved from the caller (defaults to resolve('/')). -->
<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
<a {href} class="brand">
	<img src={logoUrl} alt="Visão Tecnologia e Sistemas" class="brand__logo" />
	<span class="brand__name">{label}</span>
</a>

<style>
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 12px;
		flex-shrink: 0;
		text-decoration: none;
		border-radius: var(--radius);
	}

	.brand:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: 3px;
	}

	.brand__logo {
		height: 40px;
		object-fit: contain;
	}

	.brand__name {
		font-family: 'Aquire';
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		font-size: 0.95rem;
		color: var(--color-on-dark);
	}
</style>
