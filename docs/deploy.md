# Deploy & Infraestrutura

## Diagrama do Sistema

```
┌────────────────────────────────────────────┐
│              Browser / Mobile              │
│   SvelteKit (Cloudflare Workers)           │
│   ┌─────────┐  ┌──────────────────────┐   │
│   │  /home  │  │  /play (Phaser 3)    │   │
│   └─────────┘  └──────────────────────┘   │
└─────────────────────┬──────────────────────┘
                      │ fetch (JSON API)
┌─────────────────────▼──────────────────────┐
│         Cloudflare Workers (API)           │
│                                            │
│  POST /api/run/start                       │
│  POST /api/run/submit                      │
│  GET  /api/leaderboard                     │
│  GET  /api/leaderboard/me                  │
│  GET  /api/run/:id/replay                  │
│                                            │
│  ┌────────────────┐  ┌──────────────────┐  │
│  │   Services     │  │   Anti-Abuse     │  │
│  │  (business     │  │  (score rules)   │  │
│  │   logic)       │  │                  │  │
│  └───────┬────────┘  └──────────────────┘  │
│          │ Drizzle ORM                     │
└──────────┼─────────────────────────────────┘
           │
┌──────────▼─────────┐
│   Cloudflare D1    │
│   (SQLite edge)    │
│                    │
│  players           │
│  runs              │
│  run_input_chunks  │
└────────────────────┘
```

---

## Deploy

```
Repositorio Git (GitHub)
        ↓
Cloudflare Workers (SvelteKit adapter)
        ↓
Cloudflare D1 (SQLite)
```

Dominio: `desafio.visaojunior.com.br`

---

## Comandos principais (npm)

```bash
# Desenvolvimento local
npm run dev

# Preview com wrangler
npm run preview

# Build
npm run build

# Deploy
npm run deploy

# Build standalone (modo offline)
npm run build:standalone

# Preview do standalone
npm run preview:standalone
```

---

## Banco de Dados (D1)

```bash
# Gerar migrations
npm run db:generate

# Aplicar migrations no D1 local
npm run db:d1:apply:local

# Aplicar migrations no D1 remoto
npm run db:d1:apply:remote
```

Bindings e configuracoes ficam em `wrangler.jsonc`.
