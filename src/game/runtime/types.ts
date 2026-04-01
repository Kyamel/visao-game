import type { GameHostCallbacks } from '../types';

export type BaseRunnerHandle = {
  destroy: () => void;
  refresh: () => void;
};

export type GameHandle = BaseRunnerHandle & {
  restart: () => void;
  pause: () => void;
  resume: () => void;
};

export type ReplayHandle = BaseRunnerHandle;

export type GameHostOptions = GameHostCallbacks & {
  assetBaseUrl?: string;
  offline?: boolean;
};

export type ReplayHostOptions = {
  assetBaseUrl?: string;
  onExit?: () => void;
};
