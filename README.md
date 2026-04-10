# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
npx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
npx sv@0.12.4 create --template minimal --types ts --add prettier eslint vitest="usages:unit,component" playwright tailwindcss="plugins:typography,forms" sveltekit-adapter="adapter:cloudflare+cfTarget:workers" drizzle="database:sqlite+sqlite:libsql" mdsvex paraglide="languageTags:en, pt+demo:no" mcp="ide:vscode+setup:remote" --install npm visao-game
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

Local development now uses Wrangler's own local D1 binding instead of a separate `local.db` file.
Apply local migrations before testing server-backed flows:

```sh
npm run db:d1:apply:local
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## Visao Game

Jogo arcade mobile-first da Visao Junior, com frontend em SvelteKit, runtime do jogo em Phaser e engine deterministica compartilhada entre cliente, replay e validacao server-side.

### Resumo

- Site e API em `SvelteKit`
- Jogo em `Phaser 3`
- Engine versionada em `src/lib/engine`
- Deploy principal em `Cloudflare Workers + D1`
- Opcao de deploy em `Node + Caddy + Podman`

### Comandos principais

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

### Banco de dados

```bash
# aplicar migrations no D1 local
npm run db:d1:apply:local

# aplicar migrations no D1 remoto
npm run db:d1:apply:remote

# importar dump do D1 para SQLite/Node
D1_DUMP_PATH=./dump.sql DATABASE_URL=file:./db.sqlite npm run db:node:import-d1
```

### Documentacao

- Guia geral: [docs/README.md](/docs/README.md)
- Visao do produto e stack: [docs/overview.md](/docs/overview.md)
- Arquitetura: [docs/arquitetura.md](/docs/arquitetura.md)
- Banco de dados: [docs/database.md](/docs/database.md)
- API: [docs/api.md](/docs/api.md)
- Deploy Cloudflare: [docs/deploy-serveless.md](/docs/deploy-serveless.md)
- Deploy VPS: [docs/deploy-vps.md](/docs/deploy-vps.md)

### Observacoes

- O `README` fica propositalmente curto; a referencia viva do projeto esta em `docs/`.
- O historico da engine fica em `src/lib/engine/`, e a versao ativa e resolvida pelo registry.
- `APP_BASE_URL` e opcional e serve so para links absolutos de email; nao e o `base_path` do SvelteKit.

### Set Game Engine Version

```sh
npm run engine:list
npm run engine:use -- 1.0.0
npm run engine:use  // interactive prompt
```

### Dump Deploy DB

```sh
wrangler d1 export --remote visao-game-db --output dump.sql
```

### Execute Query on Deploy DB

```sh
wrangler d1 execute visao-game-db --remote --command "
  SELECT sql FROM sqlite_master WHERE type='table';
"
```
