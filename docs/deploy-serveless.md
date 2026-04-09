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

## Observacoes

- O ambiente local do Wrangler usa `.wrangler/state/v3/d1`.
- Se voce importar um dump em um banco local ja inicializado, pode bater erro em `d1_migrations already exists`.
- Para deploy em Node/VPS, veja `docs/deploy-vps.md`.
