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
// Centro da metade inferior — ponto de origem das 4 zonas
const CY = GAME_HEIGHT * 0.75;
// Raio da área morta circular (em pixels)
const DEAD_ZONE_RADIUS = uiPx(32);

function isInDeadZone(x: number, y: number): boolean {
	const dx = x - CX;
	const dy = y - CY;
	const distSq = dx * dx + dy * dy;
	const radiusSq = DEAD_ZONE_RADIUS * DEAD_ZONE_RADIUS;
	return distSq < radiusSq;
}

function directionFromPoint(x: number, y: number): number {
	const dx = x - CX;
	const dy = y - CY;

	const threshold = DEAD_ZONE_RADIUS * 0.35;
	let bits = 0;

	if (dx <= -threshold) bits |= InputBits.Left;
	else if (dx >= threshold) bits |= InputBits.Right;

	if (dy <= -threshold) bits |= InputBits.Up;
	else if (dy >= threshold) bits |= InputBits.Down;

	return bits;
}

export class AreaControlScene extends Phaser.Scene {
	private sceneData: AreaControlSceneData = {};
	// pointerId → InputBits da direção ativa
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

	private drawZones(activeBits: number) {
		const g = this.zoneGraphics;
		if (!g) return;
		g.clear();

		const cx = CX;
		const cy = CY;
		const top = BOTTOM_Y;
		const bot = GAME_HEIGHT;
		const left = 0;
		const right = GAME_WIDTH;

		// Pontos na borda do círculo de área morta em cada direção
		const deadZoneEdgeLeft = [cx - DEAD_ZONE_RADIUS, cy];
		const deadZoneEdgeRight = [cx + DEAD_ZONE_RADIUS, cy];
		const deadZoneEdgeUp = [cx, cy - DEAD_ZONE_RADIUS];
		const deadZoneEdgeDown = [cx, cy + DEAD_ZONE_RADIUS];

		type Zone = { bits: number; pts: [number, number][] };
		const zones: Zone[] = [
			{
				bits: InputBits.Left,
				pts: [deadZoneEdgeLeft as [number, number], [left, top], [left, bot]]
			},
			{
				bits: InputBits.Right,
				pts: [deadZoneEdgeRight as [number, number], [right, top], [right, bot]]
			},
			{ bits: InputBits.Up, pts: [deadZoneEdgeUp as [number, number], [left, top], [right, top]] },
			{
				bits: InputBits.Down,
				pts: [deadZoneEdgeDown as [number, number], [left, bot], [right, bot]]
			}
		];

		for (const z of zones) {
			const active = !!(activeBits & z.bits);
			g.fillStyle(active ? 0x8db34b : 0xffffff, active ? 0.1 : 0.03);
			g.lineStyle(1, active ? 0x8db34b : 0xffffff, active ? 0.25 : 0.07);
			g.beginPath();
			g.moveTo(z.pts[0][0], z.pts[0][1]);
			for (let i = 1; i < z.pts.length; i++) g.lineTo(z.pts[i][0], z.pts[i][1]);
			g.closePath();
			g.fillPath();
			g.strokePath();
		}

		// Desenha a área morta circular no centro
		g.fillStyle(0xff0000, 0.05);
		g.lineStyle(1, 0xff0000, 0.15);
		g.beginPath();
		g.arc(CX, CY, DEAD_ZONE_RADIUS, 0, Math.PI * 2);
		g.closePath();
		g.fillPath();
		g.strokePath();

		// Setas direcionais em cada zona
		const s = uiPx(16);
		const arrowColor = (bits: number) => (activeBits & bits ? 0xb8de6b : 0xffffff);
		const arrowAlpha = (bits: number) => (activeBits & bits ? 0.7 : 0.18);

		this.drawArrow(
			g,
			cx - GAME_WIDTH * 0.28,
			cy,
			'left',
			s,
			arrowColor(InputBits.Left),
			arrowAlpha(InputBits.Left)
		);
		this.drawArrow(
			g,
			cx + GAME_WIDTH * 0.28,
			cy,
			'right',
			s,
			arrowColor(InputBits.Right),
			arrowAlpha(InputBits.Right)
		);
		this.drawArrow(
			g,
			cx,
			top + (cy - top) * 0.5,
			'up',
			s,
			arrowColor(InputBits.Up),
			arrowAlpha(InputBits.Up)
		);
		this.drawArrow(
			g,
			cx,
			cy + (bot - cy) * 0.5,
			'down',
			s,
			arrowColor(InputBits.Down),
			arrowAlpha(InputBits.Down)
		);
	}

	private drawArrow(
		g: Phaser.GameObjects.Graphics,
		x: number,
		y: number,
		dir: 'left' | 'right' | 'up' | 'down',
		s: number,
		color: number,
		alpha: number
	) {
		g.fillStyle(color, alpha);
		g.beginPath();
		switch (dir) {
			case 'left':
				g.moveTo(x - s, y);
				g.lineTo(x + s * 0.5, y - s * 0.65);
				g.lineTo(x + s * 0.5, y + s * 0.65);
				break;
			case 'right':
				g.moveTo(x + s, y);
				g.lineTo(x - s * 0.5, y - s * 0.65);
				g.lineTo(x - s * 0.5, y + s * 0.65);
				break;
			case 'up':
				g.moveTo(x, y - s);
				g.lineTo(x - s * 0.65, y + s * 0.5);
				g.lineTo(x + s * 0.65, y + s * 0.5);
				break;
			case 'down':
				g.moveTo(x, y + s);
				g.lineTo(x - s * 0.65, y - s * 0.5);
				g.lineTo(x + s * 0.65, y - s * 0.5);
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
		this.activePointers.set(pointer.id, directionFromPoint(x, y));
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
