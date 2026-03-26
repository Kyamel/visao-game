# Overview

## Objetivo e Contexto de Negócio

| Dimensão              | Objetivo                                                            |
| --------------------- | ------------------------------------------------------------------- |
| **Alcance**           | Exposição massiva da marca Visão Júnior no início do período letivo |
| **Engajamento**       | Criar competição saudável entre alunos e cursos                     |
| **Dados**             | Coletar nome e curso dos participantes para análise de talentos     |
| **Employer Branding** | Comunicar as áreas da EJ (Web, Mobile, Sistemas) de forma lúdica    |
| **Recorrência**       | Mecânica de high score que incentiva múltiplas partidas             |

---

## Stack Tecnológica

| Camada                | Tecnologia            | Justificativa                                                 |
| --------------------- | --------------------- | ------------------------------------------------------------- |
| **Frontend / App**    | SvelteKit             | Framework moderno, SSR, otimizado para edge                   |
| **Engine de Jogo**    | Phaser 3              | Biblioteca 2D madura, canvas responsivo                       |
| **Backend / API**     | Cloudflare Workers    | Serverless, gratuito, edge-native, compatível com D1          |
| **ORM**               | Drizzle ORM           | Type-safe, leve, funciona em Workers (sem TCP nativo)         |
| **Banco de Dados**    | Cloudflare D1         | SQLite serverless, integrado ao Workers, gratuito             |
| **Alternativa de BD** | Supabase (PostgreSQL) | Se necessário REST/realtime; compatível com Workers via fetch |
| **Deploy**            | Cloudflare Pages      | Deploy automático, edge CDN, domínio customizado              |
| **Validação**         | Zod                   | Schema validation para DTOs e API                             |

> **D1 vs Supabase:** D1 é a escolha preferencial por ser zero-config no ecossistema Cloudflare e eliminar latência de rede. Supabase pode ser usado se features de realtime (rankings ao vivo via WebSocket) forem prioritárias.

---

## Cursos

Cursos fixos aceitos pelo sistema (enum no schema e no Zod):

| Slug                    | Nome exibido             |
| ----------------------- | ------------------------ |
| `engenharia-computacao` | Engenharia de Computação |
| `engenharia-producao`   | Engenharia de Produção   |
| `engenharia-eletrica`   | Engenharia Elétrica      |
| `sistemas-informacao`   | Sistemas de Informação   |

---

## Leaderboard — Dois Modos

| Modo           | Quem aparece                                      | Ranking por curso |
| -------------- | ------------------------------------------------- | ----------------- |
| **Geral**      | Todos os jogadores (com ou sem e-mail verificado) | ❌ Não exibido    |
| **Verificado** | Apenas jogadores com `@ufop.edu.br` confirmado    | ✅ Exibido        |

- E-mail é **opcional** — o jogador pode jogar sem vincular
- Quem vincula um e-mail `@ufop.edu.br` e confirma via magic link entra no modo verificado
- Ranking por curso usa **apenas** jogadores verificados (evita fraude de curso)
- Um e-mail = uma conta (unique constraint na tabela `players`)

---

## Fluxo do Usuário

```
Recebe doce com QR Code
        ↓
Abre desafio.visaojunior.com.br/desafio
        ↓
Tela inicial: [JOGAR] [LEADERBOARD]
        ↓
Primeira partida (sem login)
        ↓
Game Over → Modal: "Qual é o seu nome e curso?"
             (e-mail institucional — opcional)
        ↓
POST /api/run/start (cria player + run)
        ↓
Se informou e-mail @ufop.edu.br:
  → Magic link enviado
  → Clica no link → email_verified = true
  → Entra no leaderboard verificado + ranking por curso
        ↓
Joga novamente → POST /api/run/submit (score)
        ↓
Tela de resultado: score + posição no ranking
        ↓
[JOGAR NOVAMENTE] [VER RANKING] [SITE VISÃO]
```

---

## Identidade Visual

| Elemento            | Valor                                                            |
| ------------------- | ---------------------------------------------------------------- |
| **Background**      | `#0D0D0D`                                                        |
| **Cor primária**    | Verde institucional Visão Júnior                                 |
| **Cor de destaque** | Verde neon (glow)                                                |
| **Estilo**          | Dark futurista / blueprint                                       |
| **Tipografia**      | Consistente com site institucional                               |
| **Efeitos**         | Glow nas bordas, grid técnico de fundo, efeito luminoso na ponte |
| **Personagem**      | Foguete com highlight verde                                      |

### Referência visual

Mockup com 3 telas dark (Stack de Projetos / A Ponte do Futuro / O Diagnóstico Rápido), estilo neon/blueprint com paleta roxa/rosa a ser substituída pela paleta verde Visão.
