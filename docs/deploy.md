# Deploy Cloudflare

## Stack principal

```text
Repositorio
  -> SvelteKit com adapter Cloudflare
  -> Cloudflare Workers
  -> Cloudflare D1
```

Dominio atual esperado: `desafio.visaojunior.com.br`

## Comandos principais

```bash
# desenvolvimento
npm run dev

# build cloudflare
npm run build

# preview via wrangler
npm run preview

# deploy
npm run deploy
```

O modo padrao de build e `DEPLOY_TARGET=cloudflare`. Os outros modos existentes sao `node` e `standalone`.

## Migrations D1

```bash
# local
npm run db:d1:apply:local

# remoto
npm run db:d1:apply:remote
```

## Backup e restauracao

### Exportar o banco remoto

```bash
wrangler d1 export visao-game-db --remote --output=./dump.sql
```

### Restaurar no D1 local

```bash
rm -rf .wrangler/state/v3/d1
wrangler d1 execute visao-game-db --local --file=./dump.sql
```

## Variaveis de ambiente

```text
APP_BASE_URL
RESEND_API_KEY
RESEND_FROM_EMAIL
```

`APP_BASE_URL` nao e `base_path` do SvelteKit. Aqui ele so serve para montar links absolutos de email com um dominio canonico; se estiver ausente, o servidor usa `url.origin`.

## Observacoes

- O ambiente local do Wrangler usa `.wrangler/state/v3/d1`.
- Se voce importar um dump em um banco local ja inicializado, pode bater erro em `d1_migrations already exists`.
- Para deploy em Node/VPS, veja `docs/deploy-vps.md`.
