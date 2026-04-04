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

## Paraglide Issue

// @ts-ignore - Cloudflare Request type mismatch

## Deplpoy
```sh
npm run build
npx wrangler d1 migrations apply visao-game-db --remote
npx wrangler deploy
```

## Admin
Endpoint GET/POST /api/admin/engine-version — autenticado via Authorization: Bearer <ADMIN_SECRET>

Página /admin/engine?secret=<ADMIN_SECRET> — dropdown com as versões registradas no registry, botão Aplicar

Para usar em dev
Crie .dev.vars na raiz do projeto:

ADMIN_SECRET=sua_senha_aqui
Em produção: wrangler secret put ADMIN_SECRET

## Update engine version example

```sh
sed -i "s|engine/v-1.0.0/|engine/v-2.0.0/|g"
```