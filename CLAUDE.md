# Meu Tempo

App para planejar o dia em blocos, focar com cronômetro e comparar o planejado com o real. Página estática (PWA) no GitHub Pages, sem etapa de montagem: os arquivos daqui são o app. Preact + htm em `js/externo`, sem dependências npm.

**O repositório é público, este arquivo também.** Nada de segredos, e-mails ou dados de pessoas.

## Comandos

- `npm run versao`: rode depois de mudar qualquer arquivo do app (`index.html`, `manifest.webmanifest`, `icon.svg`, `CREDITOS.md`, `css`, `js`, `icones` ou as fontes `.woff2`). Não precisa para `nuvem`, `testes`, `README.md` nem este arquivo. Atualiza o `sw.js`; sem isso os aparelhos não recebem a mudança e o `npm test` falha.
- `npm test`: regras e servidor, em segundos.
- Testes de uso real (Playwright em Python), na pasta `testes/navegador`. O ambiente fica fora do repositório, em `~/meu-tempo-trabalho`. Para rodar vários ao mesmo tempo, no Git Bash:
  `~/meu-tempo-trabalho/par.sh "dia.py iphone" "arrastar.py computador" "nuvem.py"`
  - `dia.py`, `arrastar.py`, `topo.py` (topo de Hoje e aviso com Desfazer) e `telas.py` (Tarefas por dia, diferença na agenda, Semana e Foco) pedem a tela: `iphone`, `android` ou `computador`.
  - `fotos.py <tela> <claro|escuro> [chromium|webkit]` fotografa tudo em `testes/capturas` e acusa cortes e alvos pequenos. Use ao mexer no visual.
  - `nuvem.py` e `sempin.py` usam o simulador do Cloudflare, nunca o servidor real.
- `python testes/navegador/servidor.py`: abre o app em `http://127.0.0.1:8123/meu-tempo/`.

## Onde fica cada coisa

- `js/nucleo`: regras puras. Recebem o estado e a hora; não tocam em tela nem em armazenamento.
- `js/app`: guardar e desfazer (`loja.js`), ações (`acoes.js`), navegação (`nav.js`), sincronia (`nuvem*.js`, `cifra.js`, `chave.js`).
- `js/telas`: telas; componentes comuns em `ui.js`, janelas em `folhas.js` e `ritual.js`.
- `nuvem`: servidor da sincronia (Cloudflare Worker + banco D1), de uma conta só.

## Regras que não podem quebrar

- Dados em `localStorage`: `meutempo-v2`. `meutempo-v1` é a cópia do app antigo: só ler; só é apagada se a pessoa pedir em Ajustes. Nunca `localStorage.clear()`: o endereço é dividido com outros apps.
- Toda gravação dos dados passa por `loja.js`: `mudar()` para ações (relê, grava e permite desfazer; automáticas usam `desfazer: false`), `substituir()` para restaurar backup e `trazer()` para a sincronia. Se os dados estiverem ilegíveis ou faltar espaço, nada é gravado por cima.
- Campo novo no estado precisa entrar em `normalizar()` (`js/nucleo/estado.js`), senão some ao reabrir.
- Tempo decorrido = agora − hora de início. Nunca somar tiques.
- Dias são texto `AAAA-MM-DD` no horário local; horários são minutos desde a meia-noite; registros são milissegundos.
- Sincronia: cada item é juntado sozinho e vale a mudança mais recente (`juncao.js`). O conteúdo (tarefas, blocos, registros...) sai cifrado e o servidor nunca recebe a chave. Ele só vê o necessário para funcionar, como a hora das mudanças e dos lembretes e o tipo do aparelho; nunca mande nomes de tarefas abertos. `tema`, `som` e `telaAcesa` não viajam.
- A chave de acesso (PIN, digital, rosto) é opcional: sem ela, o aparelho entra só com o código.
- O endereço do servidor aparece em `js/app/nuvem-endereco.js` e no `connect-src` do `index.html`: mude os dois juntos.
- A política de segurança do `index.html` bloqueia scripts e estilos embutidos ou de fora.
- Nenhuma sugestão é aplicada sem confirmação. O que se arrasta também se faz por botão e teclado.
- Alvos de toque de 44 px, temas claro e escuro, textos em português simples. Nomes no código também em português.
- Código de terceiros: só licença MIT, com aviso em `CREDITOS.md`.

## Publicar

- Só com aprovação do dono, e no mesmo endereço. Enviar para `main` publica o app.
- O servidor é publicado à parte, com o wrangler, a partir de `nuvem/`. `SEGREDO`, `CODIGO_DE_ENTRADA` e `VAPID_PRIVADA` ficam só no Cloudflare.
- App e servidor precisam continuar compatíveis: aparelhos podem estar com a versão anterior até a pessoa tocar em "Atualizar agora".
