# Visao Junior — Space Runner

> Campanha gamificada com um jogo mobile-first estilo space shooter.
> QR Code → /play → jogo → leaderboard geral e verificado.

---

## Indice da Documentacao

| Arquivo                                   | Conteudo                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| [`README.md`](./README.md)                | Este arquivo — visão geral e contexto                                       |
| [`overview.md`](./overview.md)            | Objetivos, stack, fluxo do usuário e identidade visual                      |
| [`arquitetura.md`](./arquitetura.md)      | Arquitetura técnica, engine determinística e estrutura do projeto           |
| [`api.md`](./api.md)                      | Contratos de API e DTOs principais                                          |
| [`deterministic-runtime.md`](./deterministic-runtime.md) | Como a engine compartilhada roda no cliente e no servidor |
| [`replay-architecture.md`](./replay-architecture.md)     | Replay via input log (server e offline)                                    |
| [`deploy.md`](./deploy.md)                | Deploy, infra e comandos                                                    |
| [`backlogs.md`](./backlogs.md)            | Backlog atualizado e itens entregues                                        |
| [`riscos.md`](./riscos.md)                | Analise de riscos arquiteturais e pontos de atencao                         |

---

## O que e esse projeto?

A campanha "Desafio Visao Junior" usa um jogo mobile-first para engajar alunos no inicio do periodo letivo. O jogo atual e um **space runner / shooter**: o jogador controla a nave, enfrenta inimigos e bosses, coleta power-ups e acumula score.

```
Doce com QR Code
       ↓
desafio.visaojunior.com.br/play
       ↓
Space Runner (Phaser + engine deterministica)
       ↓
Score → Leaderboard geral + verificado
       ↓
Replays e historico de runs
```

---

## Times envolvidos

| Time          | Responsabilidade                                        |
| ------------- | ------------------------------------------------------- |
| **Projetos**  | Desenvolvimento do sistema, jogo e infraestrutura       |
| **RH**        | Captura e analise de dados, operacao da campanha fisica |
| **Marketing** | Identidade visual, assets e comunicacao                 |
