# Deploy Cloudflare

## Stack principal

```text
Repositorio
  -> SvelteKit com adapter Cloudflare
  -> Cloudflare Workers
  -> Cloudflare D1
```

Dominio esperado: `desafio.visaojunior.com.br`

## Modos de build usados hoje

### App principal

- rotas em `src/routes`
- adapter Cloudflare
- usa D1

### Build standalone

- rota `/game` em `src/routes`
- adapter static
- publica apenas `/game`
- nao usa backend nem D1
- saida em `game-dist`

### Build Workers

- rotas do app e da API em `src/routes/(server)`
- adapter Cloudflare
- saida em `server-dist`

## Comandos principais

```bash
# desenvolvimento principal
npm run dev

# build cloudflare
npm run build

# preview cloudflare via wrangler
npm run preview

# deploy cloudflare
npm run deploy

# build standalone
npm run build:standalone

# preview standalone
npm run preview:standalone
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
BUG_REPORT_TO_EMAIL
```

`APP_BASE_URL` e usado para montar links absolutos em email. Se estiver ausente, o servidor usa `url.origin`.
`BUG_REPORT_TO_EMAIL` e opcional; se estiver ausente, os reports vao para `bugs@mail.visaojunior.com.br`.

## Observacoes

- O desenvolvimento local usa o ambiente do Wrangler e o D1 persistido em `.wrangler/state/v3/d1`.
- Se voce importar um dump em um banco local ja inicializado, pode bater erro em `d1_migrations already exists`.
- Nao existe hoje um fluxo documentado e suportado de deploy Node/VPS dentro deste repo.
