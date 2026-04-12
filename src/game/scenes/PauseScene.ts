import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { uiFont, uiPx } from '../ui';

export type PauseSceneFlags = {
	showCollisionDebug: boolean;
	showFps: boolean;
	musicVolume: number;
	sfxVolume: number;
	debugInvincible: boolean;
	debugRunInvalid: boolean;
	debugScore: number;
	controlScheme: 'joystick' | 'areas';
};

export type PauseSceneData = {
	getRunExpiryInfo?: () => { expiresAt: number } | null;
	getFlags?: () => PauseSceneFlags;
	onTogglePause?: () => void;
	onToggleCollision?: () => void;
	onToggleFps?: () => void;
	onToggleDebugInvincible?: () => void;
	onToggleControlScheme?: () => void;
	onSetMusicVolume?: (value: number) => void;
	onSetSfxVolume?: (value: number) => void;
	onSetDebugScore?: (value: number) => void;
};

export class PauseScene extends Phaser.Scene {
	private sceneData: PauseSceneData = {};
	private pauseHitboxLabel?: Phaser.GameObjects.Text;
	private pauseFpsLabel?: Phaser.GameObjects.Text;
	private pauseDebugLabel?: Phaser.GameObjects.Text;
	private pauseControlLabel?: Phaser.GameObjects.Text;
	private pauseDebugNote?: Phaser.GameObjects.Text;
	private expiryText?: Phaser.GameObjects.Text;
	private musicSlider?: {
		label: Phaser.GameObjects.Text;
		track: Phaser.GameObjects.Rectangle;
		fill: Phaser.GameObjects.Rectangle;
		knob: Phaser.GameObjects.Arc;
		leftX: number;
		width: number;
		setValue: (value: number, notify?: boolean) => void;
	};
	private sfxSlider?: {
		label: Phaser.GameObjects.Text;
		track: Phaser.GameObjects.Rectangle;
		fill: Phaser.GameObjects.Rectangle;
		knob: Phaser.GameObjects.Arc;
		leftX: number;
		width: number;
		setValue: (value: number, notify?: boolean) => void;
	};
	private debugScoreSlider?: {
		label: Phaser.GameObjects.Text;
		track: Phaser.GameObjects.Rectangle;
		fill: Phaser.GameObjects.Rectangle;
		knob: Phaser.GameObjects.Arc;
		leftX: number;
		width: number;
		setValue: (value: number, notify?: boolean) => void;
	};
	private debugScoreObjects: Phaser.GameObjects.GameObject[] = [];
	private activeSlider: ((pointer: Phaser.Input.Pointer) => void) | null = null;

	constructor() {
		super('pause');
	}

	init(data: PauseSceneData) {
		this.sceneData = data ?? {};
	}

	create() {
		const panelCenterX = GAME_WIDTH / 2;
		const panelCenterY = GAME_HEIGHT / 2;

		// Tudo deriva dessa âncora vertical.
		// Se quiser subir/descer o conjunto inteiro, mexe aqui.
		const pauseButtonYOffset = -uiPx(64);

		const pauseCx = panelCenterX;
		const pauseCy = panelCenterY + pauseButtonYOffset;
		const r = uiPx(44);

		const bg = this.add
			.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040a14, 0.55)
			.setDepth(40);

		const circle = this.add.graphics().setAlpha(0.4).setDepth(41);
		const redrawPauseCircle = (hovered: boolean) => {
			circle.clear();
			circle.fillStyle(hovered ? 0x2d421b : 0x1b2a12, 1);
			circle.lineStyle(2, 0x8db34b, 1);
			circle.fillCircle(pauseCx, pauseCy, r);
			circle.strokeCircle(pauseCx, pauseCy, r);
		};
		redrawPauseCircle(false);

		const triSize = uiPx(22);
		const triX = pauseCx + uiPx(5);
		const triangle = this.add.graphics().setDepth(41);
		triangle.fillStyle(0xb8de6b, 1);
		triangle.fillTriangle(
			triX - triSize * 0.5,
			pauseCy - triSize,
			triX - triSize * 0.5,
			pauseCy + triSize,
			triX + triSize,
			pauseCy
		);

