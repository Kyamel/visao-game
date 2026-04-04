// Todos os números do jogo em um lugar só.
// Qualquer ajuste de game-feel começa aqui.

export const ENGINE_VERSION = '1.0.0';
export const TICK_RATE = 60;                                // ticks/segundo

// Aumente/diminua para deixar tudo mais rápido/lento de forma consistente.
export const FEEL_SCALE = 2.0;
const scaleMs = (v: number) => Math.max(1, Math.round(v / FEEL_SCALE));
const scaleTicks = (v: number) => Math.max(1, Math.round(v / FEEL_SCALE));

// Mundo
export const WORLD_W = 720;
export const WORLD_H = 1280;

// Jogador
export const PLAYER_START_X = WORLD_W * 0.5;                // 360
export const PLAYER_START_Y = WORLD_H - 120;                // 1160
export const PLAYER_SPEED   = 150 * FEEL_SCALE;             // px/s
export const PLAYER_LIVES   = 3;
export const PLAYER_R       = 26;                           // raio de colisão (px)
export const PLAYER_FIRE_CD = scaleTicks(24);               // ticks entre tiros (400 ms @ 60 fps)

// Balas do jogador
export const PLAYER_BULLET_VY    = -(260 * FEEL_SCALE) / TICK_RATE; // px/tick
export const PLAYER_BULLET_OFFSET_Y = 28;                   // acima do centro do jogador
export const PLAYER_DOUBLE_FIRE_OFFSET_X = 12;              // balas laterais no duplo tiro

// Inimigos — raios de colisão
export const FIGHTER_R  = 16;
export const ASTEROID_R = 20;
export const ASTEROID_HP = 4;                              // tiros pra destruir
export const BOSS_R     = 36;
export const KAMIKAZE_R = 10;

// Balas inimigas
export const EBULLET_R            = 6;
export const FIGHTER_BULLET_SPEED = 120 * FEEL_SCALE;       // px/s
export const BOSS_BULLET_SPEED    = 145 * FEEL_SCALE;       // px/s
export const ENEMY_BULLET_OFFSET_Y = 24;                    // abaixo do centro do inimigo
export const ENEMY_FAST_BULLET_SPEED_MULT = 2;              // bala rapida = 2x a velocidade base
export const ENEMY_FAST_BULLET_CHANCE_BASE = 0.04;          // chance base
export const ENEMY_FAST_BULLET_CHANCE_M_SCALE = 0.02;       // crescimento por dificuldade
export const ENEMY_FAST_BULLET_CHANCE_MAX = 0.4;            // chance maxima
export const ENEMY_FAST_BULLET_WARNING_TICKS = 24;           // ticks de aviso antes do disparo rapido

// Power-ups
export const POWERUP_R  = 16;
export const POWERUP_VY = (65 * FEEL_SCALE) / TICK_RATE;    // px/tick — cai para baixo
export const POWERUP_DURATION = 600	;                        // ticks = 10 s
export const SHIELD_DURATION = 420;                          // ticks = 7 s
export const FIVE_SHOT_DURATION = POWERUP_DURATION;
export const SPIN_SHOT_DURATION = POWERUP_DURATION;
export const SPIN_SHOT_FIRE_CD_MULT = 0.2;                  // 5x mais rápido
export const SPIN_SHOT_ANGULAR_SPEED = (2 * Math.PI) / 30;  // volta completa em 0.5s

// Invencibilidade após dano (ticks)
export const HIT_INVINCIBILITY = 120;                        // 2s

// Pontuação
export const FIGHTER_POINTS      = 80;
export const ASTEROID_POINTS     = 320;                     // 4x fighter
export const KAMIKAZE_POINTS     = 720;
export const BOSS_POINTS         = 900;
export const BOSS_BONUS          = 700;                     // bônus extra ao matar o boss
export const BOSS_SCORE_SCHEDULE = [4000, 20000, 36000];
export const BOSS_SCORE_STEP     = 16000;                   // depois do schedule, a cada 16k pontos

