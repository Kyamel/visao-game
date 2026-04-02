# Analise de Riscos Arquiteturais (2026-03-26)

Este documento lista riscos tecnicos e pontos de atencao identificados na implementacao atual.

---

## Resumo (alto nivel)

| Risco | Impacto | Probabilidade | Observacao curta |
| ----- | ------- | ------------- | ---------------- |
| Replay divergente por mudanca de engine | Alta | Media | Replay usa engine atual sem versionamento |
| Custo de validacao / DoS | Alta | Media | Cada submit re-simula a run inteira |
| Input log grande no D1 | Media | Media | `run_input_chunks` usa um unico chunk JSON |
| Falta de rate limit forte | Media | Media | Sem throttling explicito no start/submit |
| Divergencia sutil cliente x servidor | Media | Baixa | Uso de float/Math pode variar por runtime |
| Storage local (offline + configs) | Baixa | Media | `localStorage` pode estourar quota |

---

## Detalhes e Mitigacoes

### 1. Replay divergente por mudanca de engine
**Risco:** o replay re-simula usando a engine atual. Se constants/logic mudarem, replays antigos podem divergir.

**Impacto:** alto, pois replays podem virar evidencias inconsistentes do score oficial.

**Mitigacoes sugeridas:**
- versionar a engine (ex: `engineVersion` → switch de modulo)
- congelar replay para runs antigas (ex: warning e bloqueio)

---

### 2. Custo de validacao / DoS
**Risco:** `submitRunService` re-simula toda a run de forma sincrona. Runs longas podem consumir CPU e abrir brecha para abuso.

**Impacto:** alto, pode degradar API e elevar custo.

**Mitigacoes sugeridas:**
- rate limit por IP e por player
- limitar tamanho do input log / finalTick
- fila assíncrona para validacao

---

### 3. Input log grande no D1
**Risco:** inputs sao persistidos em um unico chunk (`chunk_index = 0`). Em runs longas, o JSON pode exceder limites de row/coluna.

**Impacto:** medio, pode falhar o replay ou o submit.

**Mitigacoes sugeridas:**
- dividir em chunks reais (por intervalo de ticks)
- compressao (gzip/base64)

---

### 4. Falta de rate limit forte
**Risco:** nao ha rate limit explicito nas rotas de start/submit. O sistema depende apenas de regras de score plausivel.

**Impacto:** medio, vulneravel a spam de runs e submits.

**Mitigacoes sugeridas:**
- rate limit por IP / fingerprint
- janelas de cooldown para start/submit

---

### 5. Divergencia sutil cliente x servidor
**Risco:** engine usa floats e `Math.hypot`. Em teoria, JS pode divergir entre runtimes (browser vs Workers).

**Impacto:** medio, pode gerar rejeicoes falsas.

**Mitigacoes sugeridas:**
- testes de determinismo cross-runtime
- limitar uso de float ou aplicar quantizacao

---

### 6. Storage local (offline + configs)
**Risco:** replays offline + configuracoes (mute/debug) usam `localStorage`. Em devices restritos pode estourar quota.

**Impacto:** baixo, mas pode quebrar UX offline.

**Mitigacoes sugeridas:**
- limitar tamanho/quantidade de replays (ja existe max 30)
- compressao opcional do input log
