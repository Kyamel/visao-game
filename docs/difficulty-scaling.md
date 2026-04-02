# Escala de dificuldade (tempo)

Este documento descreve como os principais sistemas escalam com o multiplicador de dificuldade ao longo do tempo.

## Formula base

- Multiplicador de dificuldade:
  - `m(t) = 1 + (t/30)^1.4`
  - Onde `t` = segundos desde o inicio da partida.
  - Nao ha teto global para `m`.

## Observacoes importantes

- Kamikaze so aparece depois de **12k** de score.
- Railgun so aparece depois de **28k** de score.
- Os valores abaixo assumem apenas o tempo de jogo (sem considerar o score).
- Algumas escalas tem **cap/piso**, indicados na tabela e na secao de caps.

## Tabela de escala (amostras por tempo)

Unidades:
- Intervalos: segundos (s).
- Cooldowns: milissegundos (ms).
- Velocidades: px/s.
- Chances: 0..1.

| Tempo | m(t) | Spawn inimigos (s) | Velocidade inimigos | CD tiro inimigo (ms) | Asteroide (chance) | Bala rapida (chance) | CD tiro boss (ms) | Kamikaze intervalo (s) | Railgun intervalo (s) | Railgun triplo (chance) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0s | 1.00 | 1.00 | 192.0 | 3870 | 0.17 | 0.06 | 1500 | 4.00-7.00 | 9.00-14.00 | 0.18 |
| 60s | 3.64 | 0.74 | 250.1 | 3527 | 0.30 | 0.11 | 1260 | 2.45-4.27 | 9.00-14.00 | 0.34 |
| 120s | 7.96 | 0.30 | 345.2 | 3000 | 0.45 | 0.20 | 1020 | 1.80-1.95 | 4.52-7.03 | 0.38 |
| 180s | 13.29 | 0.30 | 462.3 | 3000 | 0.45 | 0.31 | 780 | 1.80-1.82 | 2.72-4.22 | 0.38 |
| 240s | 19.38 | 0.30 | 596.3 | 3000 | 0.45 | 0.40 | 750 | 1.80-1.82 | 2.50-2.88 | 0.38 |
| 300s | 26.12 | 0.30 | 744.6 | 3000 | 0.45 | 0.40 | 750 | 1.80-1.82 | 2.50-2.52 | 0.38 |

## Caps e pisos (quando atingem o limite)

Estes limites são atingidos somente com tempo de jogo (em segundos), sem considerar score:

| Sistema | Limite | Tempo aproximado |
| --- | --- | --- |
| Spawn inimigos regulares | piso `SPAWN_INTERVAL_MS_MIN` (0.30s) | ~120s (2.0 min) |
| CD tiro inimigo | piso `ENEMY_FIRE_CD_MS_MIN` (3000ms) | ~117s (1.9 min) |
| Chance de asteroide | cap `ASTEROID_PROB_MAX` (0.45) | ~103s (1.7 min) |
| Chance de bala rapida | cap `ENEMY_FAST_BULLET_CHANCE_MAX` (0.40) | ~227s (3.8 min) |
| Kamikaze intervalo | piso `KAMIKAZE_INTERVAL_FLOOR_TICKS` (1.8s) | ~80s (1.3 min) |
| Railgun intervalo | piso `RAILGUN_INTERVAL_FLOOR_TICKS` (2.5s) | ~192s (3.2 min) |
| Railgun triplo | cap `RAILGUN_TRIPLE_CHANCE_MAX` (0.38) | ~71s (1.2 min) |
| CD tiro boss | piso `BOSS_FIRE_CD_MS_MIN` (750ms) | ~188s (3.1 min) |

## Referencias no codigo

- Formula de dificuldade: `src/lib/engine/step.ts`
- Constantes de escala e caps: `src/lib/engine/constants.ts`
