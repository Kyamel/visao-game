# Backlogs

## Time de Projetos — Desenvolvimento

**Epic: Plataforma + Jogo (Bridge Builder) + Dados**

---

### US1 — Setup do Projeto SvelteKit

> Como desenvolvedor, quero estruturar o projeto base.

- [ ] Projeto funcional com SvelteKit + TypeScript
- [ ] Rota `/desafio` criada e acessível
- [ ] Deploy preparado na Cloudflare Pages
- [ ] Variáveis de ambiente configuradas

---

### US2 — Integração Phaser no SvelteKit

> Como desenvolvedor, quero embedar o jogo sem conflito de SSR.

- [ ] Inicialização do Phaser via `onMount`
- [ ] Destroy da instância ao sair da rota
- [ ] Canvas responsivo (mobile-first, sem scroll horizontal)
- [ ] Sem vazamento de memória entre navegações

---

### US3 — Mecânica do Jogo (Bridge Builder)

> Como desenvolvedor, quero implementar a mecânica principal.

**Descrição técnica:**

- Pressionar e segurar → ponte cresce verticalmente
- Soltar → ponte gira 90° até posição horizontal
- Comprimento correto → personagem (foguete) atravessa
- Comprimento incorreto → queda (game over)

- [ ] Rotação suave da ponte (tween Phaser)
- [ ] Detecção precisa de colisão
- [ ] Loop contínuo de fases com distâncias variáveis
- [ ] Responsivo a touch (mobile) e mouse (desktop)

---

### US4 — Sistema de Pontuação

> Como desenvolvedor, quero calcular score baseado no progresso.

- [ ] +1 ponto por plataforma alcançada
- [ ] Incremento progressivo (bônus por sequência)
- [ ] Exibição em tempo real na UI
- [ ] Score salvo em estado local até o envio

---

### US5 — API: Iniciar Run

> Como desenvolvedor, quero criar uma sessão antes de jogar.

- [ ] `POST /api/run/start` valida campos com Zod
- [ ] Curso validado contra enum fixo: `engenharia-computacao`, `engenharia-producao`, `engenharia-eletrica`, `sistemas-informacao`
- [ ] `email` opcional no body; se `@ufop.edu.br`, faz upsert por e-mail (1 conta por endereço)
- [ ] Retorna `runId` + `playerId` + `emailPendingVerification`
- [ ] Rate limit: máx. 10 runs/hora por IP

---

### US5b — Verificação de E-mail Institucional (Magic Link)

> Como desenvolvedor, quero verificar que o jogador é da UFOP via e-mail.

- [ ] `POST /api/auth/verify-email` valida domínio `@ufop.edu.br`
- [ ] Gera token único com TTL de 30 min na tabela `email_verification_tokens`
- [ ] Envia e-mail com link de confirmação (via Resend ou Mailchannels — compatíveis com Workers)
- [ ] `GET /api/auth/confirm?token=` seta `email_verified = true` e redireciona para `/desafio?verified=true`
- [ ] Token expirado ou já usado redireciona para `/desafio?verified=false`
- [ ] Reenvio cancela token anterior (idempotência)
- [ ] `409` se e-mail já verificado por outra conta

---

### US6 — API: Envio de Score

> Como desenvolvedor, quero persistir o score ao final da partida.

- [ ] `POST /api/run/submit` valida `runId` existente e não expirado
- [ ] Aplica regras anti-fraude antes de persistir
- [ ] Atualiza `best_score` do jogador se necessário
- [ ] Integração com D1 via Drizzle
- [ ] Response inclui `verified` para o cliente exibir badge

---

### US7 — API: Leaderboard (Dois Modos)

> Como desenvolvedor, quero retornar rankings em modo geral e verificado.

- [ ] `GET /api/leaderboard?mode=geral` — top 10 todos os jogadores
- [ ] `GET /api/leaderboard?mode=verificado` — top 10 só `@ufop.edu.br` confirmados + ranking por curso
- [ ] `courses` só presente no modo `verificado`
- [ ] Cache de 30s por modo

---

### US8 — API: Posição do Jogador

> Como desenvolvedor, quero exibir a posição do jogador após a partida.

- [ ] `GET /api/leaderboard/me?runId=uuid` retorna rank + score + dados do player

---

### US9 — Persistência Local

> Como desenvolvedor, quero melhorar a UX com dados locais.

- [ ] `localStorage` salva `high_score` e `runId` da última partida
- [ ] Exibição do high score pessoal na tela do jogo
- [ ] Recuperação automática ao reabrir

---

### US10 — Anti-Fraude Leve

> Como desenvolvedor, quero evitar manipulação de score.

- [ ] Rate limit por `CF-Connecting-IP`
- [ ] Validação de score plausível no servidor (`score ≤ floor(duration / 2)`)
- [ ] Rejeição silenciosa — sem expor motivo ao cliente
- [ ] Runs expiradas (> 2h) rejeitadas

---

### US11 — Responsividade e Performance

> Como desenvolvedor, quero garantir fluidez no mobile.

- [ ] 60fps estável em dispositivos médios
- [ ] Canvas escala corretamente em diferentes aspect ratios
- [ ] Carregamento inicial < 2s
- [ ] Sem layout shift

---

### US12 — Deploy em Subdomínio

> Como desenvolvedor, quero publicar o sistema isolado.

- [ ] Deploy na Cloudflare Pages
- [ ] Domínio configurado: `desafio.visaojunior.com.br`
- [ ] Bindings D1 configurados no painel
- [ ] Preview deploys ativos para branches de feature

