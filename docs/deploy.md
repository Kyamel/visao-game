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

### Build only-game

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

# build only-game
npm run build:only-game

# preview only-game
npm run preview:only-game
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

### Local

O Wrangler carrega `.dev.vars` apenas no desenvolvimento local (`wrangler dev` /
`npm run preview`). Esse arquivo nao e enviado para o Worker em producao.

```bash
cp .dev.vars.example .dev.vars
```

### Producao

`JWT_SECRET` e obrigatorio em producao. Sem ele, qualquer request do app principal
falha com 500 porque o servidor nao consegue validar/criar cookies de auth.

```bash
# gere um valor longo e guarde em um gerenciador de senhas
openssl rand -base64 48

# depois cole o valor quando o Wrangler pedir
npm run secrets:jwt
```

Para conferir os secrets cadastrados:

```bash
npm run secrets:list
```

```text
JWT_SECRET
APP_BASE_URL
RESEND_API_KEY
RESEND_FROM_EMAIL
BUG_REPORT_TO_EMAIL
```

`APP_BASE_URL` e usado para montar links absolutos em email. Se estiver ausente, o servidor usa `url.origin`.
`RESEND_API_KEY` e `RESEND_FROM_EMAIL` sao necessarios para enviar emails reais.
`BUG_REPORT_TO_EMAIL` e opcional; se estiver ausente, os reports vao para `bugs@mail.visaojunior.com.br`.

## Observacoes

- O desenvolvimento local usa o ambiente do Wrangler e o D1 persistido em `.wrangler/state/v3/d1`.
- Se voce importar um dump em um banco local ja inicializado, pode bater erro em `d1_migrations already exists`.
- Nao existe hoje um fluxo documentado e suportado de deploy Node/VPS dentro deste repo.
