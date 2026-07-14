# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
pnpm dlx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
pnpm dlx sv@0.12.4 create --template minimal --types ts --add prettier eslint vitest="usages:unit,component" playwright tailwindcss="plugins:typography,forms" sveltekit-adapter="adapter:cloudflare+cfTarget:workers" drizzle="database:sqlite+sqlite:libsql" mdsvex paraglide="languageTags:en, pt+demo:no" mcp="ide:vscode+setup:remote" --install pnpm visao-game
```

## Developing

Once you've created a project and installed dependencies with `pnpm install`, start a development server:

```sh
pnpm run dev

# or start the server and open the app in a new browser tab
pnpm run dev -- --open
```

Local development now uses Wrangler's own local D1 binding instead of a separate `local.db` file.
Apply local migrations before testing server-backed flows:

```sh
pnpm run db:d1:apply:local
```

## Building

To create a production version of your app:

```sh
pnpm run build
```

You can preview the production build with `pnpm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## Deploy

```sh
pnpm run build
pnpm exec wrangler d1 migrations apply visao-game-db --remote
pnpm exec wrangler deploy
```

## Set Engine Version

```sh
pnpm run engine:list
pnpm run engine:use -- 1.0.0
pnpm run engine:use  // interactive prompt
```

## Dump Deploy DB

```sh
wrangler d1 export --remote visao-game-db --output dump.sql
```

## Execute Query on Deploy DB

```sh
wrangler d1 execute visao-game-db --remote --command "
  SELECT sql FROM sqlite_master WHERE type='table';
"
```
