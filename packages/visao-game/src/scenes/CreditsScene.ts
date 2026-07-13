import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { uiFont, uiPx } from '../ui';

type CreditItem = {
	label: string;
	url?: string;
};

type CreditSection = {
	title: string;
	items: CreditItem[];
};

export class CreditsScene extends Phaser.Scene {
	private stars: Phaser.GameObjects.Image[] = [];

	private readonly sections: CreditSection[] = [
		{
			title: 'Músicas de Fundo',
			items: [
				{
					label: 'Synthwave City\npor RoyaltyFreeTube',
					url: 'https://www.youtube.com/watch?v=qYVkEUOJmms'
				},
				{
					label: 'System of a Down - Chop Suey Instrumental | SEGA Chiptune Remix\npor Meme Music',
					url: 'https://www.youtube.com/watch?v=NNAU_ZZiyYE'
				}
			]
		},
		{
			title: 'Equipe Principal',
			items: [
				{
					label: 'Athus Silva Souza',
					url: 'https://github.com/Athus27'
				},
				{
					label: 'Lucas dos Anjos Camelo',
					url: 'https://github.com/Kyamel'
				}
			]
		}
	];

	constructor() {
		super('credits');
	}

	create() {
		const side = uiPx(32);
		const panelX = side;
		const panelY = uiPx(44);
		const panelW = GAME_WIDTH - side * 2;
		const panelH = GAME_HEIGHT - uiPx(88);

		const contentLeft = panelX + uiPx(24);
		const contentTop = panelY + uiPx(86);
		const contentWidth = panelW - uiPx(48);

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
				fontSize: uiFont(28),
				color: '#ddecc8'
			})
			.setOrigin(0.5, 0);

		let cursorY = contentTop;

		for (const section of this.sections) {
			cursorY = this.addCreditsSection(contentLeft, cursorY, contentWidth, section);
		}

		this.createBackButton(GAME_WIDTH / 2, panelY + panelH - uiPx(40));

		this.input.keyboard?.on('keydown-ESC', () => this.scene.start('start'));
		this.input.keyboard?.on('keydown-ENTER', () => this.scene.start('start'));
		this.input.keyboard?.on('keydown-SPACE', () => this.scene.start('start'));
	}

	update() {
		this.scrollBackground(1);
	}

	private addCreditsSection(x: number, y: number, width: number, section: CreditSection): number {
		const titleToItemsGap = uiPx(28);
		const itemGap = uiPx(14);
		const sectionGap = uiPx(28);

		this.add
			.text(x, y, section.title.toUpperCase(), {
				fontFamily: 'Aquire',
				fontSize: uiFont(20),
				color: '#8db34b'
			})
			.setOrigin(0, 0);

		let cursorY = y + titleToItemsGap;

		for (const item of section.items) {
			const text = this.createCreditText(x, cursorY, width, item);
			cursorY += text.height + itemGap;
		}

		return cursorY + sectionGap;
	}

	private createCreditText(
		x: number,
		y: number,
		width: number,
		item: CreditItem
	): Phaser.GameObjects.Text {
		const isLink = Boolean(item.url);

		const text = this.add
			.text(x, y, item.label, {
				fontFamily: 'Arial',
				fontSize: uiFont(18),
				color: isLink ? '#6ecbff' : '#d7e4c2',
				wordWrap: { width }
			})
			.setOrigin(0, 0);

		if (!item.url) {
			return text;
		}

		text.setInteractive({ useHandCursor: true });

		text.on('pointerover', () => {
			text.setColor('#b6e7ff');
			text.setStyle({ underline: true });
		});

		text.on('pointerout', () => {
			text.setColor('#6ecbff');
			text.setStyle({ underline: false });
		});

		text.on('pointerup', () => {
			window.open(item.url!, '_blank', 'noopener,noreferrer');
		});

		return text;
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
