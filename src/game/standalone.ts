import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { mountSpaceRunner, type GameHandle } from './mountSpaceRunner';
import { createReplayRunner, type ReplayHandle } from './createReplayRunner';
import {
  clearOfflineReplays,
  getOfflineReplay,
  listOfflineReplays,
  removeOfflineReplay,
  toReplayData
} from './offlineReplayStore';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { StartScene } from './scenes/StartScene';
import { EndReason } from '$lib/engine/types';

const shellElement = document.querySelector<HTMLDivElement>('#game-shell');
const rootElement = document.querySelector<HTMLDivElement>('#game-root');
const fullscreenButtonElement = document.querySelector<HTMLButtonElement>('#fullscreen-btn');
const replayButtonElement = document.querySelector<HTMLButtonElement>('#replay-btn');
const replayPanelElement = document.querySelector<HTMLDivElement>('#replay-panel');
const replayCloseElement = document.querySelector<HTMLButtonElement>('#replay-close');
const replayListElement = document.querySelector<HTMLDivElement>('#replay-list');
const replayEmptyElement = document.querySelector<HTMLParagraphElement>('#replay-empty');
const replayClearElement = document.querySelector<HTMLButtonElement>('#replay-clear');

if (!shellElement || !rootElement || !fullscreenButtonElement) {
  throw new Error('Nao foi possivel montar o host standalone do jogo.');
}

const shell = shellElement;
const root = rootElement;
const fullscreenButton = fullscreenButtonElement;

let gameHandle: GameHandle | null = null;
let replayHandle: ReplayHandle | null = null;

shell.style.setProperty('--game-width', String(GAME_WIDTH));
shell.style.setProperty('--game-height', String(GAME_HEIGHT));

function resolveStandaloneAssetBaseUrl() {
  if (document.currentScript instanceof HTMLScriptElement && document.currentScript.src) {
    return new URL('./', document.currentScript.src).toString();
  }

  return new URL('./assets/', window.location.href).toString();
}

function mountGame() {
  gameHandle?.destroy();
  gameHandle = mountSpaceRunner(
    root,
    { Phaser, GAME_WIDTH, GAME_HEIGHT, BootScene, StartScene, GameScene, GameOverScene },
    { assetBaseUrl: resolveStandaloneAssetBaseUrl(), offline: true }
  );
}

function closeReplayPanel() {
  replayPanelElement?.setAttribute('hidden', 'true');
}

function openReplayPanel() {
  replayPanelElement?.removeAttribute('hidden');
  renderReplayHistory();
}

function formatReason(reason: EndReason) {
  if (reason === EndReason.Death) return 'Derrota';
  if (reason === EndReason.Timeout) return 'Tempo esgotado';
  if (reason === EndReason.Finished) return 'Finalizado';
  return reason;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function renderReplayHistory() {
  if (!replayListElement || !replayEmptyElement) return;

  const entries = listOfflineReplays();
  replayListElement.textContent = '';

  if (!entries.length) {
    replayEmptyElement.removeAttribute('hidden');
    return;
  }

  replayEmptyElement.setAttribute('hidden', 'true');

  const fragment = document.createDocumentFragment();
  for (const entry of entries) {
    const item = document.createElement('div');
    item.className = 'replay-item';

    const meta = document.createElement('div');
    meta.className = 'replay-meta';

    const title = document.createElement('div');
    title.className = 'replay-score';
    title.textContent = `Score ${entry.score.toLocaleString('pt-BR')}`;

    const subtitle = document.createElement('div');
    subtitle.className = 'replay-subtitle';
    const playerLabel = entry.playerName ? ` · ${entry.playerName}` : '';
    subtitle.textContent = `${entry.duration}s · ${formatReason(entry.endReason)}${playerLabel} · ${formatDate(entry.createdAt)}`;

    meta.append(title, subtitle);

    const actions = document.createElement('div');
    actions.className = 'replay-actions';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'replay-action replay-action--primary';
    playBtn.dataset.action = 'play';
    playBtn.dataset.id = entry.id;
    playBtn.textContent = 'Reproduzir';

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'replay-action';
    deleteBtn.dataset.action = 'delete';
    deleteBtn.dataset.id = entry.id;
    deleteBtn.textContent = 'Excluir';

    actions.append(playBtn, deleteBtn);
    item.append(meta, actions);
    fragment.append(item);
  }

  replayListElement.append(fragment);
}

async function startReplay(id: string) {
  const entry = getOfflineReplay(id);
  if (!entry) return;

  closeReplayPanel();
  gameHandle?.destroy();
  gameHandle = null;
  replayHandle?.destroy();

  replayHandle = await createReplayRunner(root, toReplayData(entry), {
    assetBaseUrl: resolveStandaloneAssetBaseUrl(),
    onExit: () => {
      replayHandle?.destroy();
      replayHandle = null;
      mountGame();
    }
  });
}

async function main() {
  mountGame();

  fullscreenButton.addEventListener('click', async () => {
    if (document.fullscreenElement === shell) {
      await document.exitFullscreen();
    } else {
      await shell.requestFullscreen();
    }
  });

  replayButtonElement?.addEventListener('click', openReplayPanel);
  replayCloseElement?.addEventListener('click', closeReplayPanel);
  replayClearElement?.addEventListener('click', () => {
    clearOfflineReplays();
    renderReplayHistory();
  });

  replayPanelElement?.addEventListener('click', (event) => {
    if (event.target === replayPanelElement) {
      closeReplayPanel();
    }
  });

  replayListElement?.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('button[data-action]');
    if (!button) return;
    const id = button.dataset.id;
    if (!id) return;

    if (button.dataset.action === 'play') {
      void startReplay(id);
      return;
    }

    if (button.dataset.action === 'delete') {
      removeOfflineReplay(id);
      renderReplayHistory();
    }
  });
}

void main();