		const zone = this.add
			.zone(pauseCx, pauseCy, r * 2, r * 2)
			.setDepth(42)
			.setInteractive({ useHandCursor: true });

		zone.on('pointerover', () => redrawPauseCircle(true));
		zone.on('pointerout', () => redrawPauseCircle(false));
		zone.on('pointerup', () => this.sceneData.onTogglePause?.());

		const makeButton = (y: number, label: string, onClick: () => void) => {
			const w = uiPx(220);
			const h = uiPx(38);

			const btnBg = this.add
				.rectangle(panelCenterX, y, w, h, 0x0b1426, 1)
				.setStrokeStyle(1, 0x8db34b, 1)
				.setAlpha(0.4)
				.setDepth(41);

			const btnLabel = this.add
				.text(panelCenterX, y, label, {
					fontFamily: 'Aquire',
					fontSize: uiFont(13),
					fontStyle: 'bold',
					color: '#ddecc8'
				})
				.setOrigin(0.5, 0.5)
				.setDepth(42);

			const btnZone = this.add
				.zone(panelCenterX, y, w, h)
				.setDepth(43)
				.setInteractive({ useHandCursor: true });

			btnZone.on('pointerover', () => btnBg.setFillStyle(0x132235, 1));
			btnZone.on('pointerout', () => btnBg.setFillStyle(0x0b1426, 1));
			btnZone.on('pointerup', onClick);

			return { btnBg, btnLabel, btnZone };
		};

