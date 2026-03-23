export class DifficultySystem {
    getMultiplier(elapsedSeconds) {
        return 1 + Math.pow(elapsedSeconds / 60, 1.4);
    }
    getSpawnIntervalMs(elapsedSeconds) {
        const multiplier = this.getMultiplier(elapsedSeconds);
        return Math.max(240, 900 - multiplier * 120);
    }
    getEnemySpeed(elapsedSeconds) {
        const multiplier = this.getMultiplier(elapsedSeconds);
        return 170 + multiplier * 22;
    }
    getEnemyFireCooldown(elapsedSeconds) {
        const multiplier = this.getMultiplier(elapsedSeconds);
        return Math.max(550, 1700 - multiplier * 140);
    }
    getPassiveScorePerSecond(elapsedSeconds) {
        const multiplier = this.getMultiplier(elapsedSeconds);
        return 8 * Math.max(1, multiplier * 0.7);
    }
    shouldSpawnAsteroid(elapsedSeconds) {
        const multiplier = this.getMultiplier(elapsedSeconds);
        return Math.random() < Math.min(0.45, 0.12 + multiplier * 0.05);
    }
}
