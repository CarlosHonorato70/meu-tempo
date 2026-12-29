# Meu Tempo

Planeje o dia em blocos, foque com cronômetro e compare o planejado com o real.
Página: https://carloshonorato70.github.io/meu-tempo/

- Funciona no iPhone, no Android e no computador, sem loja e sem internet.
- Os dados ficam só no navegador de cada aparelho. Sem conta, sem anúncios, sem rastreamento.
- Não há etapa de montagem: os arquivos deste repositório são o próprio app.

## Para quem for mexer

| Pasta | O que tem |
| --- | --- |
| `js/nucleo` | Regras puras: tempo, repetição, blocos, relatórios, passagem dos dados antigos |
| `js/app` | Guardar, desfazer, arrastar, atalhos |
| `js/telas` | Telas |
| `testes` | `npm test` (regras) e `testes/navegador/*.py` (uso real, com Playwright) |

Depois de alterar qualquer arquivo do app: `npm run versao`. Isso atualiza a lista do `sw.js`; sem isso, os aparelhos não recebem a mudança.

Dados: `meutempo-v2` no navegador. `meutempo-v1` é a cópia do app antigo e nunca é alterada pelo app; só é apagada se a pessoa pedir em Ajustes.

Créditos em [CREDITOS.md](CREDITOS.md).
