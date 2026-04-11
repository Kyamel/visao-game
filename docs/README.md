# Documentacao

Esta pasta concentra a referencia atual do projeto. O objetivo aqui e manter poucos arquivos, cada um com uma responsabilidade clara.

## Mapa rapido

| Arquivo               | Quando ler                                              |
| --------------------- | ------------------------------------------------------- |
| `overview.md`         | Entender o produto, a stack e as superficies principais |
| `arquitetura.md`      | Entender como frontend, engine, API e banco se conectam |
| `database.md`         | Ver o modelo de dados, migrations e importacao de dump  |
| `api.md`              | Conferir as rotas HTTP realmente expostas hoje          |
| `deploy-serveless.md` | Operar o deploy Cloudflare e o D1 local/remoto          |
| `deploy-vps.md`       | Subir o projeto em Node com Caddy e Podman              |

## Regras desta pasta

- `README.md` na raiz do repo e a porta de entrada curta.
- `docs/` e a fonte de verdade escrita para operacao e contexto.
- O projeto usa uma unica flag de modo: `DEPLOY_TARGET=cloudflare|node|standalone`.
- Quando uma area mudar de verdade, a doc correspondente deve mudar junto.
- Se um assunto nao merecer um arquivo proprio, ele deve ser absorvido por um dos arquivos acima.

## O que e este projeto

O Visao Game e um shooter vertical mobile-first usado como experiencia gamificada da Visao Junior. O jogador entra no site, joga uma run, envia os inputs e o servidor revalida tudo de forma deterministica antes de publicar score, replay e ranking.

## Stack atual

| Camada             | Tecnologia                            |
| ------------------ | ------------------------------------- |
| Site e API         | SvelteKit                             |
| Runtime do jogo    | Phaser 3                              |
| Simulacao          | TypeScript puro em `src/lib/engine`   |
| ORM                | Drizzle ORM                           |
| Deploy principal   | Cloudflare Workers + D1               |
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
