// packages/visao-game/src/scenes/GameScene.ts
//
// Renderer puro da engine determinística.
// TODA a lógica de jogo (colisões, spawns, score, power-ups, boss) está em step.ts.
// GameScene lê o teclado, avança a engine, e renderiza o EngineFrame resultante.

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { getCurrentEngineDefinition, resolveEngineDefinition } from 'visao-engine/registry';
import { InputBits, EnemyKind, EngineEventKind, EndReason } from 'visao-engine/types';
import { AudioKey } from '../enums';
import type { EngineSession } from 'visao-engine/registry';
import type { EngineFrame, EngineEvent, RunContext } from 'visao-engine/types';
import { TICK_RATE, KAMIKAZE_AIM_TICKS, KAMIKAZE_LOCK_TICKS } from 'visao-engine/constants';
import type { StartRunResponse, GameOverData, SubmitRunChunkPayload } from '../types';
import { defaultRunClient, RunChunkHttpError, type RunApiClient } from '../api/runClient';
import { getRunChunkTargetTickLimit } from '../runChunks';
import { uiFont, uiPx } from '../ui';
import { saveOfflineReplay } from '../stores/offlineReplayStore';
import type { HudScene } from './HudScene';
import type { PauseScene } from './PauseScene';
import type { JoystickScene } from './JoystickScene';
import type { AreaControlScene } from './AreaControlScene';
import type { WorldScene } from './WorldScene';
import {
	readPersistedBoolAsync,
	readPersistedBoolSync,
	readPersistedNumberSync,
	readPersistedStringSync,
	removePersistedValue,
	writePersistedBool,
	writePersistedNumber,
	writePersistedString
} from '../stores/gameStore';

const LS_DEBUG_KEY = 'vj_debug_collision';
const LS_FPS_KEY = 'vj_show_fps';
const LS_MUSIC_VOL_KEY = 'vj_music_volume';
const LS_SFX_VOL_KEY = 'vj_sfx_volume';
const LS_CONTROL_SCHEME_KEY = 'vj_control_scheme';
const GHOST_SONAR_MIN_INTERVAL_MS = 160;
const GHOST_SONAR_MAX_INTERVAL_MS = 900;
const GHOST_SONAR_MIN_RATE = 0.85;
const GHOST_SONAR_MAX_RATE = 1.45;
const RUN_CHUNK_RETRY_SECONDS = 5;
const RUN_CHUNK_MAX_RETRIES = 5;
const RUN_CHUNK_PENDING_KEY_PREFIX = 'vj_pending_run_chunk:';

type PendingRunChunkUpload = SubmitRunChunkPayload & {
	uploadedInputIndexSnapshot: number;
	retryCount: number;
	createdAt: number;
	updatedAt: number;
};

type StoredPendingRunChunkUpload = Omit<PendingRunChunkUpload, 'submitToken'> & {
	submitToken?: string;
};

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const defaultConfigTickRate = (runMeta: StartRunResponse | null) => runMeta?.tickRate ?? TICK_RATE;

export class GameScene extends Phaser.Scene {
	// Engine - fonte de verdade do jogo
	private session: EngineSession | null = null;

	// Flag de destruição para blindar contra corrida de ciclo de vida
	private destroyed = false;

	// Estado da cena
	private isWaitingForRun = true;
	private isGameOver = false;
	private isPaused = false;
	private tickAccumulator = 0;

	// World
	private worldScene?: WorldScene;

	// HUD
	private hudScene?: HudScene;
	private showFps = false;

	// Debug collision
	private showCollisionDebug = false;
	private musicVolume = 0.22;
	private sfxVolume = 1;
	private debugInvincible = false;
	private debugRunInvalid = false;
	private invalidRunReason = '';
	private lastScore = 0;

	// Input
	private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
	private wasdKeys!: {
		left: Phaser.Input.Keyboard.Key;
		right: Phaser.Input.Keyboard.Key;
		up: Phaser.Input.Keyboard.Key;
		down: Phaser.Input.Keyboard.Key;
	};
	private wasdState = {
		left: false,
		right: false,
		up: false,
		down: false
	};

	// Controles touch (mobile)
	private controlScheme: 'joystick' | 'areas' = 'joystick';
	private joystickScene?: JoystickScene;
	private areaControlScene?: AreaControlScene;

	// Dados da run
	private runMeta: StartRunResponse | null = null;
	private lastUploadedChunkIndex = -1;
	private lastUploadedInputIndex = 0;
	private lastUploadedTick = 0;
	private lastChunkSentWallTime = 0;
	private nextChunkFlushTick = 0;
	private nextChunkRetryTick = 0;
	private chunkUploadInFlight = false;
	private chunkUploadFailedPermanently = false;
	private pendingChunkUpload: PendingRunChunkUpload | null = null;

	// UI transiente (loading / erro)
	private loadingText?: Phaser.GameObjects.Text;
	private errorText?: Phaser.GameObjects.Text;
	private retryZone?: Phaser.GameObjects.Zone;
	private retryText?: Phaser.GameObjects.Text;
	private retryBg?: Phaser.GameObjects.Graphics;
	private kamikazeChargeSound?:
		Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound | Phaser.Sound.NoAudioSound;
	private kamikazeChargeTween?: Phaser.Tweens.Tween;
	private ghostSonarNextPingAt = 0;
	private bossBgmStarted = false;

