import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { uiFont, uiPx } from '../ui';

type LinkLine = {
	label: string;
	url: string;
};

export class CreditsScene extends Phaser.Scene {
	private stars: Phaser.GameObjects.Image[] = [];

	constructor() {
		super('credits');
	}

	create() {
		const side = uiPx(32);
		const panelX = side;
		const panelY = uiPx(44);
		const panelW = GAME_WIDTH - side * 2;
		const panelH = GAME_HEIGHT - uiPx(88);

		this.stars = this.createScrollingBackground('starfield');

		this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040a14, 0.28);

		const panel = this.add.graphics();
		panel.fillStyle(0x08111f, 0.88);
		panel.lineStyle(1, 0x8db34b, 0.45);
		panel.fillRoundedRect(panelX, panelY, panelW, panelH, uiPx(18));
		panel.strokeRoundedRect(panelX, panelY, panelW, panelH, uiPx(18));

		this.add
			.text(GAME_WIDTH / 2, panelY + uiPx(28), 'CRÉDITOS', {
				fontFamily: 'Aquire',
				fontSize: uiFont(24),
				color: '#ddecc8'
			})
			.setOrigin(0.5, 0);

		const left = panelX + uiPx(24);
		let cursorY = panelY + uiPx(86);

		// Música
		cursorY = this.addSection('Música de Fundo', left, cursorY, [
			'Synthwave City por RoyaltyFreeTube'
		]);

		cursorY = this.addLinkLine(left, cursorY + uiPx(4), {
			label: 'youtube.com/@Royaltyfreetube',
			url: 'https://www.youtube.com/watch?v=qYVkEUOJmms'
		});

		cursorY = this.addLinkLine(left, cursorY + uiPx(4), {
			label: 'License: CC BY 1.0',
			url: 'https://creativecommons.org/licenses/by/1.0/'
		});

		// Equipe
		cursorY = this.addSection('Equipe principal', left, cursorY + uiPx(30), [
			'Lucas dos Anjos Camelo'
		]);

		cursorY = this.addLinkLine(left, cursorY, {
			label: 'github.com/Kyamel',
			url: 'https://github.com/Kyamel'
		});

		cursorY = this.addSection('', left, cursorY + uiPx(12), [
			'Athus Silva Souza'
		]);

		cursorY = this.addLinkLine(left, cursorY, {
			label: 'github.com/Athus27',
			url: 'https://github.com/Athus27'
		});

		// Botão dentro do card
		this.createBackButton(GAME_WIDTH / 2, panelY + panelH - uiPx(40));

		// Teclado
		this.input.keyboard?.on('keydown-ESC', () => this.scene.start('start'));
		this.input.keyboard?.on('keydown-ENTER', () => this.scene.start('start'));
		this.input.keyboard?.on('keydown-SPACE', () => this.scene.start('start'));
	}

	update() {
		this.scrollBackground(1);
	}

	private addSection(title: string, x: number, y: number, lines: string[]): number {
		if (title) {
			this.add
				.text(x, y, title.toUpperCase(), {
					fontFamily: 'Aquire',
					fontSize: uiFont(15),
					color: '#8db34b'
				})
				.setOrigin(0, 0);

			y += uiPx(28);
		}

		let cursorY = y;

		for (const line of lines) {
			this.add
				.text(x, cursorY, line, {
					fontFamily: 'Arial',
					fontSize: uiFont(16),
					color: '#d7e4c2',
					wordWrap: { width: GAME_WIDTH - uiPx(112) }
				})
				.setOrigin(0, 0);

			cursorY += uiPx(26);
		}

		return cursorY;
	}

	private addLinkLine(x: number, y: number, link: LinkLine): number {
		const text = this.add
			.text(x, y, link.label, {
				fontFamily: 'Arial',
				fontSize: uiFont(15),
				color: '#6ecbff'
			})
			.setOrigin(0, 0)
			.setInteractive({ useHandCursor: true });

		text.on('pointerover', () => {
			text.setColor('#b6e7ff');
			text.setStyle({ underline: true });
		});

		text.on('pointerout', () => {
			text.setColor('#6ecbff');
			text.setStyle({ underline: false });
		});

		text.on('pointerup', () => {
			window.open(link.url, '_blank', 'noopener,noreferrer');
		});

		return y + uiPx(24);
	}

	private createBackButton(x: number, y: number) {
		const width = uiPx(220);
		const height = uiPx(54);
		const bg = this.add.graphics().setDepth(10);

		const draw = (hover: boolean) => {
			bg.clear();
			bg.fillStyle(hover ? 0x8268d7 : 0x6a4fc4, 1);
			bg.fillRoundedRect(x - width / 2, y - height / 2, width, height, uiPx(14));
		};

		draw(false);

		this.add
			.text(x, y, 'FECHAR', {
				fontFamily: 'Aquire',
				fontSize: uiFont(18),
				color: '#f5efff'
			})
			.setOrigin(0.5)
			.setDepth(11);

		this.add
			.zone(x, y, width, height)
			.setInteractive({ useHandCursor: true })
			.setDepth(12)
			.on('pointerover', () => draw(true))
			.on('pointerout', () => draw(false))
			.on('pointerup', () => this.scene.start('start'));
	}

	private createScrollingBackground(texture: string): Phaser.GameObjects.Image[] {
		return [0, -GAME_HEIGHT].map((y) =>
			this.add
				.image(0, y, texture)
				.setOrigin(0, 0)
				.setDisplaySize(GAME_WIDTH, GAME_HEIGHT)
				.setAlpha(0.92)
		);
	}

	private scrollBackground(deltaY: number) {
		for (const star of this.stars) {
			star.y += deltaY;
			if (star.y >= GAME_HEIGHT) {
				star.y -= GAME_HEIGHT * 2;
			}
		}
	}
}