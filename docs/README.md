# 🎮 Visão Júnior — Campanha Gamificada

> Campanha interativa de gamificação no campus universitário.  
> Distribuição de doces com QR Code → jogo mobile-first → ranking individual + coletivo por curso.

---

## Índice da Documentação

| Arquivo                              | Conteúdo                                                          |
| ------------------------------------ | ----------------------------------------------------------------- |
| [`README.md`](./README.md)           | Este arquivo — visão geral e contexto                             |
| [`overview.md`](./overview.md)       | Objetivos, stack, fluxo do usuário e identidade visual            |
| [`arquitetura.md`](./arquitetura.md) | Diagrama do sistema, estrutura de pastas, deploy e infraestrutura |
| [`api.md`](./api.md)                 | Contratos de API, modelo de dados e regras de anti-fraude         |
| [`backlogs.md`](./backlogs.md)       | Todas as User Stories dos três times (Projetos, RH, Marketing)    |

---

## O que é esse projeto?

A campanha "Desafio Visão Júnior" é uma ação de guerrilha gamificada no campus universitário. A estratégia combina um elemento físico (distribuição de doces com QR Code) com uma experiência digital (jogo mobile-first acessível via URL direta).

```
Doce com QR Code
       ↓
desafio.visaojunior.com.br
       ↓
Jogo de ponte (Bridge Builder)
       ↓
Score → Ranking individual + por curso
       ↓
Telão no campus com rankings ao vivo
       ↓
Recorrência + Compartilhamento + Reconhecimento da marca
```

---

## Times envolvidos

| Time          | Responsabilidade                                        |
| ------------- | ------------------------------------------------------- |
| **Projetos**  | Desenvolvimento do sistema, jogo e infraestrutura       |
| **RH**        | Captura e análise de dados, operação da campanha física |
| **Marketing** | Identidade visual, assets e comunicação                 |

---

## MVP: 7 dias

| Critério                   | Meta                                      |
| -------------------------- | ----------------------------------------- |
| Mecânica de jogo funcional | ✅ Bridge Builder com colisão e score     |
| API completa               | ✅ start + submit + leaderboard           |
| Ranking individual         | ✅ Top 10 em tempo real                   |
| Ranking por curso          | ✅ Agregação por soma de scores           |
| Deploy no domínio          | ✅ `desafio.visaojunior.com.br`           |
| Mobile-first               | ✅ Touch, < 2s load, 60fps                |
| Anti-fraude básico         | ✅ Rate limit + score plausível           |
| Identidade Visão           | ✅ Dark + verde neon                      |
| Export de dados (RH)       | ✅ CSV via rota autenticada               |
| Distribuição física        | ✅ Kits prontos para primeiro dia de aula |
