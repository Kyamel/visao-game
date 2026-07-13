# Documentacao

Esta pasta concentra a referencia atual do projeto. A ideia e manter poucos arquivos, com pouca sobreposicao, e tratar `docs/arquitetura.md` como a visao tecnica principal.

## Mapa rapido

| Arquivo                          | Quando ler                                                            |
| -------------------------------- | --------------------------------------------------------------------- |
| `arquitetura.md`                 | Entender camadas, runtime deterministico, replay e validacao          |
| `chunked-validation.md`          | Ver a proposta de validacao incremental por chunk e plano de refactor |
| `api.md`                         | Conferir as rotas HTTP realmente expostas hoje                        |
| `database.md`                    | Ver schema, estados de run e operacao do D1                           |
| `leaderboards.md`                | Entender regras de ranking, identidade e pendencias de validacao      |
| `deploy.md`                      | Operar Cloudflare e build only-game                                   |
| `backlogs.md`                    | Ver o que ja entrou e proximas evolucoes sugeridas                    |
| `fairplay.md`                    | Ver o contrato generico criado para simulacao deterministica          |
| `saas-deterministic-platform.md` | Planejar a evolucao para SDK Phaser + SaaS generico de validacao      |

## Regras desta pasta

- `docs/` e a fonte de verdade escrita para arquitetura e operacao.
- Quando o comportamento real mudar, a doc correspondente deve mudar junto.
- Se um assunto nao merecer arquivo proprio, ele deve ser absorvido por um dos arquivos acima.
- `replay-architecture.md` e `deterministic-runtime.md` ficaram como apontadores curtos para manter compatibilidade com links antigos.
- propostas de evolucao ainda nao implementadas devem ficar em docs proprios, para nao misturar arquitetura atual com arquitetura planejada.
- `saas-deterministic-platform.md` descreve produto planejado, nao comportamento atual em producao.

## O que e este projeto

O Visao Game e um shooter vertical mobile-first usado como experiencia gamificada da Visao Junior. O jogador entra no site, joga uma run, envia os inputs, e o servidor valida o resultado de forma deterministica antes de liberar score oficial, replay e ranking.

## Stack atual

| Camada            | Tecnologia                                 |
| ----------------- | ------------------------------------------ |
| Site e API        | SvelteKit                                  |
| Runtime do jogo   | Phaser 3                                   |
| Simulacao         | TypeScript puro em `packages/visao-engine` |
| ORM               | Drizzle ORM                                |
| Deploy principal  | Cloudflare Workers + D1                    |
| Build alternativo | Static only-game para `/game`              |

## Superficies principais

- `/play`: jogo online com start server-side e submit assincrono
- `/leaderboard`: ranking publico com pendencias do usuario atual
- `/replay/:runId`: replay de run validada
- `/me`, `/player/:playerId`, `/following`, `/followed`: perfil e camada social
- `/login`, `/signup`, `/recover`, `/verify`, `/auth`: autenticacao e estado da conta
- `/sessions`: dispositivos e sessoes ativas
- `/game`: build only-game/offline fora do shell principal

## Fluxo resumido da run

```text
1. Cliente chama /api/run/start
2. Servidor cria a run com seed, config e versao da engine
3. Cliente roda a engine localmente e grava inputs
4. Cliente chama /api/run/submit
5. Servidor salva os inputs e enfileira a validacao no proprio banco
6. Processador re-simula a run
7. Replay e leaderboard passam a usar o resultado validado
```

## Pastas importantes

- `packages/visao-engine`: runtime deterministico versionado
- `packages/visao-game`: renderer, cenas Phaser e wrappers Svelte do jogo
- `src/lib/server`: auth, banco, repositorios e servicos
- `src/routes/(server)`: paginas do app e fronteira HTTP com shell principal
- `src/routes/game`: build estatico do jogo offline
