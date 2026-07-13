<script lang="ts">
	// Brand logos (Facebook/Instagram/LinkedIn) are intentionally hand-rolled SVG:
	// Lucide dropped brand icons in v1, so these are the canonical marks. Generic
	// UI icons elsewhere come from @lucide/svelte.
	import { Container } from '$lib/components';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Heart from '@lucide/svelte/icons/heart';
	import { resolve } from '$app/paths';
	import { footerLogoUrl } from '$assets/visao';

	const appVersion: string = __APP_VERSION__;
</script>

<footer class="footer">
	<Container>
		<div class="footer__content">
			<div class="footer__brand">
				<a href="https://www.visaojunior.com.br/" target="_blank" rel="noopener noreferrer">
					<img src={footerLogoUrl} alt="Visão Júnior" class="footer__logo" />
				</a>
				<p class="footer__copy">
					Empresa júnior de tecnologia da UFOP. Campanha gamificada de recrutamento.
				</p>
				<div class="footer__socials">
					<a
						href="https://www.facebook.com/visaojrufop/"
						target="_blank"
						rel="noopener noreferrer"
						class="footer__social-link"
						aria-label="Facebook"
					>
						<svg
							class="footer__social-icon footer__social-icon--fill"
							viewBox="0 0 24 24"
							aria-hidden="true"
							><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg
						>
					</a>
					<a
						href="https://www.instagram.com/visaojrufop/"
						target="_blank"
						rel="noopener noreferrer"
						class="footer__social-link"
						aria-label="Instagram"
					>
						<svg class="footer__social-icon" viewBox="0 0 24 24" aria-hidden="true"
							><rect
								x="2"
								y="2"
								width="20"
								height="20"
								rx="5"
								ry="5"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
							/><path
								d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
							/><line
								x1="17.5"
								y1="6.5"
								x2="17.51"
								y2="6.5"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
							/></svg
						>
					</a>
					<a
						href="https://www.linkedin.com/company/visaojr/"
						target="_blank"
						rel="noopener noreferrer"
						class="footer__social-link"
						aria-label="LinkedIn"
					>
						<svg
							class="footer__social-icon footer__social-icon--fill"
							viewBox="0 0 24 24"
							aria-hidden="true"
							><path
								d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z"
							/><circle cx="4" cy="4" r="2" /></svg
						>
					</a>
				</div>
			</div>

			<div class="footer__links">
				<span class="footer__title">Navegação</span>
				<a href={resolve('/')} class="footer__link">Início</a>
				<a href={resolve('/play')} class="footer__link">Jogar agora</a>
				<a href={resolve('/leaderboard')} class="footer__link">Leaderboard</a>
				<a href={resolve('/me')} class="footer__link">Meu perfil</a>
				<a href={resolve('/docs')} class="footer__link">API docs</a>
			</div>

			<div class="footer__links">
				<span class="footer__title">Visão Júnior</span>
				<a
					href="https://www.visaojunior.com.br/"
					target="_blank"
					rel="noopener"
					class="footer__link footer__link--external"
				>
					visaojunior.com.br
					<ArrowUpRight size={14} aria-hidden="true" />
					<span class="sr-only">(abre em nova aba)</span>
				</a>
				<a
					href="https://api.whatsapp.com/send?phone=553193327631"
					target="_blank"
					rel="noopener noreferrer"
					class="footer__link"
				>
					(31) 99332-7631
				</a>
				<a href="mailto:contato@visaojunior.com.br" class="footer__link">
					contato@visaojunior.com.br
				</a>
			</div>
		</div>
	</Container>

	<div class="footer__bar">
		<div class="footer__bar-content">
			<span class="footer__made"
				>© {new Date().getFullYear()} Feito com
				<Heart size={14} fill="currentColor" aria-hidden="true" /><span class="sr-only">amor</span> por
				Visão Tecnologia e Sistemas</span
			>
			<span class="footer__version">v{appVersion}</span>
		</div>
	</div>
</footer>

<style>
	.footer {
		margin-top: auto;
		background: var(--color-nav);
		color: var(--color-on-dark);
	}

	.footer__content {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 40px;
		padding: 40px 0;
	}

	.footer__brand {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		max-width: 320px;
	}

	.footer__logo {
		height: 48px;
		object-fit: contain;
	}

	.footer__copy {
		margin: 0;
		color: var(--color-on-dark-muted);
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed);
	}

	.footer__socials {
		display: flex;
		gap: 12px;
	}

	.footer__social-link {
		width: 36px;
		height: 36px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-full);
		background: var(--color-white-alpha-8);
		transition: background var(--transition-fast);
	}

	.footer__social-link:hover {
		background: var(--color-brand);
	}

	.footer__social-icon {
		width: 16px;
		height: 16px;
	}

	.footer__social-icon--fill {
		fill: currentColor;
	}

	.footer__links {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		font-size: var(--text-sm);
	}

	.footer__title {
		margin-bottom: 4px;
		color: var(--color-brand);
		font-size: var(--text-xs);
		font-weight: var(--fw-bold);
		text-transform: uppercase;
		letter-spacing: 0.16em;
	}

	.footer__link {
		color: var(--color-on-dark-muted);
		transition: color var(--transition-fast);
	}

	.footer__link:hover {
		color: var(--color-brand);
	}

	.footer__link--external {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	.footer__made {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	.footer__made :global(svg) {
		color: var(--color-brand);
	}

	.footer__bar {
		border-top: 1px solid var(--color-white-alpha-8);
		padding: 16px;
		text-align: center;
		font-size: var(--text-xs);
		color: var(--color-on-dark-muted);
	}

	.footer__bar-content {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 16px;
		flex-wrap: wrap;
	}

	.footer__version {
		opacity: 0.7;
		font-size: var(--text-xs);
		letter-spacing: 0.05em;
		font-family: monospace;
	}
</style>
