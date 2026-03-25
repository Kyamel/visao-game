# Arquitetura

## Diagrama do Sistema

```
┌────────────────────────────────────────────┐
│              Browser / Mobile              │
│   SvelteKit (Cloudflare Pages)             │
│   ┌─────────┐  ┌──────────────────────┐   │
│   │  /home  │  │  /desafio (Phaser 3) │   │
│   └─────────┘  └──────────────────────┘   │
└─────────────────────┬──────────────────────┘
                      │ fetch (JSON API)
┌─────────────────────▼──────────────────────┐
│         Cloudflare Workers (API)            │
│                                            │
│  POST /api/run/start                       │
│  POST /api/run/submit                      │
│  GET  /api/leaderboard                     │
│  GET  /api/leaderboard/me                  │
│                                            │
│  ┌────────────────┐  ┌──────────────────┐  │
│  │   Services     │  │   Anti-Abuse     │  │
│  │  (business     │  │  (rate limit +   │  │
│  │   logic)       │  │   score rules)   │  │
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
└────────────────────┘
```


## Deploy & Infraestrutura

```
Repositório Git (GitHub)
        ↓
Cloudflare Pages (build automático on push)
        ↓
Cloudflare Workers (API serverless — mesmo projeto)
        ↓
Cloudflare D1 (banco SQLite edge — binding nativo)

Domínio: desafio.visaojunior.com.br
DNS:     CNAME → <projeto>.pages.dev (Cloudflare)
```

### Variáveis de Ambiente

```env
DB=           # Binding D1 (configurado no painel Cloudflare, não em .env)
ADMIN_TOKEN=  # Token estático para rota /admin/export (RH)
```

### Comandos principais

```bash
# Desenvolvimento local
pnpm dev

# Aplicar migrations no D1 local
pnpm drizzle-kit push

# Deploy
pnpm build && wrangler pages deploy
```