	// Visibility handler (armazenado para poder remover no shutdown)
	private onVisibilityChange = () => {
		if (this.destroyed) return;
		if (document.hidden && !this.isPaused && !this.isGameOver && !this.isWaitingForRun) {
			this.togglePause();
		}
	};
	private onWasdKeyDown = (event: KeyboardEvent) => {
		if (this.destroyed) return;
		if (this.isEditableTarget(event.target)) return;
		if (this.isWaitingForRun || this.isGameOver) return;

		switch (event.code) {
			case 'KeyA':
				this.wasdState.left = true;
				event.preventDefault();
				break;
			case 'KeyD':
				this.wasdState.right = true;
				event.preventDefault();
				break;
			case 'KeyW':
				this.wasdState.up = true;
				event.preventDefault();
				break;
			case 'KeyS':
				this.wasdState.down = true;
				event.preventDefault();
				break;
		}
	};
	private onWasdKeyUp = (event: KeyboardEvent) => {
		if (this.destroyed) return;
		if (this.isEditableTarget(event.target)) return;

		switch (event.code) {
			case 'KeyA':
				this.wasdState.left = false;
				event.preventDefault();
				break;
			case 'KeyD':
				this.wasdState.right = false;
				event.preventDefault();
				break;
			case 'KeyW':
				this.wasdState.up = false;
				event.preventDefault();
				break;
			case 'KeyS':
				this.wasdState.down = false;
				event.preventDefault();
				break;
		}
	};

	private getApiBaseUrl() {
		return this.registry.get('__apiBaseUrl') as string | undefined;
	}

	private getRunClient(): RunApiClient {
		return (this.registry.get('__runClient') as RunApiClient | undefined) ?? defaultRunClient;
	}

	constructor() {
		super('game');
	}

