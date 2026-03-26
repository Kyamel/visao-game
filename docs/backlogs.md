# Backlog (Atualizado)

Este documento substitui o backlog antigo do jogo Bridge Builder.
O jogo atual e o **Space Runner** e a lista abaixo reflete o que ja foi entregue e o que ainda pode evoluir.

---

## Entregues

- Engine deterministica compartilhada (cliente + servidor)
- Gameplay Space Runner (inimigos, boss, power-ups, score passivo)
- HUD com score, vidas, tempo e buffs
- Replay via input log (`/api/run/:runId/replay`)
- Modo offline `/game` com replays e recorde local
- Leaderboard geral e verificado, ranking por curso
- Perfis de jogador e historico de runs
- Sistema de follow entre jogadores
- Joystick virtual dinamico para mobile
- Menu de pause com mute e debug de colisao

---

## Proximos passos (sugestoes)

- Rate limit server-side para start/submit
- Versionamento de replays quando a engine mudar
- Compressao ou chunking real do input log no D1
- Painel administrativo para export de dados