/**
 * Returns the score threshold at which the boss appears for the nth time.
 * The first few appearances follow a fixed schedule; subsequent ones are spaced
 * evenly by {@link BOSS_SCORE_STEP}.
 * @param index - zero-based appearance index.
 */
export function bossScoreForAppearance(index: number): number {
	if (index < BOSS_SCORE_SCHEDULE.length) return BOSS_SCORE_SCHEDULE[index];
	const last = BOSS_SCORE_SCHEDULE.length
		? BOSS_SCORE_SCHEDULE[BOSS_SCORE_SCHEDULE.length - 1]
		: 0;
	const extra = index - BOSS_SCORE_SCHEDULE.length + 1;
	return last + Math.max(0, extra) * BOSS_SCORE_STEP;
}
export const BASE_PASSIVE_SCORE  = 8;                       // pts/s no mínimo

// Boss — spawn
export const BOSS_SPAWN_X  = WORLD_W * 0.5;                 // 360
export const BOSS_SPAWN_Y  = 120;
export const BOSS_SPAWN_VY = (15 * FEEL_SCALE) / TICK_RATE; // px/tick
export const BOSS_MOVE_Y_MIN = BOSS_SPAWN_Y;
export const BOSS_MOVE_Y_MAX = WORLD_H * 0.5;
export const BOSS_MOVE_X_MIN = BOSS_R + 40;
export const BOSS_MOVE_X_MAX = WORLD_W - BOSS_R - 40;
export const BOSS_MOVE_X_SPEED = 60 * FEEL_SCALE;          // px/s
export const BOSS_WANDER_SEG_TICKS = Math.round(TICK_RATE * 1.6);

// Ghost - spawn
export const GHOST_PROB_BASE = 0.03;
export const GHOST_PROB_M_SCALE = 0.01;
export const GHOST_PROB_MAX = 0.3;
export const GHOST_R = 14;
export const GHOST_ORBIT_RADIUS = 120
export const GHOST_ORBIT_SPEED = 0.06
export const GHOST_HP = 1;
export const GHOST_POINTS = 220;
export const GHOST_FOLLOW_DISTANCE = 140;
export const GHOST_FOLLOW_SPEED = 170 * FEEL_SCALE;
export const GHOST_TURN_SMOOTH = 0.12;

// Kamikaze
export const KAMIKAZE_AIM_TICKS = Math.round(TICK_RATE * 1.5);
export const KAMIKAZE_LOCK_TICKS = Math.round(TICK_RATE * 0.5);
export const KAMIKAZE_SPEED = 700 * FEEL_SCALE;            // px/s
export const KAMIKAZE_OFFSCREEN = 60;
export const KAMIKAZE_WARNING_MARGIN = 24;
export const KAMIKAZE_INTERVAL_MIN_TICKS = Math.round(TICK_RATE * 4);
export const KAMIKAZE_INTERVAL_MAX_TICKS = Math.round(TICK_RATE * 7);
export const KAMIKAZE_INTERVAL_M_SCALE = 0.45;             // acelera com dificuldade
export const KAMIKAZE_INTERVAL_FLOOR_TICKS = Math.round(TICK_RATE * 1.8);

// Railgun
export const RAILGUN_CHARGE_TICKS = Math.round(TICK_RATE * 1);
export const RAILGUN_FIRE_TICKS = Math.round(TICK_RATE * 1);
export const RAILGUN_INTERVAL_MIN_TICKS = Math.round(TICK_RATE * 9);
export const RAILGUN_INTERVAL_MAX_TICKS = Math.round(TICK_RATE * 14);
export const RAILGUN_INTERVAL_M_SCALE = 0.25;              // acelera com dificuldade
export const RAILGUN_INTERVAL_FLOOR_TICKS = Math.round(TICK_RATE * 2.5);
export const RAILGUN_TRIPLE_CHANCE_BASE = 0.12;
export const RAILGUN_TRIPLE_CHANCE_M_SCALE = 0.06;
export const RAILGUN_TRIPLE_CHANCE_MAX = 0.38;
export const RAILGUN_OVERLAP_CHANCE = 0.18;                // chance de spawnar sobre raios ativos
export const RAILGUN_HIT_RADIUS = 8;                       // px (raio do dano em torno do feixe)

