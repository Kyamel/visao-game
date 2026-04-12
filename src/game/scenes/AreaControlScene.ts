import Phaser from 'phaser';
import { InputBits } from '$lib/engine/types';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { uiPx } from '../ui';

export type AreaControlSceneData = {
	getEnabled?: () => boolean;
	isBlocked?: (x: number, y: number) => boolean;
};

const BOTTOM_Y = GAME_HEIGHT / 2;
const CX = GAME_WIDTH / 2;
const CY = GAME_HEIGHT * 0.75;
const DEAD_ZONE_RADIUS = uiPx(32);

type ArrowDir =
	| 'left'
	| 'right'
	| 'up'
	| 'down'
	| 'upLeft'
	| 'upRight'
	| 'downLeft'
	| 'downRight';

type DirectionSector = {
	bits: number;
	start: number;
	end: number;
	arrowDir: ArrowDir;
	arrowX: number;
	arrowY: number;
};

type ActivePointerData = {
	bits: number;
	touchedAt: number;
};

function normalizeAngle(angle: number): number {
	const twoPi = Math.PI * 2;
	let a = angle % twoPi;
	if (a < 0) a += twoPi;
	return a;
}

function isAngleInSector(angle: number, start: number, end: number): boolean {
	if (start <= end) {
		return angle >= start && angle < end;
	}
	return angle >= start || angle < end;
}

function isInDeadZone(x: number, y: number): boolean {
	const dx = x - CX;
	const dy = y - CY;
	return dx * dx + dy * dy < DEAD_ZONE_RADIUS * DEAD_ZONE_RADIUS;
}

function directionFromPoint(x: number, y: number): number {
	const dx = x - CX;
	const dy = y - CY;

	if (dx === 0 && dy === 0) return 0;

	// Canvas:
	// 0 = direita
	// PI/2 = baixo
	// PI = esquerda
	// 3PI/2 = cima
	const angle = normalizeAngle(Math.atan2(dy, dx));

	const step = Math.PI / 4; // 45°
	const half = step / 2; // 22.5°

	if (isAngleInSector(angle, normalizeAngle(-half), half)) {
		return InputBits.Right;
	}
	if (isAngleInSector(angle, half, half + step)) {
		return InputBits.Right | InputBits.Down;
	}
	if (isAngleInSector(angle, half + step, half + step * 2)) {
		return InputBits.Down;
	}
	if (isAngleInSector(angle, half + step * 2, half + step * 3)) {
		return InputBits.Left | InputBits.Down;
	}
	if (isAngleInSector(angle, half + step * 3, half + step * 4)) {
		return InputBits.Left;
	}
	if (isAngleInSector(angle, half + step * 4, half + step * 5)) {
		return InputBits.Left | InputBits.Up;
	}
	if (isAngleInSector(angle, half + step * 5, half + step * 6)) {
		return InputBits.Up;
	}

	return InputBits.Right | InputBits.Up;
}

export class AreaControlScene extends Phaser.Scene {
	private sceneData: AreaControlSceneData = {};
	private zoneGraphics?: Phaser.GameObjects.Graphics;

	// Todos os dedos atualmente válidos
	private activePointers = new Map<number, ActivePointerData>();

	// Último dedo tocado que tem prioridade de controle
	private controllingPointerId: number | null = null;

	// contador incremental para saber qual dedo foi o mais recente
	private touchOrder = 0;

	constructor() {
		super('areacontrol');
	}

	init(data: AreaControlSceneData) {
		this.sceneData = data ?? {};
	}

