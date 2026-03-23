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

---

## Estrutura de Pastas

```
src/
├── lib/
│   └── server/
│       ├── db/
│       │   ├── schema.ts          # Tabelas Drizzle (players, runs)
│       │   └── client.ts          # Instância do D1 via binding
│       │
│       ├── repositories/
│       │   ├── ranking-repository.ts   # Queries de leaderboard individual e por curso
│       │   ├── player-repository.ts    # Upsert e lookup de jogadores
│       │   └── run-repository.ts       # Criação e finalização de runs
│       │
│       ├── services/
│       │   ├── create-run.service.ts       # Inicia uma sessão de jogo
│       │   ├── submit-score.service.ts     # Valida e persiste score final
│       │   └── get-leaderboard.service.ts  # Agrega rankings individual e por curso
│       │
│       ├── validation/
│       │   ├── create-run.schema.ts    # Zod: { name, course }
│       │   └── submit-score.schema.ts  # Zod: { runId, score, duration }
│       │
│       ├── antiabuse/
│       │   ├── score-rules.ts      # Score máximo plausível por tempo de sessão
│       │   └── fingerprint.ts      # Rate limit por IP + CF fingerprint
│       │
│       └── dto/
│           ├── ranking.dto.ts  # Shape da resposta do leaderboard
│           └── run.dto.ts      # Shape da resposta de criação de run
│
└── routes/
    └── api/
        ├── run/
        │   ├── start/
        │   │   └── +server.ts      # POST — inicia run, retorna runId
        │   └── submit/
        │       └── +server.ts      # POST — submete score, aplica anti-fraude
        ├── auth/
        │   ├── verify-email/
        │   │   └── +server.ts  # POST — solicita magic link
        │   └── confirm/
        │       └── +server.ts  # GET — confirma token, seta email_verified
        └── leaderboard/
            ├── +server.ts          # GET — top 10 geral ou verificado (?mode=)
            └── me/
                └── +server.ts      # GET — posição do jogador em ambos os rankings
```

---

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
