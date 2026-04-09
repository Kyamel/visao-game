# Overview

## O que e este projeto

O Visao Game e um shooter vertical mobile-first usado como experiencia gamificada da Visao Junior. O jogador entra no site, joga uma run, envia os inputs e o servidor revalida tudo de forma deterministica antes de publicar score, replay e ranking.

## Stack atual

| Camada | Tecnologia |
| --- | --- |
| Site e API | SvelteKit |
| Runtime do jogo | Phaser 3 |
| Simulacao | TypeScript puro em `src/lib/engine` |
| ORM | Drizzle ORM |
| Deploy principal | Cloudflare Workers + D1 |
| Deploy alternativo | Node + SQLite/libsql + Caddy + Podman |

## Superficies principais

- `/play`: jogo online com run validada no servidor
- `/leaderboard`: ranking publico
- `/replay/:runId`: replay de run validada
- `/me`, `/player/:playerId`, `/following`, `/followed`: perfil e camada social
- `/login`, `/signup`, `/recover`, `/verify`, `/auth`: autenticacao, recuperacao e estado da conta
- `/sessions`: mostra dispositivos e sessões ativas na conta 
- `/game`: modo standalone/offline

## Modos competitivos

- `arcade`: placar aberto, incluindo runs anonimas e autenticadas
- `ranked`: melhor run por conta autenticada
- `institutional`: recorte autenticado para contas UFOP verificadas

## Fluxo resumido da run

```text
1. Cliente chama /api/run/start
2. Servidor cria run com seed, config e versao da engine
3. Cliente roda a engine localmente e grava inputs
4. Cliente chama /api/run/submit
5. Servidor re-simula a run com a mesma versao da engine
6. Score oficial, replay e leaderboard passam a usar o resultado validado
```

## Pasta importante

- `src/lib/engine`: runtime deterministico versionado
- `src/game`: renderer e cenas Phaser
- `src/lib/server`: auth, banco, repositorios e servicos
- `src/routes/api`: fronteira HTTP
