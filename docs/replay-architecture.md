# Replay Architecture

Este assunto foi consolidado em `docs/arquitetura.md`.

Leia principalmente:

- `Runtime deterministico versionado`
- `Replay`
- `Validacao assincrona da run`

Resumo rapido:

- replay nao e video salvo; e re-simulacao
- depende de `seed`, `config`, `engineVersion` e `inputs`
- usa a `engine_version` persistida na run, nunca "a mais nova"
- so fica disponivel para runs `validated`
