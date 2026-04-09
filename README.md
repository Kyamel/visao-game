# Visao Game

Jogo arcade mobile-first da Visao Junior, com frontend em SvelteKit, runtime do jogo em Phaser e engine deterministica compartilhada entre cliente, replay e validacao server-side.

## Resumo

- Site e API em `SvelteKit`
- Jogo em `Phaser 3`
- Engine versionada em `src/lib/engine`
- Deploy principal em `Cloudflare Workers + D1`
- Opcao de deploy em `Node + Caddy + Podman`

## Comandos principais

```bash
# desenvolvimento
npm run dev

# check de tipos e Svelte
npm run check

# testes
npm run test:unit -- --run

# build cloudflare
npm run build

# build node/vps
npm run build:node

# deploy cloudflare
npm run deploy

# deploy node/vps
npm run deploy:node
```

O projeto usa uma unica flag de modo em runtime/build: `DEPLOY_TARGET=cloudflare|node|standalone`.

## Banco de dados

```bash
# aplicar migrations no D1 local
npm run db:d1:apply:local

# aplicar migrations no D1 remoto
npm run db:d1:apply:remote

# importar dump do D1 para SQLite/Node
D1_DUMP_PATH=./dump.sql DATABASE_URL=file:./db.sqlite npm run db:node:import-d1
```

## Documentacao

- Guia geral: [docs/README.md](/docs/README.md)
- Visao do produto e stack: [docs/overview.md](/docs/overview.md)
- Arquitetura: [docs/arquitetura.md](/docs/arquitetura.md)
- Banco de dados: [docs/database.md](/docs/database.md)
- API: [docs/api.md](/docs/api.md)
- Deploy Cloudflare: [docs/deploy-serveless.md](/docs/deploy-serveless.md)
- Deploy VPS: [docs/deploy-vps.md](/docs/deploy-vps.md)

## Observacoes

- O `README` fica propositalmente curto; a referencia viva do projeto esta em `docs/`.
- O historico da engine fica em `src/lib/engine/`, e a versao ativa e resolvida pelo registry.
- `APP_BASE_URL` e opcional e serve so para links absolutos de email; nao e o `base_path` do SvelteKit.
