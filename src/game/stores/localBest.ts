const GLOBAL_BEST_KEY = 'vj_best_score';
const OFFLINE_BEST_KEY = 'vj_best_score_offline';
const loggedStorageErrors = new Set<string>();

function logStorageError(context: string, err: unknown) {
  if (loggedStorageErrors.has(context)) return;
  loggedStorageErrors.add(context);
  console.warn(`[localBest] ${context}`, err);
}

function readBestScore(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch (err) {
    logStorageError(`read:${key}`, err);
    return 0;
  }
}

function writeBestScore(key: string, score: number) {
  try {
    localStorage.setItem(key, String(score));
  } catch (err) {
    logStorageError(`write:${key}`, err);
  }
}

export function updateLocalBestScore(
  score: number,
  options: { offline?: boolean } = {}
): boolean {
  const offline = options.offline === true;
  const globalBest = readBestScore(GLOBAL_BEST_KEY);
  const offlineBest = offline ? readBestScore(OFFLINE_BEST_KEY) : 0;
  const baseline = offline ? offlineBest : globalBest;
  const isPersonalBest = score > baseline;

  if (isPersonalBest) {
    if (offline) {
      writeBestScore(OFFLINE_BEST_KEY, score);
    }
    if (score > globalBest) {
      writeBestScore(GLOBAL_BEST_KEY, score);
    }
  }

  return isPersonalBest;
}
