import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { mountSpaceRunner } from './mountSpaceRunner';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { StartScene } from './scenes/StartScene';

const shellElement = document.querySelector<HTMLDivElement>('#game-shell');
const rootElement = document.querySelector<HTMLDivElement>('#game-root');
const fullscreenButtonElement = document.querySelector<HTMLButtonElement>('#fullscreen-btn');

if (!shellElement || !rootElement || !fullscreenButtonElement) {
  throw new Error('Nao foi possivel montar o host standalone do jogo.');
}

const shell = shellElement;
const root = rootElement;
const fullscreenButton = fullscreenButtonElement;

shell.style.setProperty('--game-width', String(GAME_WIDTH));
shell.style.setProperty('--game-height', String(GAME_HEIGHT));

function resolveStandaloneAssetBaseUrl() {
  if (document.currentScript instanceof HTMLScriptElement && document.currentScript.src) {
    return new URL('./', document.currentScript.src).toString();
  }

  return new URL('./assets/', window.location.href).toString();
}

async function main() {
  mountSpaceRunner(
    root,
    { Phaser, GAME_WIDTH, GAME_HEIGHT, BootScene, StartScene, GameScene, GameOverScene },
    { assetBaseUrl: resolveStandaloneAssetBaseUrl() }
  );

  fullscreenButton.addEventListener('click', async () => {
    if (document.fullscreenElement === shell) {
      await document.exitFullscreen();
    } else {
      await shell.requestFullscreen();
    }
  });
}

void main();
