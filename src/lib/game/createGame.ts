import Phaser from 'phaser';

export function createGame(container: HTMLDivElement) {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: 360,
    height: 640,
    parent: container,
    backgroundColor: '#0b1020',
    physics: {
      default: 'arcade',
      arcade: {
        debug: false
      }
    },
    scene: {
      create,
      update
    }
  };

  const game = new Phaser.Game(config);

  let player!: Phaser.GameObjects.Rectangle;
  let cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  let obstacles!: Phaser.Physics.Arcade.Group;
  let scoreText!: Phaser.GameObjects.Text;
  let score = 0;
  let gameOver = false;

  function create(this: Phaser.Scene) {
    player = this.add.rectangle(180, 560, 36, 36, 0xff66cc);
    this.physics.add.existing(player);

    const body = player.body as Phaser.Physics.Arcade.Body;
    body.setCollideWorldBounds(true);

    cursors = this.input.keyboard!.createCursorKeys();

    obstacles = this.physics.add.group();

    this.time.addEvent({
      delay: 900,
      loop: true,
      callback: () => {
        if (gameOver) return;

        const x = Phaser.Math.Between(30, 330);
        const obstacle = this.add.rectangle(x, -20, 28, 28, 0x66ccff);
        this.physics.add.existing(obstacle);

        const obstacleBody = obstacle.body as Phaser.Physics.Arcade.Body;
        obstacleBody.setVelocityY(220);

        obstacles.add(obstacle);
      }
    });

    scoreText = this.add.text(16, 16, 'Score: 0', {
      color: '#ffffff',
      fontSize: '24px'
    });

    this.physics.add.overlap(player, obstacles, () => {
      gameOver = true;
      this.add.text(90, 300, 'GAME OVER', {
        color: '#ff5555',
        fontSize: '32px'
      });
    });
  }

  function update(this: Phaser.Scene, _time: number, delta: number) {
    if (gameOver) return;

    const body = player.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(0);

    if (cursors.left?.isDown) {
      body.setVelocityX(-260);
    } else if (cursors.right?.isDown) {
      body.setVelocityX(260);
    }

    score += delta * 0.01;
    scoreText.setText(`Score: ${Math.floor(score)}`);

    obstacles.getChildren().forEach((obj) => {
      const rect = obj as Phaser.GameObjects.Rectangle;
      const rectBody = rect.body as Phaser.Physics.Arcade.Body;

      if (rect.y > 700) {
        rectBody.destroy();
        rect.destroy();
      }
    });
  }

  return game;
}