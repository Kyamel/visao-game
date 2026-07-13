<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Home from '@lucide/svelte/icons/house';
	import Gamepad2 from '@lucide/svelte/icons/gamepad-2';
	import Trophy from '@lucide/svelte/icons/trophy';
	import User from '@lucide/svelte/icons/user';
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { Brand, Container, NavItem } from '$lib/components';
	import { logout } from '$lib/client/auth';
	import { authState } from '$lib/client/auth-state.svelte';
	import { loadAuthPlayer, persistPlayer } from '$lib/client/auth-page';

	let { current = '/' } = $props<{ current?: string }>();
	let dropdownOpen = $state(false);

	function toggleDropdown() {
		dropdownOpen = !dropdownOpen;
	}

	function closeDropdown() {
		dropdownOpen = false;
	}

	async function handleLogout() {
		try {
			await logout();
			persistPlayer(null);
			closeDropdown();
			await goto(resolve('/'));
		} catch (err) {
			console.warn('Falha ao encerrar sessao.', err);
		}
	}

	onMount(() => {
		if (authState.loaded) return;

		void loadAuthPlayer().catch((err) => {
			console.warn('Nao foi possivel carregar a sessao atual.', err);
		});
	});
</script>

<nav class="site-nav" aria-label="Navegação principal">
	<Container>
		<div class="site-nav__inner">
			<Brand />

			<div class="nav-actions">
				<div class="nav-links">
					{#if authState.player}
						<NavItem href={resolve('/me')} active={current === '/me'}>
							<User size={16} aria-hidden="true" />
							Meu perfil
						</NavItem>
					{:else}
						<NavItem href={resolve('/login')} active={current === '/login'}>
							<LogIn size={16} aria-hidden="true" />
							Entrar
						</NavItem>
					{/if}
				</div>

				<div class="menu">
					<button
						class="menu-btn"
						onclick={toggleDropdown}
						aria-expanded={dropdownOpen}
						aria-haspopup="menu"
						aria-controls="site-menu"
					>
						<span>{authState.player ? authState.player.username : 'Menu'}</span>
						<ChevronDown size={16} aria-hidden="true" />
					</button>

					{#if dropdownOpen}
						<div class="menu-panel" id="site-menu" role="menu">
							<a href={resolve('/')} class="dropdown-item" role="menuitem" onclick={closeDropdown}>
								<Home size={16} aria-hidden="true" />
								Início
							</a>
							<a
								href={resolve('/play')}
								class="dropdown-item"
								role="menuitem"
								onclick={closeDropdown}
							>
								<Gamepad2 size={16} aria-hidden="true" />
								Jogar
							</a>
							<a
								href={resolve('/leaderboard')}
								class="dropdown-item"
								role="menuitem"
								onclick={closeDropdown}
							>
								<Trophy size={16} aria-hidden="true" />
								Leaderboards
							</a>
							{#if authState.player}
								<a
									href={resolve('/me')}
									class="dropdown-item"
									role="menuitem"
									onclick={closeDropdown}
								>
									<User size={16} aria-hidden="true" />
									Meu perfil
								</a>
								<button
									type="button"
									class="dropdown-item dropdown-item--button"
									role="menuitem"
									onclick={handleLogout}
								>
									<LogOut size={16} aria-hidden="true" />
									Sair
								</button>
							{:else}
								<a
									href={resolve('/login')}
									class="dropdown-item"
									role="menuitem"
									onclick={closeDropdown}
								>
									<LogIn size={16} aria-hidden="true" />
									Entrar ou criar conta
								</a>
							{/if}
						</div>

						<button
							type="button"
							class="menu-backdrop"
							aria-label="Fechar menu"
							onclick={closeDropdown}
						></button>
					{/if}
				</div>
			</div>
		</div>
	</Container>
</nav>

<style>
	.site-nav {
		background: var(--color-nav);
	}

	.site-nav__inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-md);
		min-height: 64px;
	}

	.nav-actions {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
	}

	.nav-links {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
	}

	.menu {
		position: relative;
	}

	.menu-btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		border: none;
		border-radius: var(--radius-full);
		padding: 8px 16px;
		background: var(--color-white-alpha-10);
		color: var(--color-on-dark);
		font-size: var(--text-sm);
		font-weight: var(--fw-bold);
		cursor: pointer;
		transition: background var(--transition-fast);
	}

	.menu-btn:hover {
		background: var(--color-white-alpha-20);
	}

	.menu-btn:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: 2px;
	}

	.menu-panel {
		position: absolute;
		right: 0;
		top: calc(100% + 8px);
		min-width: 220px;
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		z-index: 50;
		padding: 6px 0;
	}

	.dropdown-item {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		width: 100%;
		padding: 10px 16px;
		font-size: 14px;
		color: var(--color-text);
		text-decoration: none;
		text-align: left;
		transition:
			background var(--transition-fast),
			color var(--transition-fast);
	}

	.dropdown-item--button {
		border: none;
		background: transparent;
		cursor: pointer;
	}

	.dropdown-item:hover {
		background: var(--color-white-alpha-10);
		color: #ffffff;
	}

	.dropdown-item:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: -2px;
	}

	.menu-backdrop {
		position: fixed;
		inset: 0;
		z-index: 40;
		background: transparent;
		border: none;
		padding: 0;
		margin: 0;
	}

	@media (max-width: 768px) {
		.nav-links {
			display: none;
		}
	}
</style>
