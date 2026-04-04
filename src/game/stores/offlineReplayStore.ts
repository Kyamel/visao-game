import type { EngineConfig, InputFrame, RunEndReason } from '$lib/engine/v-1.0.0/types';
import type { ReplayData } from '../types';

export type OfflineReplayEntry = {
  id: string;
  createdAt: string;
  runId: string;
  seed: string;
  engineVersion: string;
  config: EngineConfig;
  inputs: InputFrame[];
  finalTick: number;
  score: number;
  duration: number;
  endReason: RunEndReason;
  playerName: string | null;
  course: string | null;
};

// Apenas metadados — sem inputs/config/seed. Usado no painel de histórico.
export type OfflineReplayMeta = {
  id: string;
  createdAt: string;
  score: number;
  duration: number;
  endReason: RunEndReason;
  playerName: string | null;
};

const INDEX_KEY = 'vj_offline_replays_index_v1';
const MAX_ENTRIES = 30;
const loggedStorageErrors = new Set<string>();

function logStorageError(context: string, err: unknown) {
  if (loggedStorageErrors.has(context)) return;
  loggedStorageErrors.add(context);
  console.warn(`[offlineReplayStore] ${context}`, err);
}

function entryKey(id: string) {
  return `vj_offline_replay_${id}`;
}

function readIndex(): OfflineReplayMeta[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineReplayMeta[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    logStorageError('readIndex', err);
    return [];
  }
}

function writeIndex(entries: OfflineReplayMeta[]) {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(entries));
  } catch (err) {
    logStorageError('writeIndex', err);
  }
}

function readEntry(id: string): OfflineReplayEntry | null {
  try {
    const raw = localStorage.getItem(entryKey(id));
    if (!raw) return null;
    return JSON.parse(raw) as OfflineReplayEntry;
  } catch (err) {
    logStorageError('readEntry', err);
    return null;
  }
}

function writeEntry(entry: OfflineReplayEntry) {
  try {
    localStorage.setItem(entryKey(entry.id), JSON.stringify(entry));
  } catch (err) {
    logStorageError('writeEntry', err);
  }
}

function deleteEntry(id: string) {
  try {
    localStorage.removeItem(entryKey(id));
  } catch (err) {
    logStorageError('deleteEntry', err);
  }
}

function loadLastPlayer(): { name: string | null; course: string | null } {
  try {
    const raw = localStorage.getItem('vj_last_player');
    if (!raw) return { name: null, course: null };
    const parsed = JSON.parse(raw) as { name?: string; course?: string };
    return { name: parsed.name ?? null, course: parsed.course ?? null };
  } catch (err) {
    logStorageError('loadLastPlayer', err);
    return { name: null, course: null };
  }
}

export function saveOfflineReplay(entry: Omit<OfflineReplayEntry, 'playerName' | 'course'>) {
  const lastPlayer = loadLastPlayer();
  const fullEntry: OfflineReplayEntry = { ...entry, playerName: lastPlayer.name, course: lastPlayer.course };

  writeEntry(fullEntry);

  const meta: OfflineReplayMeta = {
    id: fullEntry.id,
    createdAt: fullEntry.createdAt,
    score: fullEntry.score,
    duration: fullEntry.duration,
    endReason: fullEntry.endReason,
    playerName: fullEntry.playerName
  };

  const existing = readIndex().filter((item) => item.id !== fullEntry.id);
  const updated = [meta, ...existing];
  const trimmed = updated.slice(0, MAX_ENTRIES);
  const evicted = updated.slice(MAX_ENTRIES);

  for (const e of evicted) deleteEntry(e.id);
  writeIndex(trimmed);
}

export function listOfflineReplays(): OfflineReplayMeta[] {
  return readIndex();
}

export function getOfflineReplay(id: string): OfflineReplayEntry | null {
  return readEntry(id);
}

export function removeOfflineReplay(id: string) {
  deleteEntry(id);
  writeIndex(readIndex().filter((item) => item.id !== id));
}

export function clearOfflineReplays() {
  for (const entry of readIndex()) deleteEntry(entry.id);
  writeIndex([]);
}

export function toReplayData(entry: OfflineReplayEntry): ReplayData {
  return {
    runId: entry.runId,
    seed: entry.seed,
    engineVersion: entry.engineVersion,
    config: entry.config,
    inputs: entry.inputs,
    finalTick: entry.finalTick,
    score: entry.score,
    endReason: entry.endReason,
    playerName: entry.playerName,
    course: entry.course
  };
}
