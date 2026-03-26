# Overview

## Objetivo e Contexto de Negocio

| Dimensao               | Objetivo                                                            |
| ---------------------- | ------------------------------------------------------------------- |
| **Alcance**            | Exposicao massiva da marca Visao Junior no inicio do periodo letivo |
| **Engajamento**        | Competicao saudavel entre alunos e cursos                           |
| **Dados**              | Coletar nome e curso dos participantes                               |
| **Employer Branding**  | Comunicar as areas da EJ (Web, Mobile, Sistemas) de forma ludica     |
| **Recorrencia**        | Mecanica de high score que incentiva multiplas partidas              |

---

## Stack Tecnologica

| Camada                | Tecnologia         | Justificativa                                                   |
| --------------------- | ------------------ | --------------------------------------------------------------- |
| **Frontend / App**    | SvelteKit          | SSR + edge, boa DX e performance                               |
| **Engine de Jogo**    | Phaser 3           | Renderer 2D estavel e leve                                      |
| **Engine Deterministica** | TS puro (`src/lib/engine`) | Mesma simulacao no cliente e servidor                   |
| **Backend / API**     | Cloudflare Workers | Serverless, baixa latencia, integrado ao D1                     |
| **ORM**               | Drizzle ORM        | Type-safe e compativel com D1                                   |
| **Banco de Dados**    | Cloudflare D1      | SQLite serverless                                               |
| **Validacao**         | Zod                | Schemas para payloads                                           |

---

## O Jogo (Space Runner)

- **Genero:** shooter 2D vertical (mobile-first)
- **Loop principal:** sobreviver, destruir inimigos e enfrentar bosses
- **Inputs:** teclado (desktop) e joystick virtual dinamico (mobile)
- **Power-ups:** escudo, tiro duplo, score 2x
- **Pontuacao:** pontos por inimigos + score passivo
- **Boss:** aparece a cada threshold de score
- **Fim da run:** morte (vidas = 0) ou timeout

---

## Leaderboard — Dois Modos

| Modo           | Quem aparece                                     | Ranking por curso |
| -------------- | ------------------------------------------------ | ----------------- |
| **Geral**      | Todos os jogadores                               | ❌                |
| **Verificado** | Apenas jogadores com `@ufop.edu.br` confirmado   | ✅                |

- E-mail e **opcional**
- Verificacao via magic link
- Ranking por curso usa apenas jogadores verificados

---

## Fluxo do Usuario

```
Recebe doce com QR Code
        ↓
Abre /play
        ↓
Start run (server gera seed + submitToken)
        ↓
Joga a run (engine deterministica no cliente)
        ↓
Game Over → overlay de envio de score
        ↓
POST /api/run/submit (inputs + info do jogador)
        ↓
Servidor reexecuta a run e valida
        ↓
Resposta com score oficial + rank
        ↓
Leaderboard / perfil / replay
```

---

## Modo Offline

Existe um modo standalone (`/game`) que roda **sem servidor**:

- score e recorde salvos no navegador
- replays offline em `localStorage`
- sem envio de score

---

## Identidade Visual (alto nivel)

| Elemento         | Direcao                                                        |
| ---------------- | -------------------------------------------------------------- |
| **Background**   | Dark, espacoso, atmosfera futurista                             |
| **Cor primaria** | Verde Visao Junior                                             |
| **Destaques**    | Neon suave e contraste alto                                    |
| **HUD**          | Legivel em mobile, com infos de score, vidas, tempo e buffs     |
