# Meu Tempo

Planeje o dia em blocos, foque com cronômetro e compare o planejado com o real.
Página: https://carloshonorato70.github.io/meu-tempo/

- Funciona no iPhone, no Android e no computador, sem loja e sem internet.
- Os dados ficam no navegador de cada aparelho. Sem anúncios, sem rastreamento.
- A sincronia entre aparelhos é opcional. Os dados saem cifrados e o servidor não tem a chave.
- Não há etapa de montagem: os arquivos deste repositório são o próprio app.

## Para quem for mexer

| Pasta | O que tem |
| --- | --- |
| `js/nucleo` | Regras puras: tempo, repetição, blocos, relatórios, passagem dos dados antigos |
| `js/app` | Guardar, desfazer, arrastar, atalhos |
| `js/telas` | Telas |
| `nuvem` | Servidor da sincronia: Cloudflare Workers e D1, plano gratuito, uma conta só |
| `testes` | `npm test` (regras) e `testes/navegador/*.py` (uso real, com Playwright) |

Depois de alterar qualquer arquivo do app: `npm run versao`. Isso atualiza a lista do `sw.js`; sem isso, os aparelhos não recebem a mudança.

Dados: `meutempo-v2` no navegador. `meutempo-v1` é a cópia do app antigo e nunca é alterada pelo app; só é apagada se a pessoa pedir em Ajustes.

Sincronia: `js/nucleo/juncao.js` decide o que vale (a mudança mais recente de cada item), `js/app/nuvem.js` transporta, `js/app/cifra.js` cifra. O endereço do servidor fica em `js/app/nuvem-endereco.js` e em `connect-src`, no `index.html`; vazio desliga tudo. Segredos do servidor (`SEGREDO`, `CODIGO_DE_ENTRADA`, `VAPID_PRIVADA`) ficam só no Cloudflare, nunca aqui.

Créditos em [CREDITOS.md](CREDITOS.md).