	create() {
		this.input.addPointer(3);

		this.zoneGraphics = this.add.graphics().setDepth(20);
		this.drawZones(0);

		this.input.on('pointerdown', this.onDown, this);
		this.input.on('pointermove', this.onMove, this);
		this.input.on('pointerup', this.onUp, this);
		this.input.on('pointerupoutside', this.onUp, this);

		this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
			this.input.off('pointerdown', this.onDown, this);
			this.input.off('pointermove', this.onMove, this);
			this.input.off('pointerup', this.onUp, this);
			this.input.off('pointerupoutside', this.onUp, this);
		});
	}

	update() {
		if (!this.isEnabled() && this.activePointers.size > 0) {
			this.reset();
		}
	}

	public reset() {
		this.activePointers.clear();
		this.controllingPointerId = null;
		this.touchOrder = 0;
		this.drawZones(0);
	}

	public getInputBits(): number {
		if (this.controllingPointerId == null) return 0;
		return this.activePointers.get(this.controllingPointerId)?.bits ?? 0;
	}

	private isEnabled(): boolean {
		return this.sceneData.getEnabled?.() ?? true;
	}

	private getSectors(): DirectionSector[] {
		const radius = uiPx(108);
		const diag = radius * 0.78;

		const step = Math.PI / 4;
		const half = step / 2;

		return [
			{
				bits: InputBits.Right,
				start: normalizeAngle(-half),
				end: normalizeAngle(half),
				arrowDir: 'right',
				arrowX: CX + radius,
				arrowY: CY
			},
			{
				bits: InputBits.Right | InputBits.Down,
				start: normalizeAngle(half),
				end: normalizeAngle(half + step),
				arrowDir: 'downRight',
				arrowX: CX + diag,
				arrowY: CY + diag
			},
			{
				bits: InputBits.Down,
				start: normalizeAngle(half + step),
				end: normalizeAngle(half + step * 2),
				arrowDir: 'down',
				arrowX: CX,
				arrowY: CY + radius
			},
			{
				bits: InputBits.Left | InputBits.Down,
				start: normalizeAngle(half + step * 2),
				end: normalizeAngle(half + step * 3),
				arrowDir: 'downLeft',
				arrowX: CX - diag,
				arrowY: CY + diag
			},
			{
				bits: InputBits.Left,
				start: normalizeAngle(half + step * 3),
				end: normalizeAngle(half + step * 4),
				arrowDir: 'left',
				arrowX: CX - radius,
				arrowY: CY
			},
			{
				bits: InputBits.Left | InputBits.Up,
				start: normalizeAngle(half + step * 4),
				end: normalizeAngle(half + step * 5),
				arrowDir: 'upLeft',
				arrowX: CX - diag,
				arrowY: CY - diag
			},
			{
				bits: InputBits.Up,
				start: normalizeAngle(half + step * 5),
				end: normalizeAngle(half + step * 6),
				arrowDir: 'up',
				arrowX: CX,
				arrowY: CY - radius
			},
			{
				bits: InputBits.Right | InputBits.Up,
				start: normalizeAngle(half + step * 6),
				end: normalizeAngle(half + step * 7),
				arrowDir: 'upRight',
				arrowX: CX + diag,
				arrowY: CY - diag
			}
		];
	}

	private drawZones(activeBits: number) {
		const g = this.zoneGraphics;
		if (!g) return;

		g.clear();

		const left = 0;
		const right = GAME_WIDTH;
		const top = BOTTOM_Y;
		const bottom = GAME_HEIGHT;
		const outerRadius = Math.max(GAME_WIDTH, GAME_HEIGHT) * 1.5;

		const sectors = this.getSectors();
		const maskShape = this.make.graphics({ x: 0, y: 0 }, false);
		maskShape.fillRect(left, top, right - left, bottom - top);
		const mask = maskShape.createGeometryMask();

		g.setMask(mask);

		for (const sector of sectors) {
			const active = activeBits === sector.bits;

			g.fillStyle(active ? 0x8db34b : 0xffffff, active ? 0.12 : 0.028);
			g.lineStyle(1, active ? 0x8db34b : 0xffffff, active ? 0.32 : 0.08);

			const innerStartX = CX + Math.cos(sector.start) * DEAD_ZONE_RADIUS;
			const innerStartY = CY + Math.sin(sector.start) * DEAD_ZONE_RADIUS;

			const outerEndX = CX + Math.cos(sector.end) * outerRadius;
			const outerEndY = CY + Math.sin(sector.end) * outerRadius;
			const outerStartX = CX + Math.cos(sector.start) * outerRadius;
			const outerStartY = CY + Math.sin(sector.start) * outerRadius;

			g.beginPath();
			g.moveTo(innerStartX, innerStartY);
			g.arc(CX, CY, DEAD_ZONE_RADIUS, sector.start, sector.end, false);
			g.lineTo(outerEndX, outerEndY);
			g.lineTo(outerStartX, outerStartY);
			g.closePath();
			g.fillPath();
			g.strokePath();

			// linha radial inicial
			g.lineStyle(1, active ? 0x8db34b : 0xffffff, active ? 0.15 : 0.04);
			g.beginPath();
			g.moveTo(innerStartX, innerStartY);
			g.lineTo(outerStartX, outerStartY);
			g.strokePath();
		}

		g.clearMask();

		// dead zone central
		g.fillStyle(0xff0000, 0.05);
		g.lineStyle(1, 0xff0000, 0.16);
		g.beginPath();
		g.arc(CX, CY, DEAD_ZONE_RADIUS, 0, Math.PI * 2);
		g.closePath();
		g.fillPath();
		g.strokePath();

		// anel visual externo
		g.lineStyle(1, 0xffffff, 0.05);
		g.beginPath();
		g.arc(CX, CY, uiPx(112), 0, Math.PI * 2);
		g.strokePath();

		// 8 setas
		const s = uiPx(14);
		for (const sector of sectors) {
			const active = activeBits === sector.bits;
			this.drawArrow(
				g,
				sector.arrowX,
				sector.arrowY,
				sector.arrowDir,
				s,
				active ? 0xb8de6b : 0xffffff,
				active ? 0.72 : 0.18
			);
		}
	}

	private drawArrow(
		g: Phaser.GameObjects.Graphics,
		x: number,
		y: number,
		dir: ArrowDir,
		s: number,
		color: number,
		alpha: number
	) {
		g.fillStyle(color, alpha);
		g.beginPath();

		switch (dir) {
			case 'left':
				g.moveTo(x - s, y);
				g.lineTo(x + s * 0.55, y - s * 0.7);
				g.lineTo(x + s * 0.55, y + s * 0.7);
				break;

			case 'right':
				g.moveTo(x + s, y);
				g.lineTo(x - s * 0.55, y - s * 0.7);
				g.lineTo(x - s * 0.55, y + s * 0.7);
				break;

			case 'up':
				g.moveTo(x, y - s);
				g.lineTo(x - s * 0.7, y + s * 0.55);
				g.lineTo(x + s * 0.7, y + s * 0.55);
				break;

			case 'down':
				g.moveTo(x, y + s);
				g.lineTo(x - s * 0.7, y - s * 0.55);
				g.lineTo(x + s * 0.7, y - s * 0.55);
				break;

			case 'upLeft':
				g.moveTo(x - s * 0.85, y - s * 0.85);
				g.lineTo(x + s * 0.3, y - s * 0.2);
				g.lineTo(x - s * 0.2, y + s * 0.3);
				break;

			case 'upRight':
				g.moveTo(x + s * 0.85, y - s * 0.85);
				g.lineTo(x + s * 0.2, y + s * 0.3);
				g.lineTo(x - s * 0.3, y - s * 0.2);
				break;

			case 'downLeft':
				g.moveTo(x - s * 0.85, y + s * 0.85);
				g.lineTo(x + s * 0.3, y + s * 0.2);
				g.lineTo(x - s * 0.2, y - s * 0.3);
				break;

			case 'downRight':
				g.moveTo(x + s * 0.85, y + s * 0.85);
				g.lineTo(x - s * 0.3, y + s * 0.2);
				g.lineTo(x + s * 0.2, y - s * 0.3);
				break;
		}

		g.closePath();
		g.fillPath();
	}

	private pickLatestActivePointerId(): number | null {
		let latestId: number | null = null;
		let latestTouchedAt = -1;

		for (const [id, data] of this.activePointers.entries()) {
			if (data.touchedAt > latestTouchedAt) {
				latestTouchedAt = data.touchedAt;
				latestId = id;
			}
		}

		return latestId;
	}

	private onDown(pointer: Phaser.Input.Pointer) {
		if (!this.isEnabled()) return;

		const x = pointer.worldX;
		const y = pointer.worldY;

		if (y < BOTTOM_Y) return;
		if (isInDeadZone(x, y)) return;
		if (this.sceneData.isBlocked?.(x, y)) return;

		const bits = directionFromPoint(x, y);
		if (!bits) return;

		this.touchOrder += 1;

		this.activePointers.set(pointer.id, {
			bits,
			touchedAt: this.touchOrder
		});

		// último dedo tocado sempre assume
		this.controllingPointerId = pointer.id;

		this.drawZones(bits);
	}

	private onMove(pointer: Phaser.Input.Pointer) {
		const current = this.activePointers.get(pointer.id);
		if (!current) return;

		const x = pointer.worldX;
		const y = pointer.worldY;

		const bits = y < BOTTOM_Y || isInDeadZone(x, y) ? 0 : directionFromPoint(x, y);

		current.bits = bits;
		this.activePointers.set(pointer.id, current);

		// redesenha usando sempre o dedo controlador atual
		this.drawZones(this.getInputBits());
	}

	private onUp(pointer: Phaser.Input.Pointer) {
		if (!this.activePointers.has(pointer.id)) return;

		const wasController = this.controllingPointerId === pointer.id;
		this.activePointers.delete(pointer.id);

		if (wasController) {
			this.controllingPointerId = this.pickLatestActivePointerId();
		}

		this.drawZones(this.getInputBits());
	}
}