		const makeSlider = (
			y: number,
			label: string,
			getValue: () => number,
			onChange: (value: number) => void,
			formatLabel?: (value: number) => string
		) => {
			const w = uiPx(220);
			const h = uiPx(10);
			const knobR = uiPx(7);
			const leftX = panelCenterX - w / 2;
			const value = Phaser.Math.Clamp(getValue(), 0, 1);

			const labelText = this.add
				.text(panelCenterX, y - uiPx(26), '', {
					fontFamily: 'Aquire',
					fontSize: uiFont(12),
					fontStyle: 'bold',
					color: '#ddecc8'
				})
				.setOrigin(0.5, 0.0)
				.setDepth(41);

			const track = this.add
				.rectangle(panelCenterX, y, w, h, 0x0b1426, 1)
				.setStrokeStyle(1, 0x8db34b, 1)
				.setAlpha(0.4)
				.setDepth(41);

			const fill = this.add
				.rectangle(leftX, y, w * value, h, 0x8db34b, 1)
				.setOrigin(0, 0.5)
				.setAlpha(0.4)
				.setDepth(42);

			const knob = this.add.circle(leftX + w * value, y, knobR, 0xb8de6b, 1).setDepth(43);

			const zone = this.add
				.zone(panelCenterX, y, w, h * 3)
				.setDepth(44)
				.setInteractive({ useHandCursor: true });

			const defaultFormat = (v: number) => `${label}: ${Math.round(v * 100)}%`;
			const fmt = formatLabel ?? defaultFormat;

			const setValue = (next: number, notify = true) => {
				const clamped = Phaser.Math.Clamp(next, 0, 1);
				fill.width = w * clamped;
				knob.x = leftX + w * clamped;
				labelText.setText(fmt(clamped));
				if (notify) onChange(clamped);
			};

			labelText.setText(fmt(value));

			const updateFromPointer = (pointer: Phaser.Input.Pointer) => {
				const t = (pointer.x - leftX) / w;
				setValue(t);
			};

			zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
				this.activeSlider = updateFromPointer;
				updateFromPointer(pointer);
			});

			return { track, fill, knob, label: labelText, setValue, leftX, width: w };
		};

		this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
			this.activeSlider?.(pointer);
		});
		this.input.on('pointerup', () => {
			this.activeSlider = null;
		});

		const expiryTextY = panelCenterY - uiPx(128);
		const sliderStartY = panelCenterY + uiPx(10);
		const sliderGap = uiPx(46);
		const btnStartY = sliderStartY + sliderGap * 2 + uiPx(8);
		const btnGap = uiPx(12);
		const btnStep = uiPx(38) + btnGap;

		const musicSlider = makeSlider(
			sliderStartY,
			'Música',
			() => this.getMusicVolume(),
			(value) => {
				this.sceneData.onSetMusicVolume?.(value);
			}
		);

		const sfxSlider = makeSlider(
			sliderStartY + sliderGap,
			'Efeitos',
			() => this.getSfxVolume(),
			(value) => {
				this.sceneData.onSetSfxVolume?.(value);
			}
		);

		const controlBtn = this.sceneData.onToggleControlScheme
			? makeButton(btnStartY, this.getControlLabel(), () => {
					this.sceneData.onToggleControlScheme?.();
					this.refreshLabels();
				})
			: null;

		const hitboxBtn = makeButton(
			btnStartY + (controlBtn ? btnStep : 0),
			this.getHitboxLabel(),
			() => {
				this.sceneData.onToggleCollision?.();
				this.refreshLabels();
			}
		);

		const fpsBtn = makeButton(
			btnStartY + (controlBtn ? btnStep * 2 : btnStep),
			this.getFpsLabel(),
			() => {
				this.sceneData.onToggleFps?.();
				this.refreshLabels();
			}
		);

		const debugBtn = this.sceneData.onToggleDebugInvincible
			? makeButton(
					btnStartY + (controlBtn ? btnStep * 3 : btnStep * 2),
					this.getDebugLabel(),
					() => {
						this.sceneData.onToggleDebugInvincible?.();
						this.refreshLabels();
					}
				)
			: null;

		let debugNote: Phaser.GameObjects.Text | undefined;
		if (debugBtn) {
			debugNote = this.add
				.text(panelCenterX, debugBtn.btnLabel.y + uiPx(24), this.getDebugNote(), {
					fontFamily: 'Aquire',
					fontSize: uiFont(14),
					color: '#ff9944',
					align: 'center',
					wordWrap: { width: uiPx(240) }
				})
				.setOrigin(0.5, 0.0)
				.setDepth(42);
		}

		const DEBUG_SCORE_MAX = 300_000;
		const flags = this.getFlags();
		this.debugScoreObjects = [];

		if (flags.debugInvincible && this.sceneData.onSetDebugScore) {
			const scoreSliderY = debugNote
				? debugNote.getBounds().bottom + uiPx(36)
				: btnStartY + btnStep * 3;

			const scoreSlider = makeSlider(
				scoreSliderY,
				'Score',
				() => flags.debugScore / DEBUG_SCORE_MAX,
				(t) => {
					this.sceneData.onSetDebugScore?.(Math.round(t * DEBUG_SCORE_MAX));
				},
				(t) => `Score: ${Math.round(t * DEBUG_SCORE_MAX).toLocaleString('pt-BR')}`
			);

			this.debugScoreSlider = scoreSlider;
			this.debugScoreObjects.push(
				scoreSlider.label,
				scoreSlider.track,
				scoreSlider.fill,
				scoreSlider.knob
			);
		}

		this.musicSlider = musicSlider;
		this.sfxSlider = sfxSlider;
		this.pauseControlLabel = controlBtn?.btnLabel;
		this.pauseHitboxLabel = hitboxBtn.btnLabel;
		this.pauseFpsLabel = fpsBtn.btnLabel;
		this.pauseDebugLabel = debugBtn?.btnLabel;
		this.pauseDebugNote = debugNote;

		const expiryObjects: Phaser.GameObjects.GameObject[] = [];
		if (this.sceneData.getRunExpiryInfo) {
			const expiryText = this.add
				.text(panelCenterX, expiryTextY, '', {
					fontFamily: 'Aquire',
					fontSize: uiFont(11),
					color: '#ffcc44',
					align: 'center'
				})
				.setOrigin(0.5, 1)
				.setDepth(42);

			this.expiryText = expiryText;
			expiryObjects.push(expiryText);

			const updateExpiry = () => {
				if (!this.expiryText) return;

				const currentExpiryInfo = this.sceneData.getRunExpiryInfo?.();
				if (!currentExpiryInfo) {
					this.expiryText.setText('');
					return;
				}

				const msLeft = currentExpiryInfo.expiresAt - Date.now();

				if (msLeft <= 0) {
					this.expiryText.setText('Partida expirada por inatividade');
				} else {
					const minsLeft = Math.ceil(msLeft / 60_000);
					this.expiryText.setText(`Partida expira em ${minsLeft} min se inativo`);
				}
			};

			updateExpiry();
			this.time.addEvent({ delay: 10_000, callback: updateExpiry, loop: true });
		}

		this.add
			.container(0, 0, [
				bg,
				circle,
				triangle,
				zone,
				musicSlider.label,
				musicSlider.track,
				musicSlider.fill,
				musicSlider.knob,
				sfxSlider.label,
				sfxSlider.track,
				sfxSlider.fill,
				sfxSlider.knob,
				...(controlBtn ? [controlBtn.btnBg, controlBtn.btnLabel, controlBtn.btnZone] : []),
				hitboxBtn.btnBg,
				hitboxBtn.btnLabel,
				hitboxBtn.btnZone,
				fpsBtn.btnBg,
				fpsBtn.btnLabel,
				fpsBtn.btnZone,
				...(debugBtn ? [debugBtn.btnBg, debugBtn.btnLabel, debugBtn.btnZone] : []),
				...(debugNote ? [debugNote] : []),
				...this.debugScoreObjects,
				...expiryObjects
			])
			.setDepth(40);
	}

	public refreshLabels() {
		this.updateSliderVisuals();
		if (this.pauseControlLabel) {
			this.pauseControlLabel.setText(this.getControlLabel());
			this.pauseControlLabel.setOrigin(0.5);
		}
		if (this.pauseHitboxLabel) {
			this.pauseHitboxLabel.setText(this.getHitboxLabel());
			this.pauseHitboxLabel.setOrigin(0.5);
		}
		if (this.pauseFpsLabel) {
			this.pauseFpsLabel.setText(this.getFpsLabel());
			this.pauseFpsLabel.setOrigin(0.5);
		}
		if (this.pauseDebugLabel) {
			this.pauseDebugLabel.setText(this.getDebugLabel());
			this.pauseDebugLabel.setOrigin(0.5);
		}
		if (this.pauseDebugNote) {
			this.pauseDebugNote.setText(this.getDebugNote());
			this.pauseDebugNote.setOrigin(0.5, 0.0);
		}
	}

	private getFlags(): PauseSceneFlags {
		return (
			this.sceneData.getFlags?.() ?? {
				showCollisionDebug: false,
				showFps: false,
				musicVolume: 0.22,
				sfxVolume: 1,
				debugInvincible: false,
				debugRunInvalid: false,
				debugScore: 0,
				controlScheme: 'joystick' as const
			}
		);
	}

	private getControlLabel() {
		const { controlScheme } = this.getFlags();
		return controlScheme === 'areas' ? 'Controle: Áreas' : 'Controle: Joystick';
	}

	private getHitboxLabel() {
		const { showCollisionDebug } = this.getFlags();
		return showCollisionDebug ? 'Colisões: ON' : 'Colisões: OFF';
	}

	private getFpsLabel() {
		const { showFps } = this.getFlags();
		return showFps ? 'FPS: ON' : 'FPS: OFF';
	}

	private getDebugLabel() {
		const { debugInvincible } = this.getFlags();
		return debugInvincible ? 'Debug: ON (invencível)' : 'Debug: OFF';
	}

	private getDebugNote() {
		const { debugInvincible, debugRunInvalid } = this.getFlags();
		if (debugInvincible || debugRunInvalid) {
			return 'Debugger ativo: run inválida. Score não vai pro leaderboard.';
		}
		return 'Feature de debugger: ativa invencibilidade e invalida a run.';
	}

	private getMusicVolume() {
		return this.getFlags().musicVolume;
	}

	private getSfxVolume() {
		return this.getFlags().sfxVolume;
	}

	private updateSliderVisuals() {
		this.musicSlider?.setValue(this.getMusicVolume(), false);
		this.sfxSlider?.setValue(this.getSfxVolume(), false);
	}
}
