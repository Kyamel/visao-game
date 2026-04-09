# Documentacao

Esta pasta concentra a referencia atual do projeto. O objetivo aqui e manter poucos arquivos, cada um com uma responsabilidade clara.

## Mapa rapido

| Arquivo | Quando ler |
| --- | --- |
| `overview.md` | Entender o produto, a stack e as superficies principais |
| `arquitetura.md` | Entender como frontend, engine, API e banco se conectam |
| `database.md` | Ver o modelo de dados, migrations e importacao de dump |
| `api.md` | Conferir as rotas HTTP realmente expostas hoje |
| `deploy-serveless.md` | Operar o deploy Cloudflare e o D1 local/remoto |
| `deploy-vps.md` | Subir o projeto em Node com Caddy e Podman |

## Regras desta pasta

- `README.md` na raiz do repo e a porta de entrada curta.
- `docs/` e a fonte de verdade escrita para operacao e contexto.
- O projeto usa uma unica flag de modo: `DEPLOY_TARGET=cloudflare|node|standalone`.
- Quando uma area mudar de verdade, a doc correspondente deve mudar junto.
- Se um assunto nao merecer um arquivo proprio, ele deve ser absorvido por um dos arquivos acima.
