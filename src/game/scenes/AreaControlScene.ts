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

type DirectionSector = {
	bits: number;
	start: number;
	end: number;
	label: string;
	arrowDir: 'left' | 'right' | 'up' | 'down' | 'upLeft' | 'upRight' | 'downLeft' | 'downRight';
	arrowX: number;
	arrowY: number;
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
	const distSq = dx * dx + dy * dy;
	return distSq < DEAD_ZONE_RADIUS * DEAD_ZONE_RADIUS;
}

function directionFromPoint(x: number, y: number): number {
	const dx = x - CX;
	const dy = y - CY;

	if (dx === 0 && dy === 0) return 0;

	// Corrige para sistema angular do canvas:
	// 0 = direita, PI/2 = baixo, PI = esquerda, 3PI/2 = cima
	const angle = normalizeAngle(Math.atan2(dy, dx));

	const step = Math.PI / 4; // 45°
	const half = step / 2; // 22.5°

	// Ordem angular:
	// Right, DownRight, Down, DownLeft, Left, UpLeft, Up, UpRight
	if (isAngleInSector(angle, 0 - half + Math.PI * 2, half)) {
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
	private activePointers = new Map<number, number>();
	private zoneGraphics?: Phaser.GameObjects.Graphics;

	constructor() {
		super('areacontrol');
	}

	init(data: AreaControlSceneData) {
		this.sceneData = data ?? {};
	}

	create() {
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
		this.drawZones(0);
	}

	public getInputBits(): number {
		let bits = 0;
		for (const b of this.activePointers.values()) bits |= b;
		return bits;
	}

	private isEnabled(): boolean {
		return this.sceneData.getEnabled?.() ?? true;
	}

	private getSectors(): DirectionSector[] {
		const radius = uiPx(110);
		const diag = radius * 0.78;

		const step = Math.PI / 4;
		const half = step / 2;

		return [
			{
				bits: InputBits.Right,
				start: normalizeAngle(-half),
				end: normalizeAngle(half),
				label: 'right',
				arrowDir: 'right',
				arrowX: CX + radius,
				arrowY: CY
			},
			{
				bits: InputBits.Right | InputBits.Down,
				start: normalizeAngle(half),
				end: normalizeAngle(half + step),
				label: 'downRight',
				arrowDir: 'downRight',
				arrowX: CX + diag,
				arrowY: CY + diag
			},
			{
				bits: InputBits.Down,
				start: normalizeAngle(half + step),
				end: normalizeAngle(half + step * 2),
				label: 'down',
				arrowDir: 'down',
				arrowX: CX,
				arrowY: CY + radius
			},
			{
				bits: InputBits.Left | InputBits.Down,
				start: normalizeAngle(half + step * 2),
				end: normalizeAngle(half + step * 3),
				label: 'downLeft',
				arrowDir: 'downLeft',
				arrowX: CX - diag,
				arrowY: CY + diag
			},
			{
				bits: InputBits.Left,
				start: normalizeAngle(half + step * 3),
				end: normalizeAngle(half + step * 4),
				label: 'left',
				arrowDir: 'left',
				arrowX: CX - radius,
				arrowY: CY
			},
			{
				bits: InputBits.Left | InputBits.Up,
				start: normalizeAngle(half + step * 4),
				end: normalizeAngle(half + step * 5),
				label: 'upLeft',
				arrowDir: 'upLeft',
				arrowX: CX - diag,
				arrowY: CY - diag
			},
			{
				bits: InputBits.Up,
				start: normalizeAngle(half + step * 5),
				end: normalizeAngle(half + step * 6),
				label: 'up',
				arrowDir: 'up',
				arrowX: CX,
				arrowY: CY - radius
			},
			{
				bits: InputBits.Right | InputBits.Up,
				start: normalizeAngle(half + step * 6),
				end: normalizeAngle(half + step * 7),
				label: 'upRight',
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

		const top = BOTTOM_Y;
		const bottom = GAME_HEIGHT;
		const left = 0;
		const right = GAME_WIDTH;
		const outerRadius = Math.max(GAME_WIDTH, GAME_HEIGHT);

		// Define a área de recorte usando um GeometryMask
		const maskShape = this.make.graphics({ x: 0, y: 0 }, false);
		maskShape.fillStyle(0xffffff, 1);
		maskShape.fillRect(left, top, right - left, bottom - top);
		g.setMask(maskShape.createGeometryMask());

		const sectors = this.getSectors();

		for (const sector of sectors) {
			const active = (activeBits & sector.bits) === sector.bits;

			g.fillStyle(active ? 0x8db34b : 0xffffff, active ? 0.11 : 0.028);
			g.lineStyle(1, active ? 0x8db34b : 0xffffff, active ? 0.32 : 0.08);

			g.beginPath();
			g.moveTo(
				CX + Math.cos(sector.start) * DEAD_ZONE_RADIUS,
				CY + Math.sin(sector.start) * DEAD_ZONE_RADIUS
			);

			g.arc(CX, CY, DEAD_ZONE_RADIUS, sector.start, sector.end, false);

			g.lineTo(
				CX + Math.cos(sector.end) * outerRadius,
				CY + Math.sin(sector.end) * outerRadius
			);

			g.lineTo(
				CX + Math.cos(sector.start) * outerRadius,
				CY + Math.sin(sector.start) * outerRadius
			);

			g.closePath();
			g.fillPath();
			g.strokePath();
		}

		// círculo da dead zone
		g.fillStyle(0xff0000, 0.05);
		g.lineStyle(1, 0xff0000, 0.15);
		g.beginPath();
		g.arc(CX, CY, DEAD_ZONE_RADIUS, 0, Math.PI * 2);
		g.closePath();
		g.fillPath();
		g.strokePath();

		// borda externa opcional para reforçar leitura visual
		g.lineStyle(1, 0xffffff, 0.05);
		g.beginPath();
		g.arc(CX, CY, uiPx(115), 0, Math.PI * 2);
		g.strokePath();

		// 8 setas
		const s = uiPx(14);
		for (const sector of sectors) {
			const active = (activeBits & sector.bits) === sector.bits;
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
		dir:
			| 'left'
			| 'right'
			| 'up'
			| 'down'
			| 'upLeft'
			| 'upRight'
			| 'downLeft'
			| 'downRight',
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

	private onDown(pointer: Phaser.Input.Pointer) {
		if (!this.isEnabled()) return;

		const x = pointer.worldX;
		const y = pointer.worldY;

		if (y < BOTTOM_Y) return;
		if (isInDeadZone(x, y)) return;
		if (this.sceneData.isBlocked?.(x, y)) return;

		const bits = directionFromPoint(x, y);
		if (!bits) return;

		this.activePointers.set(pointer.id, bits);
		this.drawZones(this.getInputBits());
	}

	private onMove(pointer: Phaser.Input.Pointer) {
		if (!this.activePointers.has(pointer.id)) return;

		const x = pointer.worldX;
		const y = pointer.worldY;

		const bits = y < BOTTOM_Y || isInDeadZone(x, y) ? 0 : directionFromPoint(x, y);
		this.activePointers.set(pointer.id, bits);
		this.drawZones(this.getInputBits());
	}

	private onUp(pointer: Phaser.Input.Pointer) {
		if (!this.activePointers.has(pointer.id)) return;
		this.activePointers.delete(pointer.id);
		this.drawZones(this.getInputBits());
	}
}