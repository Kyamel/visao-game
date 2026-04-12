# Deterministic Runtime Architecture

Este conteudo foi incorporado em `docs/arquitetura.md`.

Leia principalmente:

- `Principio central`
- `Runtime deterministico versionado`
- `Replay`

Resumo rapido:

- cliente e servidor executam a mesma simulacao
- Phaser so renderiza o `EngineFrame`
- validacao e replay resolvem a engine pela versao salva na run
