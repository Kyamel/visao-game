# Deploy em VPS com Podman + Caddy

Este projeto continua pronto para Cloudflare Workers, mas agora tambem tem uma trilha separada para VPS usando Node.js, SQLite/libsql, Caddy e containers via Podman.

## O que muda ao sair da Cloudflare

- O adapter deixa de ser `adapter-cloudflare` e passa para `adapter-node`
- O banco deixa de usar o binding `D1` e passa a usar `DATABASE_URL`
- O app continua com SQLite, mas agora em um arquivo persistido em volume
- Emails continuam funcionando, mas fora do Worker nao existe `waitUntil`; no Node o envio roda como tarefa async normal
- O proxy reverso passa a ser o Caddy, que pode servir so em `:80` ou emitir TLS automatico se voce apontar um dominio valido

## Arquivos adicionados

- `Dockerfile`
- `ops/docker/entrypoint.sh`
- `ops/podman/compose.yml`
- `ops/podman/caddy/Caddyfile`
- `ops/podman/.env.vps.example`
- `scripts/import-d1-dump.mjs`
- `scripts/migrate-node-db.mjs`

## Variaveis obrigatorias

```text
DATABASE_URL=file:/data/visao-game.db
APP_BASE_URL=https://desafio.seudominio.com
CADDY_SITE_ADDRESS=desafio.seudominio.com
```

## Variaveis opcionais

```text
D1_DUMP_PATH=/import/d1-export.sql
RESEND_API_KEY=
RESEND_FROM_EMAIL=
SKIP_DB_MIGRATIONS=0
FORCE_D1_IMPORT=0
```

Se `RESEND_API_KEY` e `RESEND_FROM_EMAIL` nao forem definidos, os fluxos que exigem email vao falhar em producao.

## Build local no modo VPS

```bash
npm run build:node
npm run db:node:import-d1
npm run db:node:migrate
npm run start:node
```

## Subindo com Podman

1. Copie `ops/podman/.env.vps.example` para um arquivo real de ambiente.
2. Ajuste `APP_BASE_URL` e `CADDY_SITE_ADDRESS`.
3. Se for reaproveitar os dados do D1, coloque o dump SQL em `ops/podman/import/d1-export.sql`.
4. Se for usar email, preencha as credenciais do Resend.
5. Suba os containers:

```bash
podman compose --env-file ops/podman/.env.vps.example -f ops/podman/compose.yml up -d --build
```

## Persistencia

O banco fica no volume `visao-game-data`, montado em `/data` no container da aplicacao.

## Observacoes operacionais

- O Caddy faz o proxy para `app:3000` e ja cobre o caso simples de TLS automatico quando `CADDY_SITE_ADDRESS` aponta para um dominio publico.
- Se voce mantiver a VPS atras da Cloudflare, pode continuar usando o dominio atual e aproveitar TLS/proxy na borda.
- O projeto agora usa a mesma pasta `drizzle/` no Node e no D1.
- A pasta `drizzle/` foi consolidada em uma baseline `0001_current_schema.sql`, baseada no schema final atual do banco remoto.
- Essa `0001` e idempotente com `IF NOT EXISTS`, entao ela pode ser aplicada em banco novo e tambem em um D1 remoto que ja tenha passado pelas migrations antigas.
- No Node, quando um dump do D1 e importado, o script inicializa o ledger `__drizzle_migrations` apontando para essa mesma baseline `0001`, e as proximas migrations seguem a partir dela.