	create() {
		this.destroyed = false;
		this.isWaitingForRun = true;
		this.isGameOver = false;
		this.isPaused = false;
		this.tickAccumulator = 0;
		this.session = null;
		this.wasdState.left = false;
		this.wasdState.right = false;
		this.wasdState.up = false;
		this.wasdState.down = false;
		this.sound.mute = false;
		if (this.scene.isActive('pause')) this.scene.stop('pause');
		if (this.scene.isActive('hud')) this.scene.stop('hud');

		const applyCollisionDebug = (value: boolean) => {
			this.showCollisionDebug = value;
			this.registry.set('__showCollisionDebug', value);
			this.worldScene?.setCollisionDebug(this.showCollisionDebug);
			this.getPauseScene()?.refreshLabels();
		};

		const applyFps = (value: boolean) => {
			this.showFps = value;
			this.registry.set('__showFps', value);
			this.hudScene?.setShowFps(this.showFps);
			this.getPauseScene()?.refreshLabels();
		};

		const registryDebug = this.registry.get('__showCollisionDebug') === true;
		applyCollisionDebug(readPersistedBoolSync(LS_DEBUG_KEY, registryDebug));
		void readPersistedBoolAsync(LS_DEBUG_KEY, registryDebug).then((value) => {
			if (value !== this.showCollisionDebug) applyCollisionDebug(value);
		});

		const registryFps = this.registry.get('__showFps') === true;
		applyFps(readPersistedBoolSync(LS_FPS_KEY, registryFps));
		void readPersistedBoolAsync(LS_FPS_KEY, registryFps).then((value) => {
			if (value !== this.showFps) applyFps(value);
		});

		this.musicVolume = clamp01(readPersistedNumberSync(LS_MUSIC_VOL_KEY, this.musicVolume));
		this.sfxVolume = clamp01(readPersistedNumberSync(LS_SFX_VOL_KEY, this.sfxVolume));

		// Renderers
		// World
		this.scene.launch('world');
		this.worldScene = this.scene.get('world') as WorldScene;
		this.worldScene?.setPaused(this.isPaused);

		// HUD
		const hudMode = this.registry.get('__offline') === true ? 'offline' : 'game';
		this.scene.launch('hud', {
			mode: hudMode,
			showFps: this.showFps,
			onPauseToggle: () => this.togglePause()
		});
		this.hudScene = this.scene.get('hud') as HudScene;
		this.controlScheme =
			readPersistedStringSync(LS_CONTROL_SCHEME_KEY, 'joystick') === 'areas' ? 'areas' : 'joystick';
		this.launchControlScene();
		this.scene.sendToBack('world');
		this.scene.bringToTop('hud');
		this.scene.bringToTop(this.controlScheme === 'areas' ? 'areacontrol' : 'joystick');
		this.hudScene.setPaused(this.isPaused);
		this.worldScene?.setCollisionDebug(this.showCollisionDebug);

		// Input
		this.cursors = this.input.keyboard!.createCursorKeys();
		this.input.keyboard!.addCapture('UP,DOWN,LEFT,RIGHT,SPACE');
		this.wasdKeys = this.input.keyboard!.addKeys(
			{
				left: Phaser.Input.Keyboard.KeyCodes.A,
				right: Phaser.Input.Keyboard.KeyCodes.D,
				up: Phaser.Input.Keyboard.KeyCodes.W,
				down: Phaser.Input.Keyboard.KeyCodes.S
			},
			false
		) as typeof this.wasdKeys;

		// Pause via spacebar
		this.input.keyboard!.on('keydown-SPACE', (event: KeyboardEvent) => {
			event.preventDefault();
			this.togglePause();
		});

		// Auto-pause on page hide
		document.addEventListener('visibilitychange', this.onVisibilityChange);
		window.addEventListener('keydown', this.onWasdKeyDown, { capture: true });
		window.addEventListener('keyup', this.onWasdKeyUp, { capture: true });
		this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
			this.destroyed = true;
			document.removeEventListener('visibilitychange', this.onVisibilityChange);
			window.removeEventListener('keydown', this.onWasdKeyDown, { capture: true });
			window.removeEventListener('keyup', this.onWasdKeyUp, { capture: true });
			this.safeRemoveKeyboardCapture('UP,DOWN,LEFT,RIGHT,SPACE');
			if (this.isSubSceneActive('pause')) this.scene.stop('pause');
			if (this.isSubSceneActive('hud')) this.scene.stop('hud');
			if (this.isSubSceneActive('joystick')) this.scene.stop('joystick');
			if (this.isSubSceneActive('areacontrol')) this.scene.stop('areacontrol');
			if (this.isSubSceneActive('world')) this.scene.stop('world');
		});

		// Expõe pause/resume para o host externo (ex: OnlyGame)
		this.registry.set('__hostPause', () => {
			if (!this.isPaused && !this.isGameOver && !this.isWaitingForRun) this.togglePause();
		});
		this.registry.set('__hostResume', () => {
			if (this.isPaused) this.togglePause();
		});

		// Inicia run via API
		this.showLoadingState('Iniciando run...');
		void this.beginRun();
	}

	private async beginRun() {
		const isOffline = this.registry.get('__offline') === true;
		try {
			const currentEngine = getCurrentEngineDefinition();
			if (isOffline) {
				const seed = ((Math.random() * 0xffffffff) >>> 0).toString(16).padStart(8, '0');
				const defaultConfig = { ...currentEngine.defaultConfig };
				this.runMeta = {
					runId: `offline-${seed}`,
					seed,
					engineVersion: currentEngine.engineVersion,
					leaderboardVersion: currentEngine.leaderboardVersion,
					tickRate: defaultConfig.tickRate,
					config: defaultConfig,
					submitToken: '',
					startedAt: new Date().toISOString()
				};
			} else {
				this.runMeta = await this.getRunClient().startRun({ apiBaseUrl: this.getApiBaseUrl() });
			}

			const ctx: RunContext = {
				runId: this.runMeta.runId,
				seed: this.runMeta.seed,
				engineVersion: this.runMeta.engineVersion,
				config: this.runMeta.config
			};

			const engine = resolveEngineDefinition(this.runMeta.engineVersion);
			if (!engine) {
				throw new Error(
					`Engine version ${this.runMeta.engineVersion} is not supported in this client.`
				);
			}

			this.session = engine.createSession(ctx);
			this.debugInvincible = false;
			this.debugRunInvalid = false;
			this.invalidRunReason = '';
			this.lastUploadedChunkIndex = -1;
			this.lastUploadedInputIndex = 0;
			this.lastUploadedTick = 0;
			this.nextChunkFlushTick = getRunChunkTargetTickLimit(defaultConfigTickRate(this.runMeta));
			this.nextChunkRetryTick = 0;
			this.chunkUploadInFlight = false;
			this.chunkUploadFailedPermanently = false;
			this.pendingChunkUpload = this.loadPendingChunkUpload();
			this.registry.set('__debugRun', false);
			this.session.setDebugInvincible(false);
			this.bossBgmStarted = false;
			this.stopBossMusic();

			this.isWaitingForRun = false;
			this.isGameOver = false;

			this.hideTransientUi();
			this.playMusic();
		} catch (err) {
			const message = err instanceof Error ? err.message : 'Falha ao iniciar a run.';
			this.showErrorState(message);
		}
	}

	private getWorldDiagonal(): number {
		const width = this.runMeta?.config.worldWidth ?? GAME_WIDTH;
		const height = this.runMeta?.config.worldHeight ?? GAME_HEIGHT;
		return Math.hypot(width, height);
	}

	update(_time: number, delta: number) {
		const safeDelta = Math.min(delta, 250);
		if (this.isWaitingForRun || this.isGameOver || !this.session || this.isPaused) {
			this.tickAccumulator = 0;
			return;
		}

		const tickRate = this.runMeta?.tickRate ?? TICK_RATE;
		const msPerTick = 1000 / tickRate;
		this.tickAccumulator += safeDelta;

		const buttons = this.readButtons();
		const maxSteps = 5;
		let steps = 0;
		let frame: EngineFrame | null = null;

		while (this.tickAccumulator >= msPerTick && steps < maxSteps) {
			frame = this.session.step(buttons);
			this.tickAccumulator -= msPerTick;
			steps += 1;

			for (const ev of frame.events) {
				this.handleEvent(ev);
			}

			if (frame.endReason !== EndReason.Running) {
				this.isGameOver = true;
				break;
			}
		}

		if (frame) {
			this.renderFrame(frame);
			if (this.isGameOver) {
				this.doGameOver(frame);
			} else {
				this.maybeUploadRunChunk();
			}
		}

		if (steps === maxSteps && this.tickAccumulator >= msPerTick) {
			// Evita acumular atraso infinito se o frame time estiver ruim.
			this.tickAccumulator = 0;
		}
	}

	// Pause

	private togglePause() {
		if (this.isGameOver || this.isWaitingForRun) return;

		this.isPaused = !this.isPaused;
		this.hudScene?.setPaused(this.isPaused);
		if (this.isPaused) {
			this.joystickScene?.reset();
			this.areaControlScene?.reset();
		}
		this.worldScene?.setPaused(this.isPaused);
		if (this.isPaused) this.tickAccumulator = 0;

		const bgm = this.sound.get(AudioKey.Bgm);
		const bossBgm = this.sound.get(AudioKey.BossBgm);

		if (this.isPaused) {
			if (bgm?.isPlaying) bgm.pause();
			if (bossBgm?.isPlaying) bossBgm.pause();
			this.scene.launch('pause', {
				getRunExpiryInfo: () => {
					if (!this.runMeta || this.registry.get('__offline') === true) return null;
					const STALE_MS = 10 * 60 * 1000;
					const base =
						this.lastChunkSentWallTime > 0
							? this.lastChunkSentWallTime
							: new Date(this.runMeta.startedAt).getTime();
					return { expiresAt: base + STALE_MS };
				},
				getFlags: () => ({
					showCollisionDebug: this.showCollisionDebug,
					showFps: this.showFps,
					musicVolume: this.musicVolume,
					sfxVolume: this.sfxVolume,
					debugInvincible: this.debugInvincible,
					debugRunInvalid: this.debugRunInvalid,
					debugScore: this.lastScore,
					controlScheme: this.controlScheme
				}),
				onToggleControlScheme: () => {
					this.toggleControlScheme();
					this.getPauseScene()?.refreshLabels();
				},
				onTogglePause: () => this.togglePause(),
				onToggleCollision: () => {
					this.showCollisionDebug = !this.showCollisionDebug;
					this.registry.set('__showCollisionDebug', this.showCollisionDebug);
					writePersistedBool(LS_DEBUG_KEY, this.showCollisionDebug);
					this.worldScene?.setCollisionDebug(this.showCollisionDebug);
					this.getPauseScene()?.refreshLabels();
				},
				onToggleFps: () => {
					this.showFps = !this.showFps;
					this.registry.set('__showFps', this.showFps);
					writePersistedBool(LS_FPS_KEY, this.showFps);
					this.hudScene?.setShowFps(this.showFps);
					this.getPauseScene()?.refreshLabels();
				},
				onToggleDebugInvincible: () => {
					this.toggleDebugInvincible();
					this.getPauseScene()?.refreshLabels();
				},
				onSetMusicVolume: (value: number) => {
					this.setMusicVolume(value);
					this.getPauseScene()?.refreshLabels();
				},
				onSetSfxVolume: (value: number) => {
					this.setSfxVolume(value);
					this.getPauseScene()?.refreshLabels();
				},
				onSetDebugScore: (value: number) => {
					this.session?.setDebugScore?.(value);
				}
			});
			this.scene.bringToTop('pause');
		} else {
			if (bgm && bgm.isPaused) bgm.resume();
			if (bossBgm && bossBgm.isPaused) bossBgm.resume();
			if (this.scene.isActive('pause')) {
				this.scene.stop('pause');
			}
		}
	}

	private getPauseScene(): PauseScene | null {
		const scene = this.scene.get('pause') as PauseScene | undefined;
		return scene ?? null;
	}

	private toggleDebugInvincible() {
		const next = !this.debugInvincible;
		this.debugInvincible = next;
		if (next) {
			this.markRunInvalid('Modo debugger ativo');
		}
		this.session?.setDebugInvincible(next);
	}

	// Input

	private readButtons(): number {
		let b = 0;
		if (this.cursors.left.isDown || this.wasdKeys.left.isDown || this.wasdState.left)
			b |= InputBits.Left;
		if (this.cursors.right.isDown || this.wasdKeys.right.isDown || this.wasdState.right)
			b |= InputBits.Right;
		if (this.cursors.up.isDown || this.wasdKeys.up.isDown || this.wasdState.up) b |= InputBits.Up;
		if (this.cursors.down.isDown || this.wasdKeys.down.isDown || this.wasdState.down)
			b |= InputBits.Down;
		b |= this.joystickScene?.getInputBits() ?? 0;
		b |= this.areaControlScene?.getInputBits() ?? 0;
		return b;
	}

	private launchControlScene() {
		const sceneData = {
			getEnabled: () => !this.isPaused && !this.isGameOver && !this.isWaitingForRun,
			isBlocked: (x: number, y: number) => this.hudScene?.isOverPauseButton(x, y) ?? false
		};
		if (this.controlScheme === 'areas') {
			this.scene.launch('areacontrol', sceneData);
			this.areaControlScene = this.scene.get('areacontrol') as AreaControlScene;
			this.joystickScene = undefined;
		} else {
			this.scene.launch('joystick', sceneData);
			this.joystickScene = this.scene.get('joystick') as JoystickScene;
			this.areaControlScene = undefined;
		}
	}

	private toggleControlScheme() {
		const next: 'joystick' | 'areas' = this.controlScheme === 'joystick' ? 'areas' : 'joystick';
		// Para a cena atual
		if (this.controlScheme === 'areas') {
			this.areaControlScene?.reset();
			if (this.scene.isActive('areacontrol')) this.scene.stop('areacontrol');
			this.areaControlScene = undefined;
		} else {
			this.joystickScene?.reset();
			if (this.scene.isActive('joystick')) this.scene.stop('joystick');
			this.joystickScene = undefined;
		}
		this.controlScheme = next;
		writePersistedString(LS_CONTROL_SCHEME_KEY, next);
		this.launchControlScene();
		this.scene.bringToTop(next === 'areas' ? 'areacontrol' : 'joystick');
	}

	private isEditableTarget(target: EventTarget | null): boolean {
		if (!(target instanceof HTMLElement)) return false;
		const tag = target.tagName;
		return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
	}

	private safeRemoveKeyboardCapture(keys: string) {
		try {
			if (!this.input.keyboard || !this.input.keyboard.manager) return;
			this.input.keyboard.removeCapture(keys);
		} catch (err) {
			console.warn('Nao foi possivel limpar captura de teclado.', err);
		}
	}

	private isSubSceneActive(key: string): boolean {
		return Boolean(this.scene?.manager) && this.scene.isActive(key);
	}

	private markRunInvalid(reason: string) {
		this.debugRunInvalid = true;
		this.invalidRunReason = reason;
		this.registry.set('__debugRun', true);
	}

	private getPendingChunkStorageKey(runId = this.runMeta?.runId): string | null {
		if (!runId || this.registry.get('__offline') === true) return null;
		return `${RUN_CHUNK_PENDING_KEY_PREFIX}${runId}`;
	}

	private savePendingChunkUpload(pending: PendingRunChunkUpload) {
		const key = this.getPendingChunkStorageKey(pending.runId);
		if (!key) return;
		const stored: StoredPendingRunChunkUpload = {
			runId: pending.runId,
			chunkIndex: pending.chunkIndex,
			fromTick: pending.fromTick,
			toTick: pending.toTick,
			initialButtons: pending.initialButtons,
			inputs: pending.inputs,
			uploadedInputIndexSnapshot: pending.uploadedInputIndexSnapshot,
			retryCount: pending.retryCount,
			createdAt: pending.createdAt,
			updatedAt: pending.updatedAt
		};
		writePersistedString(key, JSON.stringify(stored));
	}

	private clearPendingChunkUpload(runId = this.runMeta?.runId) {
		const key = this.getPendingChunkStorageKey(runId);
		if (!key) return;
		removePersistedValue(key);
	}

	private loadPendingChunkUpload(): PendingRunChunkUpload | null {
		if (!this.runMeta) return null;
		const key = this.getPendingChunkStorageKey(this.runMeta.runId);
		if (!key) return null;

		const raw = readPersistedStringSync(key, '');
		if (!raw) return null;

		try {
			const parsed = JSON.parse(raw) as StoredPendingRunChunkUpload;
			if (
				parsed.runId !== this.runMeta.runId ||
				!Array.isArray(parsed.inputs) ||
				!Number.isInteger(parsed.chunkIndex) ||
				!Number.isInteger(parsed.fromTick) ||
				!Number.isInteger(parsed.toTick) ||
				!Number.isInteger(parsed.uploadedInputIndexSnapshot)
			) {
				this.clearPendingChunkUpload(this.runMeta.runId);
				return null;
			}

			return {
				...parsed,
				submitToken: this.runMeta.submitToken,
				retryCount: Number.isInteger(parsed.retryCount) ? parsed.retryCount : 0,
				createdAt: Number.isFinite(parsed.createdAt) ? parsed.createdAt : Date.now(),
				updatedAt: Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : Date.now()
			};
		} catch (err) {
			console.warn('Nao foi possivel restaurar chunk pendente da run.', err);
			this.clearPendingChunkUpload(this.runMeta.runId);
			return null;
		}
	}

	private buildNextPendingRunChunk(currentTick: number): PendingRunChunkUpload | null {
		if (!this.runMeta || !this.session) return null;

		const tickLimit = getRunChunkTargetTickLimit(defaultConfigTickRate(this.runMeta));
		const fromTick = this.lastUploadedTick;
		const toTick = Math.min(currentTick, fromTick + tickLimit);
		if (toTick <= fromTick) return null;

		const inputLog = this.session.getInputLog();
		let uploadedInputIndexSnapshot = this.lastUploadedInputIndex;
		while (
			uploadedInputIndexSnapshot < inputLog.length &&
			inputLog[uploadedInputIndexSnapshot].tick <= toTick
		) {
			uploadedInputIndexSnapshot += 1;
		}

		const now = Date.now();
		return {
			runId: this.runMeta.runId,
			submitToken: this.runMeta.submitToken,
			chunkIndex: this.lastUploadedChunkIndex + 1,
			fromTick,
			toTick,
			initialButtons:
				this.lastUploadedInputIndex > 0
					? (inputLog[this.lastUploadedInputIndex - 1]?.buttons ?? 0)
					: 0,
			inputs: inputLog.slice(this.lastUploadedInputIndex, uploadedInputIndexSnapshot),
			uploadedInputIndexSnapshot,
			retryCount: 0,
			createdAt: now,
			updatedAt: now
		};
	}

	private scheduleRunChunkRetry(pending: PendingRunChunkUpload) {
		const retryDelayTicks = defaultConfigTickRate(this.runMeta) * RUN_CHUNK_RETRY_SECONDS;
		this.nextChunkRetryTick = (this.session?.getTick() ?? pending.toTick) + retryDelayTicks;
	}

	private reportRunChunkUploadFailure(pending: PendingRunChunkUpload, reason: unknown) {
		const status = reason instanceof RunChunkHttpError ? reason.status : 599;
		const responseHeaders = reason instanceof RunChunkHttpError ? reason.responseHeaders : {};
		const message = reason instanceof Error ? reason.message : String(reason);

		void this.getRunClient()
			.submitError?.(
				{
				runId: pending.runId,
				status,
				responseHeaders,
				payload: {
					kind: 'run_chunk_upload_failed',
					message,
					chunkIndex: pending.chunkIndex,
					fromTick: pending.fromTick,
					toTick: pending.toTick,
					initialButtons: pending.initialButtons,
					inputCount: pending.inputs.length,
					retryCount: pending.retryCount,
					createdAt: pending.createdAt,
					updatedAt: pending.updatedAt,
					inputs: pending.inputs
				}
				},
				{ apiBaseUrl: this.getApiBaseUrl() }
			)
			.catch(() => {});
	}

	private recordRunChunkFailure(pending: PendingRunChunkUpload, reason: unknown) {
		const nextRetryCount = pending.retryCount + 1;
		const nextPending = {
			...pending,
			retryCount: nextRetryCount,
			updatedAt: Date.now()
		};

		this.pendingChunkUpload = nextPending;
		this.savePendingChunkUpload(nextPending);

		if (nextRetryCount > RUN_CHUNK_MAX_RETRIES) {
			console.warn('Envio de chunk da run desistiu apos retries.', reason);
			this.chunkUploadFailedPermanently = true;
			this.reportRunChunkUploadFailure(nextPending, reason);
			this.markRunInvalid('Falha ao enviar chunks da run.');
			return;
		}

		console.warn('Nao foi possivel enviar chunk da run.', reason);
		this.scheduleRunChunkRetry(nextPending);
	}

	private maybeUploadRunChunk() {
		if (
			this.registry.get('__offline') === true ||
			!this.runMeta ||
			!this.session ||
			this.isWaitingForRun ||
			this.isGameOver ||
			this.chunkUploadInFlight ||
			this.chunkUploadFailedPermanently
		) {
			return;
		}

		const currentTick = this.session.getTick();
		if (currentTick < this.nextChunkRetryTick) {
			return;
		}

		let pending = this.pendingChunkUpload;
		if (!pending) {
			if (currentTick < this.nextChunkFlushTick) return;
			pending = this.buildNextPendingRunChunk(currentTick);
			if (!pending) return;
			this.pendingChunkUpload = pending;
			this.savePendingChunkUpload(pending);
		}

		this.chunkUploadInFlight = true;

		void this.getRunClient()
			.uploadRunChunk(
			{
				runId: this.runMeta.runId,
				submitToken: this.runMeta.submitToken,
				chunkIndex: pending.chunkIndex,
				fromTick: pending.fromTick,
				toTick: pending.toTick,
				initialButtons: pending.initialButtons,
				inputs: pending.inputs
			},
			{ apiBaseUrl: this.getApiBaseUrl() }
		)
			.then((result) => {
				if (!result.success || result.acceptedChunkIndex !== pending.chunkIndex) {
					this.recordRunChunkFailure(pending, result.reason ?? 'chunk_not_accepted');
					return;
				}

				this.lastUploadedChunkIndex = pending.chunkIndex;
				this.lastUploadedInputIndex = pending.uploadedInputIndexSnapshot;
				this.lastUploadedTick = result.lastValidatedTick ?? pending.toTick;
				this.nextChunkFlushTick = Math.max(
					this.lastUploadedTick + getRunChunkTargetTickLimit(defaultConfigTickRate(this.runMeta)),
					this.lastUploadedTick + 1
				);
				this.nextChunkRetryTick = 0;
				this.lastChunkSentWallTime = Date.now();
				this.pendingChunkUpload = null;
				this.clearPendingChunkUpload(pending.runId);
			})
			.catch((err) => {
				this.recordRunChunkFailure(pending, err);
			})
			.finally(() => {
				this.chunkUploadInFlight = false;
			});
	}

	// Rendering
	private renderFrame(frame: EngineFrame) {
		this.lastScore = frame.score;
		this.worldScene?.setFrame(frame);
		this.updateMusicForFrame(frame);
		this.updateGhostSonar(frame);

		// HUD
		const buffs: string[] = [];
		if (frame.player.shieldActive) buffs.push('escudo');
		if (frame.player.tripleShotActive) buffs.push('tiro 3×');
		if (frame.player.fiveShotActive) buffs.push('tiro 5×');
		if (frame.player.tripleScoreActive) buffs.push('score 3×');
		if (this.debugRunInvalid) buffs.push('DEBUG');
		const status = `Buffs: ${buffs.length ? buffs.join(' · ') : '—'}`;
		const boss = frame.enemies.find((e) => e.kind === EnemyKind.Boss);
		const tickRate = this.runMeta?.tickRate ?? TICK_RATE;
		this.hudScene?.updateHud({
			score: Math.floor(frame.score),
			lives: frame.player.lives,
			tick: frame.tick,
			tickRate,
			status,
			boss: boss ? { hp: boss.hp, maxHp: boss.maxHp } : null,
			ghostCount: frame.ghostKillCount ?? 0
		});
	}

	private updateGhostSonar(frame: EngineFrame) {
		const now = this.time.now;
		const nearest = frame.enemies
			.filter((enemy) => enemy.kind === EnemyKind.Ghost)
			.reduce<number | null>((best, enemy) => {
				const distance = Math.hypot(frame.player.x - enemy.x, frame.player.y - enemy.y);
				return best === null || distance < best ? distance : best;
			}, null);

		if (nearest === null) {
			this.ghostSonarNextPingAt = 0;
			return;
		}

		const proximity = 1 - clamp01(nearest / this.getWorldDiagonal());
		const intervalMs = Math.round(
			GHOST_SONAR_MAX_INTERVAL_MS -
				proximity * (GHOST_SONAR_MAX_INTERVAL_MS - GHOST_SONAR_MIN_INTERVAL_MS)
		);

		if (this.ghostSonarNextPingAt === 0) {
			this.ghostSonarNextPingAt = now;
		}

		if (now < this.ghostSonarNextPingAt) return;

		const rate = GHOST_SONAR_MIN_RATE + proximity * (GHOST_SONAR_MAX_RATE - GHOST_SONAR_MIN_RATE);
		const volume = (0.9 + proximity * 0.9) * this.sfxVolume;

		this.sound.play(AudioKey.GhostSonar, {
			volume,
			rate
		});

		this.ghostSonarNextPingAt = now + intervalMs;
	}

	private playKamikazeCharge() {
		this.stopKamikazeCharge();
		const tickRate = this.runMeta?.tickRate ?? TICK_RATE;
		const durationMs = ((KAMIKAZE_AIM_TICKS + KAMIKAZE_LOCK_TICKS) / tickRate) * 1000;
		const sound = this.sound.add('kamikazeSiren', { loop: false, volume: 0 }) as
			Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound | Phaser.Sound.NoAudioSound;
		sound.play();
		this.kamikazeChargeSound = sound;
		this.kamikazeChargeTween = this.tweens.addCounter({
			from: 0,
			to: 1,
			duration: durationMs,
			ease: 'Linear',
			onUpdate: (tween) => {
				sound.volume = (tween.getValue() ?? 0) * 0.65 * this.sfxVolume;
			}
		});
	}

	private stopKamikazeCharge() {
		if (!this.kamikazeChargeSound) return;
		if (this.kamikazeChargeTween) {
			this.kamikazeChargeTween.stop();
			this.kamikazeChargeTween = undefined;
		}
		this.kamikazeChargeSound.stop();
		this.kamikazeChargeSound.destroy();
		this.kamikazeChargeSound = undefined;
	}

	private handleEvent(ev: EngineEvent) {
		switch (ev.kind) {
			case EngineEventKind.Shot:
				if (ev.source === 'enemy') {
					const key = ev.fast ? AudioKey.EnemyShootFast : AudioKey.EnemyShoot;
					const base = ev.fast ? 0.22 : 0.16;
					this.sound.play(key, { volume: base * this.sfxVolume });
				} else {
					this.sound.play(AudioKey.Shoot, { volume: 0.12 * this.sfxVolume });
				}
				break;

			case EngineEventKind.PlayerHit:
				this.sound.play(AudioKey.Hit, { volume: 1.0 * this.sfxVolume });
				this.cameras.main.shake(90, 0.007);
				break;

			case EngineEventKind.EnemyHit:
				if (ev.enemyKind === EnemyKind.Asteroid) {
					this.sound.play(AudioKey.MeteorHit, { volume: 0.2 * this.sfxVolume });
				}
				if (ev.enemyKind === EnemyKind.Destroyer) {
					this.worldScene?.spawnEnemyDamagePopup(1, ev.x, ev.y);
				}
				break;

			case EngineEventKind.EnemyDestroyed: {
				if (ev.enemyKind === EnemyKind.Asteroid) {
					this.sound.play(AudioKey.MeteorExplode, { volume: 0.3 * this.sfxVolume });
				} else if (ev.enemyKind === EnemyKind.Kamikaze) {
					this.sound.play(AudioKey.KamikazeExplode, { volume: 0.28 * this.sfxVolume });
				} else {
					const base = ev.enemyKind === EnemyKind.Boss ? 0.38 : 0.22;
					this.sound.play(AudioKey.Explosion, { volume: base * this.sfxVolume });
				}
				this.worldScene?.spawnEnemyExplosion(ev.enemyKind, ev.x, ev.y);
				if (ev.points > 0) {
					this.worldScene?.spawnEnemyScorePopup(ev.points, ev.x, ev.y);
				}
				break;
			}

			case EngineEventKind.PowerupCollected:
				this.sound.play(AudioKey.Pickup, { volume: 0.2 * this.sfxVolume });
				break;

			case EngineEventKind.BossSpawned:
				this.sound.play(AudioKey.BossIntro, { volume: 0.24 * this.sfxVolume });
				break;

			case EngineEventKind.KamikazeWarning:
				this.playKamikazeCharge();
				break;

			case EngineEventKind.KamikazeSpawned:
				this.stopKamikazeCharge();
				this.sound.play(AudioKey.KamikazeFlyby, {
					volume: 0.5 * this.sfxVolume,
					rate: 1.12
				});
				break;

			case EngineEventKind.RailgunCharge:
				this.sound.play(AudioKey.RailgunCharge, {
					volume: 0.5 * this.sfxVolume
				});
				break;

			case EngineEventKind.RailgunFire:
				this.sound.play(AudioKey.RailgunFire, {
					volume: 0.75 * this.sfxVolume
				});
				break;

			case EngineEventKind.DestroyerPreparing:
				this.hudScene?.animateGhostsToCenter(ev.x, ev.y);
				break;

			case EngineEventKind.GhostAccumulated:
				this.hudScene?.animateGhostCollected(ev.x, ev.y, ev.count - 1);
				break;

			case EngineEventKind.DestroyerSummoned:
				this.sound.play(AudioKey.DestroyerSummon, { volume: 0.36 * this.sfxVolume });
				this.cameras.main.shake(150, 0.012);
				break;
		}
	}

	// Fim de jogo

	private doGameOver(frame: EngineFrame) {
		this.sound.get(AudioKey.Bgm)?.stop();
		this.sound.get(AudioKey.BossBgm)?.stop();
		this.stopKamikazeCharge();
		this.joystickScene?.reset();
		if (this.scene.isActive('pause')) this.scene.stop('pause');
		if (this.scene.isActive('hud')) this.scene.stop('hud');

		if (!this.runMeta || !this.session) {
			this.scene.start('start');
			return;
		}

		const tickRate = this.runMeta.tickRate || 60;
		const endReason =
			frame.endReason === EndReason.Death
				? EndReason.Death
				: frame.endReason === EndReason.Timeout
					? EndReason.Timeout
					: EndReason.Finished;
		const isOffline = this.registry.get('__offline') === true;

		const gameOverEv = frame.events.find((e) => e.kind === EngineEventKind.GameOver);
		const ghostBonus = gameOverEv && 'ghostBonus' in gameOverEv ? gameOverEv.ghostBonus : undefined;
		const ghostBonusCount = ghostBonus ? Math.round(ghostBonus / 10000) : undefined;

		const data: GameOverData = {
			score: Math.floor(frame.score),
			duration: Math.max(1, Math.floor(this.session.getTick() / tickRate)),
			runId: this.runMeta.runId,
			submitToken: this.runMeta.submitToken,
			inputs: this.session.getInputLog(),
			finalTick: this.session.getTick(),
			endReason,
			invalidRun: this.debugRunInvalid,
			invalidReason: this.debugRunInvalid
				? this.invalidRunReason || 'Modo debugger ativo'
				: undefined,
			ghostBonus,
			ghostBonusCount
		};

		if (isOffline && !this.debugRunInvalid) {
			saveOfflineReplay({
				id: this.runMeta.runId,
				createdAt: new Date().toISOString(),
				runId: this.runMeta.runId,
				seed: this.runMeta.seed,
				engineVersion: this.runMeta.engineVersion,
				config: this.runMeta.config,
				inputs: data.inputs,
				finalTick: data.finalTick,
				score: data.score,
				duration: data.duration,
				endReason: data.endReason
			});
		}

		const hostOnGameOver = this.registry.get('__hostOnGameOver') as
			((payload: GameOverData) => void) | undefined;

		if (hostOnGameOver) {
			hostOnGameOver(data);
			return;
		}

		this.cameras.main.fadeOut(180, 0, 0, 0);
		this.cameras.main.once('camerafadeoutcomplete', () => {
			this.scene.start('gameover', data);
		});
	}

	// UI transiente (loading / erro)

	private showLoadingState(message: string) {
		this.hideTransientUi();
		this.loadingText = this.add
			.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, message, {
				fontFamily: 'Aquire',
				fontSize: uiFont(18),
				color: '#ddecc8'
			})
			.setOrigin(0.5)
			.setDepth(50);
	}

	private showErrorState(message: string) {
		this.hideTransientUi();

		this.errorText = this.add
			.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 28, message, {
				fontFamily: 'Aquire',
				fontSize: uiFont(15),
				color: '#ff8a8a',
				align: 'center',
				wordWrap: { width: GAME_WIDTH - uiPx(80) }
			})
			.setOrigin(0.5)
			.setDepth(50);

		const retryW = uiPx(164);
		const retryH = uiPx(48);
		const retryY = GAME_HEIGHT / 2 + uiPx(34);

		this.retryBg = this.add.graphics().setDepth(50);
		this.retryBg.fillStyle(0x7aa23c, 1);
		this.retryBg.fillRoundedRect(
			GAME_WIDTH / 2 - retryW / 2,
			retryY - retryH / 2,
			retryW,
			retryH,
			999
		);

		this.retryText = this.add
			.text(GAME_WIDTH / 2, retryY, 'Tentar novamente', {
				fontFamily: 'Aquire',
				fontSize: uiFont(15),
				fontStyle: 'bold',
				color: '#07110c'
			})
			.setOrigin(0.5)
			.setDepth(51);

		this.retryZone = this.add
			.zone(GAME_WIDTH / 2, retryY, retryW, retryH)
			.setInteractive({ useHandCursor: true })
			.setDepth(52);

		this.retryZone.on('pointerup', () => {
			void this.beginRun();
		});
	}

	private hideTransientUi() {
		this.loadingText?.destroy();
		this.errorText?.destroy();
		this.retryText?.destroy();
		this.retryBg?.destroy();
		this.retryZone?.destroy();

		this.loadingText = undefined;
		this.errorText = undefined;
		this.retryText = undefined;
		this.retryBg = undefined;
		this.retryZone = undefined;
	}

	private playMusic() {
		this.stopBossMusic();
		if (!this.sound.get('bgm')) {
			this.sound.add('bgm', { loop: true, volume: this.musicVolume });
		}
		const bgm = this.sound.get<
			Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
		>('bgm');
		if (bgm) bgm.volume = this.musicVolume;
		if (bgm && !bgm.isPlaying) bgm.play();
	}

	private updateMusicForFrame(frame: EngineFrame) {
		const bgm = this.sound.get<
			Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
		>(AudioKey.Bgm);
		const bossBgm = this.sound.get<
			Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
		>(AudioKey.BossBgm);

		if (frame.blackHole?.active) {
			const nextVolume =
				this.musicVolume * (1 - Math.min(1, Math.max(0, frame.blackHole.progress)));
			if (bgm) {
				bgm.volume = nextVolume;
				if (!bgm.isPlaying) bgm.play();
			}
			if (bossBgm?.isPlaying) bossBgm.volume = 0;
			this.bossBgmStarted = false;
			return;
		}

		if (frame.blackHole?.complete || frame.backgroundTheme === 'boss') {
			if (bgm?.isPlaying) bgm.stop();
			if (!bossBgm) {
				this.sound.add(AudioKey.BossBgm, { loop: true, volume: this.musicVolume });
			}
			const currentBossBgm = this.sound.get<
				Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
			>(AudioKey.BossBgm);
			if (currentBossBgm) {
				currentBossBgm.volume = this.musicVolume;
				if (!currentBossBgm.isPlaying) currentBossBgm.play();
			}
			this.bossBgmStarted = true;
			return;
		}

		if (bgm) bgm.volume = this.musicVolume;
		if (bossBgm?.isPlaying) bossBgm.stop();
		this.bossBgmStarted = false;
	}

	private stopBossMusic() {
		const bossBgm = this.sound.get<
			Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
		>(AudioKey.BossBgm);
		if (bossBgm?.isPlaying) bossBgm.stop();
	}

	private setMusicVolume(value: number) {
		this.musicVolume = clamp01(value);
		const bgm = this.sound.get<
			Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
		>('bgm');
		if (bgm) bgm.volume = this.musicVolume;
		const bossBgm = this.sound.get<
			Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
		>(AudioKey.BossBgm);
		if (bossBgm) bossBgm.volume = this.musicVolume;
		writePersistedNumber(LS_MUSIC_VOL_KEY, this.musicVolume);
	}

	private setSfxVolume(value: number) {
		this.sfxVolume = clamp01(value);
		writePersistedNumber(LS_SFX_VOL_KEY, this.sfxVolume);
	}
}
