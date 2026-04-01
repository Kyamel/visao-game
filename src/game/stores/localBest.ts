const GLOBAL_BEST_KEY = 'vj_best_score';
const OFFLINE_BEST_KEY = 'vj_best_score_offline';

function readBestScore(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(key: string, score: number) {
  try {
    localStorage.setItem(key, String(score));
  } catch {
    // ignore storage errors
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
