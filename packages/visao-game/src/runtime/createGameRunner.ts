import { createPhaserGame } from './createPhaserGame';
import { ensureGameFontsLoaded } from './loadGameFonts';
import { assetManifest } from '../assetManifest';
import type { GameHandle, GameHostOptions } from './types';

export async function createGameRunner(
	container: HTMLElement,
	options: GameHostOptions = {}
): Promise<GameHandle> {
	const [
		{ default: Phaser },
		{ BootScene },
		{ StartScene },
		{ CreditsScene },
		{ GameScene },
		{ GameOverScene },
		{ WorldScene },
		{ HudScene },
		{ JoystickScene },
		{ AreaControlScene },
		{ PauseScene },
		{ GAME_WIDTH, GAME_HEIGHT }
	] = await Promise.all([
		import('phaser'),
		import('../scenes/BootScene'),
		import('../scenes/StartScene'),
		import('../scenes/CreditsScene'),
		import('../scenes/GameScene'),
		import('../scenes/GameOverScene'),
		import('../scenes/WorldScene'),
		import('../scenes/HudScene'),
		import('../scenes/JoystickScene'),
		import('../scenes/AreaControlScene'),
		import('../scenes/PauseScene'),
		import('../config')
	]);

	await ensureGameFontsLoaded();

	const game = createPhaserGame({
		Phaser,
		parent: container,
		width: GAME_WIDTH,
		height: GAME_HEIGHT,
		scenes: [
			BootScene,
			StartScene,
			CreditsScene,
			GameScene,
			GameOverScene,
			WorldScene,
			HudScene,
			JoystickScene,
			AreaControlScene,
			PauseScene
		],
		domContainer: true
	});

	if (options.onGameOver) {
		game.registry.set('__hostOnGameOver', options.onGameOver);
	}

	game.registry.set('__assetManifest', assetManifest);

	if (options.assetBaseUrl) {
		game.registry.set('__assetBaseUrl', options.assetBaseUrl);
	}

	if (options.apiBaseUrl) {
		game.registry.set('__apiBaseUrl', options.apiBaseUrl);
	}

	if (options.runClient) {
		game.registry.set('__runClient', options.runClient);
	}

	if (options.offline) {
		game.registry.set('__offline', true);
	}

	return {
		destroy: () => game.destroy(true),
		restart: () => game.scene.start('game'),
		pause: () => (game.registry.get('__hostPause') as (() => void) | undefined)?.(),
		resume: () => (game.registry.get('__hostResume') as (() => void) | undefined)?.(),
		refresh: () => {
			game.scale.refresh();
		}
	};
}

export async function createOfflineRunner(
	container: HTMLElement,
	options: Omit<GameHostOptions, 'offline'> = {}
): Promise<GameHandle> {
	return createGameRunner(container, { ...options, offline: true });
}
