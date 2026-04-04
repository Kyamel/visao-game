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
│  POST /api/auth/register                   │
│  POST /api/auth/login                      │
│  POST /api/auth/verify-email               │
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
│  accounts                  │
│  account_credentials       │
│  account_emails            │
│  auth_sessions             │
│  email_verification_tokens │
│  runs                      │
│  run_input_chunks          │
│  account_follows           │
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

---

## Variaveis de ambiente

Para auth e email, o deploy precisa expor:

```text
APP_BASE_URL
RESEND_API_KEY
RESEND_FROM_EMAIL
```

Observacoes:

- `APP_BASE_URL` e usada para gerar o link absoluto de confirmacao
- `RESEND_API_KEY` autentica o envio no Resend
- `RESEND_FROM_EMAIL` define o remetente
- em desenvolvimento, a camada de email faz fallback para log se as variaveis nao estiverem presentes

---

## Desenvolvimento local

O projeto nao usa mais `local.db` em dev.

Agora o fluxo local esperado e:

- `npm run dev` para rodar a app com o adapter Cloudflare
- `wrangler d1 migrations apply visao-game-db --local` para preparar o D1 local
- `createDb()` resolve o binding `D1` do proprio Wrangler, inclusive em desenvolvimento

Isso elimina a divergencia entre um sqlite local paralelo e o D1 usado de verdade
em preview e producao.
