# Visao Junior - Space Runner

> Campanha gamificada com jogo mobile-first, leaderboard arcade aberto,
> leaderboard rankeado autenticado e leaderboard institucional UFOP.

---

## Indice da documentacao

| Arquivo | Conteudo |
| --- | --- |
| [`README.md`](./README.md) | Este arquivo e o mapa da documentacao |
| [`overview.md`](./overview.md) | Objetivos do produto, stack e experiencia geral |
| [`arquitetura.md`](./arquitetura.md) | Arquitetura tecnica atual, engine compartilhada e separacao por camadas |
| [`database.md`](./database.md) | Modelo de dados atual, relacoes e rationale de separacao |
| [`auth-leaderboards.md`](./auth-leaderboards.md) | Fluxos de autenticacao, verificacao de email e regras dos 3 leaderboards |
| [`api.md`](./api.md) | Contratos HTTP atuais para auth, runs, replay, leaderboard e social |
| [`deterministic-runtime.md`](./deterministic-runtime.md) | Como a engine compartilhada roda no cliente e no servidor |
| [`replay-architecture.md`](./replay-architecture.md) | Replay versionado e estrategia para congelar engines antigas |
| [`deploy.md`](./deploy.md) | Deploy, infra, variaveis de ambiente e operacao |
| [`backlogs.md`](./backlogs.md) | Backlog e proximos passos |
| [`risks.md`](./risks.md) | Riscos arquiteturais e pontos de atencao |

---

## O que e esse projeto?

O Desafio Visao Junior usa um jogo estilo space runner / shooter para captar
engajamento e leads no inicio do periodo. O jogador entra em `/play`, joga uma
run, e o servidor valida o score por replay deterministico antes de publicar o
resultado.

Hoje o produto tem tres superficies competitivas:

- `arcade`: aberto, aceita runs anonimas e tambem a melhor run de contas autenticadas.
- `ranked`: mostra apenas a melhor run de cada conta autenticada.
- `institutional`: recorte do ranked para contas com email principal verificado `@ufop.edu.br`.

---

## Visao de produto

```text
QR Code / link
      -> /play
      -> Space Runner (Phaser + engine deterministica)
      -> submit de input log
      -> validacao server-side
      -> leaderboard arcade / ranked / institucional
      -> replay e historico de runs
```

---

## Times envolvidos

| Time | Responsabilidade |
| --- | --- |
| Projetos | Sistema, jogo, backend, infraestrutura e integracao |
| RH | Captura e leitura dos dados de participacao |
| Marketing | Identidade visual, assets e comunicacao |