---

---

## Time de RH — Dados & Employer Branding

**Epic: Captura de Dados + Employer Branding + Análise**

---

### US1 — Captura de Nome e Curso

> Como RH, quero identificar os participantes para análise de talentos.

- [ ] Modal exibido após a primeira partida (não antes — sem fricção)
- [ ] Campos obrigatórios: Nome e Curso
- [ ] Validação simples (não vazio, mín. 2 caracteres)

---

### US2 — Ranking Individual (Identificação de Talentos)

> Como RH, quero visualizar os melhores jogadores.

- [ ] Top 10 com Nome, Curso e Score
- [ ] Atualização em tempo real (polling 30s)
- [ ] Dados exportáveis

---

### US3 — Ranking por Curso (Análise Estratégica)

> Como RH, quero identificar quais cursos têm maior engajamento.

- [ ] Agrupamento por curso com soma dos melhores scores
- [ ] Métrica: `total_score` e `player_count` por curso
- [ ] Ordenação decrescente

---

### US4 — Mapeamento de Engajamento por Curso

> Como RH, quero analisar volume de participação por curso.

- [ ] Número de jogadores únicos por curso
- [ ] Comparativo entre cursos
- [ ] Dados acessíveis no painel de export

---

### US5 — Exportação de Dados

> Como RH, quero utilizar os dados fora da plataforma.

- [ ] Export CSV em rota autenticada (`/admin/export`)
- [ ] Campos: Nome, Curso, Score, Data da partida
- [ ] Autenticação por token estático (`ADMIN_TOKEN`)

---

### US6 — Branding da EJ no Jogo

> Como RH, quero que o jogo comunique as áreas da Visão Júnior.

- [ ] Elementos visuais representam: Web, Mobile, Sistemas
- [ ] Integração visual sutil — sem poluir o gameplay
- [ ] Ícones/tiles temáticos nas plataformas

---

### US8 — Execução Física da Campanha

> Como RH, quero preparar e executar a distribuição dos materiais no campus.

- [ ] Impressão dos materiais fornecidos pelo Marketing (arte com QR Code)
- [ ] Aquisição de doces/brindes em quantidade definida
- [ ] Organização dos kits (doce + papel com mensagem + QR Code)
- [ ] Definição de pontos e horários de distribuição no campus
- [ ] Distribuição iniciada nos primeiros dias de aula
- [ ] Escala de responsáveis definida

---

---

## Time de Marketing — Visual & Aquisição

**Epic: Identidade Visual + Aquisição + Engajamento**

---

### US1 — Identidade Visual Alinhada à Visão Júnior

> Como marketing, quero que toda a interface utilize a identidade da Visão.

- [ ] Background `#0D0D0D`
- [ ] Gradiente roxo/rosa → verde institucional (base) + verde neon (highlight)
- [ ] Logo da Visão na tela inicial
- [ ] Tipografia consistente com o site institucional

---

### US2 — Estética do Jogo

> Como marketing, quero que o jogo mantenha estética futurista com identidade Visão.

- [ ] Plataformas com bordas em glow verde
- [ ] Ponte com efeito luminoso progressivo durante crescimento
- [ ] Personagem (foguete) com highlight verde
- [ ] Fundo com grid técnico estilo blueprint

---

### US3 — Entrada Sem Fricção via QR Code

> Como usuário, quero acessar o jogo rapidamente.

- [ ] URL direta: `/desafio` (sem redirecionamentos)
- [ ] Sem login antes da primeira partida
- [ ] Carregamento < 2s em 4G

---

### US4 — Copy da Campanha (Física + Digital)

> Como marketing, quero mensagens claras que comuniquem o desafio.

- [ ] Mensagem curta no papel do doce (máx. 2 linhas)
- [ ] CTA: "Jogue" + "Suba no Ranking"
- [ ] Alinhamento entre linguagem física e digital
- [ ] QR Code testado antes da impressão

---

### US5 — Tela Inicial (Home do Jogo)

> Como usuário, quero uma interface clara para iniciar.

- [ ] Botão principal "JOGAR"
- [ ] Botão secundário "LEADERBOARD"
- [ ] Indicação visual do recorde pessoal (se houver)
- [ ] Layout alinhado ao mockup de referência

---

### US6 — Feedback Pós-Partida (Game Over)

> Como usuário, quero ver meu desempenho imediatamente após o fim.

- [ ] Score final exibido com animação
- [ ] Indicação se bateu o próprio recorde
- [ ] Botão "Jogar Novamente"
- [ ] Botão "Ver Ranking"
- [ ] CTA para o site institucional da Visão Júnior

---

### US7 — Ranking Visível e Atrativo

> Como usuário, quero visualizar rankings de forma engajante.

- [ ] Top 10 individual com destaque para o jogador atual
- [ ] Atualização rápida (máx. 30s)
- [ ] Layout funcional em celular e em telão

---

### US8 — Ranking por Curso (Engajamento Coletivo)

> Como usuário, quero ver qual curso está liderando.

- [ ] Lista de cursos por score total
- [ ] Destaque visual para o primeiro colocado
- [ ] Aba ou tela separada do ranking individual

---

### US9 — Ativação Física da Campanha

> Como marketing, quero executar a distribuição no campus.

- [ ] Papel com QR Code impresso e testado
- [ ] Mensagem padronizada e revisada
- [ ] Distribuição em horários estratégicos (entrada/saída de aulas, intervalo)
- [ ] Integração com telão do campus para ranking ao vivo
