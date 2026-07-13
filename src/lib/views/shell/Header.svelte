<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Home from '@lucide/svelte/icons/house';
	import Gamepad2 from '@lucide/svelte/icons/gamepad-2';
	import Trophy from '@lucide/svelte/icons/trophy';
	import User from '@lucide/svelte/icons/user';
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import { Brand, Container, NavItem } from '$lib/components';
	import { logout } from '$lib/client/auth';
	import { authState } from '$lib/client/auth-state.svelte';
	import { loadAuthPlayer, persistPlayer } from '$lib/client/auth-page';

	let { current = '/' } = $props<{ current?: string }>();
	let dropdownOpen = $state(false);
	let navVisible = $state(true);
	let lastScrollY = 0;
	const navHidden = $derived(!navVisible && !dropdownOpen);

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

	onMount(() => {
		lastScrollY = window.scrollY;

		function handleScroll() {
			const nextScrollY = window.scrollY;
			const delta = nextScrollY - lastScrollY;

			if (nextScrollY <= 8) {
				navVisible = true;
			} else if (delta > 8 && nextScrollY > 96) {
				navVisible = false;
			} else if (delta < -8) {
				navVisible = true;
			}

			lastScrollY = nextScrollY;
		}

		window.addEventListener('scroll', handleScroll, { passive: true });

		return () => {
			window.removeEventListener('scroll', handleScroll);
		};
	});
</script>

<nav class="site-nav" class:site-nav--hidden={navHidden} aria-label="Navegação principal">
	<Container>
		<div class="site-nav__inner">
			<Brand />

			<div class="nav-actions">
				<div class="nav-links">
					<div class="nav-link nav-link--home">
						<NavItem href={resolve('/')} active={current === '/'}>
							<Home size={16} aria-hidden="true" />
							Início
						</NavItem>
					</div>
					<div class="nav-link nav-link--play">
						<NavItem href={resolve('/play')} active={current === '/play'}>
							<Gamepad2 size={16} aria-hidden="true" />
							Jogar
						</NavItem>
					</div>
					<div class="nav-link nav-link--leaderboard">
						<NavItem href={resolve('/leaderboard')} active={current === '/leaderboard'}>
							<Trophy size={16} aria-hidden="true" />
							Leaderboards
						</NavItem>
					</div>
					{#if authState.player}
						<div class="nav-link nav-link--account">
							<NavItem href={resolve('/me')} active={current === '/me'}>
								<User size={16} aria-hidden="true" />
								<span class="account-label">{authState.player.username}</span>
							</NavItem>
						</div>
					{:else}
						<div class="nav-link nav-link--account">
							<NavItem href={resolve('/login')} active={current === '/login'}>
								<LogIn size={16} aria-hidden="true" />
								Entrar
							</NavItem>
						</div>
					{/if}
				</div>

				<div class="menu" class:menu--guest={!authState.player}>
					<button
						class="menu-btn"
						onclick={toggleDropdown}
						aria-expanded={dropdownOpen}
						aria-haspopup="menu"
						aria-controls="site-menu"
						aria-label="Abrir menu"
					>
						<MenuIcon size={20} aria-hidden="true" />
					</button>

					{#if dropdownOpen}
						<div class="menu-panel" id="site-menu" role="menu">
							<a
								href={resolve('/')}
								class="dropdown-item dropdown-item--home"
								role="menuitem"
								onclick={closeDropdown}
							>
								<Home size={16} aria-hidden="true" />
								Início
							</a>
							<a
								href={resolve('/play')}
								class="dropdown-item dropdown-item--play"
								role="menuitem"
								onclick={closeDropdown}
							>
								<Gamepad2 size={16} aria-hidden="true" />
								Jogar
							</a>
							<a
								href={resolve('/leaderboard')}
								class="dropdown-item dropdown-item--leaderboard"
								role="menuitem"
								onclick={closeDropdown}
							>
								<Trophy size={16} aria-hidden="true" />
								Leaderboards
							</a>
							{#if authState.player}
								<a
									href={resolve('/me')}
									class="dropdown-item dropdown-item--account"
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
									class="dropdown-item dropdown-item--account"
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
		position: sticky;
		top: 0;
		z-index: 100;
		background: var(--color-nav);
		transition: transform var(--transition-fast);
		will-change: transform;
	}

	.site-nav--hidden {
		transform: translateY(-100%);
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
		min-width: 0;
	}

	.nav-links {
		display: flex;
		align-items: center;
		gap: 4px;
		min-width: 0;
	}

	.nav-link {
		display: none;
	}

	.nav-link--account :global(.nav-item) {
		max-width: min(220px, 28vw);
	}

	.account-label {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.menu {
		position: relative;
	}

	.menu-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border: none;
		border-radius: var(--radius-full);
		width: 40px;
		height: 40px;
		padding: 0;
		background: transparent;
		color: var(--color-on-dark);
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

	@media (min-width: 520px) {
		.nav-link--play {
			display: block;
		}

		.dropdown-item--play {
			display: none;
		}
	}

	@media (min-width: 640px) {
		.nav-link--leaderboard {
			display: block;
		}

		.dropdown-item--leaderboard {
			display: none;
		}
	}

	@media (min-width: 760px) {
		.nav-link--home {
			display: block;
		}

		.dropdown-item--home {
			display: none;
		}
	}

	@media (min-width: 1040px) {
		.nav-link--account {
			display: block;
		}

		.dropdown-item--account {
			display: none;
		}

		.menu--guest {
			display: none;
		}
	}
</style>