// Spawn de inimigos regulares — dificuldade dinâmica
export const SPAWN_INTERVAL_MS_MIN  = scaleMs(600);         // intervalo mínimo entre spawns (ms)
export const SPAWN_INTERVAL_MS_BASE = scaleMs(2200);        // intervalo base (ms)
export const SPAWN_INTERVAL_M_SCALE = scaleMs(200);         // redução por unidade de multiplicador
export const ENEMY_SPEED_BASE       = 85 * FEEL_SCALE;      // velocidade base dos inimigos (px/s)
export const ENEMY_SPEED_M_SCALE    = 11 * FEEL_SCALE;      // aceleração por unidade de multiplicador
export const ENEMY_SPEED_MAX        = 320 * FEEL_SCALE;     // teto da velocidade vertical (px/s)
export const ENEMY_DRIFT_MAX        = 30 * FEEL_SCALE;      // velocidade horizontal máxima (px/s)
export const ASTEROID_PROB_BASE     = 0.12;                 // chance inicial de ser asteroide
export const ASTEROID_PROB_M_SCALE  = 0.05;                 // crescimento por multiplicador
export const ASTEROID_PROB_MAX      = 0.45;                 // chance máxima de ser asteroide
export const GOLDEN_ASTEROID_PROB_BASE    = 0.02;           // chance inicial de ser asteroide dourado
export const GOLDEN_ASTEROID_PROB_M_SCALE = 0.003;          // crescimento por multiplicador
export const GOLDEN_ASTEROID_PROB_MAX     = 0.1;           	// chance máxima de ser asteroide dourado
export const ENEMY_FIRE_CD_MS_MIN   = scaleMs(6000);        // cooldown mínimo de tiro inimigo (ms)
export const ENEMY_FIRE_CD_MS_BASE  = scaleMs(8000);        // cooldown base de tiro inimigo (ms)
export const ENEMY_FIRE_CD_M_SCALE  = scaleMs(260);         // redução por multiplicador

// Boss - cadência de tiro (separada dos fighters)
export const BOSS_FIRE_CD_MS_BASE   = scaleMs(3000);        // cooldown base do boss (ms)
export const BOSS_FIRE_CD_MS_MIN    = scaleMs(1500);        // cooldown mínimo do boss (ms)
export const BOSS_FIRE_CD_SEC_SCALE = 8 / FEEL_SCALE;       // redução por segundo de jogo

// Power-up drop chance
export const FIGHTER_DROP_CHANCE         = 0.1;
export const ASTEROID_DROP_CHANCE        = 0.2;
export const GOLDEN_ASTEROID_DROP_CHANCE = 1.0;  // 100% de drop

// Asteroide dourado
export const GOLDEN_ASTEROID_R      = ASTEROID_R;    // mesmo raio de dano
export const GOLDEN_ASTEROID_HP     = ASTEROID_HP;   // mesma HP
export const GOLDEN_ASTEROID_POINTS = 640;            // 2x asteroide normal

// Orbita do asteroide dourado (3 tiros girando ao redor)
export const GOLDEN_ASTEROID_ORBIT_RADIUS         = 48;                       // px do centro
export const GOLDEN_ASTEROID_ORBIT_ANGULAR_SPEED  = (2 * Math.PI) / 60;      // volta completa em 1s
export const GOLDEN_ASTEROID_ORBIT_COUNT          = 3;

// Campo gravitacional dos asteroides normais (apenas deflexão, sem órbita)
export const ASTEROID_GRAVITY_R        = 100;
export const ASTEROID_GRAVITY_STRENGTH = 0.3;  // fraco o suficiente para não criar órbitas acidentais

// Cleanup offscreen
export const ENEMY_OFFSCREEN_Y    = WORLD_H + 80;
export const ENEMY_OFFSCREEN_X    = 80;
export const BULLET_OFFSCREEN     = 60;
export const POWERUP_OFFSCREEN_Y  = WORLD_H + 60;

// Timeout
export const MAX_TICKS = TICK_RATE * 60 * 30;               // 30 min
