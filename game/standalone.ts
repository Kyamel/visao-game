import { createSpaceRunner } from '../src/game/createSpaceRunner';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/game/config';

const shell = document.querySelector<HTMLDivElement>('#game-shell');
const root = document.querySelector<HTMLDivElement>('#game-root');
const fullscreenBtn = document.querySelector<HTMLButtonElement>('#fullscreen-btn');

if (!shell || !root || !fullscreenBtn) {
  throw new Error('Nao foi possivel montar o host standalone do jogo.');
}

shell.style.setProperty('--game-width', String(GAME_WIDTH));
shell.style.setProperty('--game-height', String(GAME_HEIGHT));

await createSpaceRunner(root);

fullscreenBtn.addEventListener('click', async () => {
  if (document.fullscreenElement === shell) {
    await document.exitFullscreen();
  } else {
    await shell.requestFullscreen();
  }
});
