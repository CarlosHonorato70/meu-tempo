import { render } from './externo/preact-htm.js';
import { html, useEffect, useState, Icone } from './telas/ui.js';
import { abrir, ler, mudar, assinar, avisos, fecharAviso, avisar, travada, sincronizar, redesenhar, antigoMudou, juntarAntigo } from './app/loja.js';
import { nav, ABAS, virarDia, abrirFolha, hoje } from './app/nav.js';
import * as A from './app/acoes.js';
import { tecla } from './app/atalhos.js';
import * as arrastar from './app/arrastar.js';
import { guardar as guardarCopia } from './app/copias.js';
import { tocar } from './app/aparelho.js';
import { conferir, precisaConferir, pareceEsquecido } from './nucleo/cronometro.js';
import { paraBackup } from './nucleo/backup.js';
import { duracao, MIN } from './nucleo/datas.js';
import { acharTarefa } from './nucleo/estado.js';
import { Hoje } from './telas/hoje.js';
import { Tarefas } from './telas/tarefas.js';
import { Foco, BarraFoco, visor } from './telas/foco.js';
import { Semana } from './telas/semana.js';
import { Relatorios } from './telas/relatorios.js';
import { Ajustes, instalar } from './telas/ajustes.js';
import * as F from './telas/folhas.js';
import { iniciarNuvem, podeConferir, temNuvem } from './app/nuvem.js';
import { FolhaPlanejar, FolhaFechar } from './telas/ritual.js';

const TELAS = { hoje: Hoje, tarefas: Tarefas, foco: Foco, semana: Semana, relatorios: Relatorios, ajustes: Ajustes };
const FOLHAS = { bloco: F.FolhaBloco, encaixe: F.FolhaEncaixe, tarefa: F.FolhaTarefa, registro: F.FolhaRegistro, nova: F.FolhaNova, atalhos: F.FolhaAtalhos, esquecido: F.FolhaEsquecido, planejar: FolhaPlanejar, fechar: FolhaFechar };
const atualizacao = { esperando: null };
const largura = matchMedia('(min-width: 900px)'), ampla = matchMedia('(min-width: 1200px)');

function App() {
  const [, f] = useState(0);
  useEffect(() => { const d = () => f(n => n + 1), soltar = assinar(d); largura.addEventListener('change', d); ampla.addEventListener('change', d); addEventListener('meutempo:desenhar', d); d(); return soltar; }, []);
  const e = ler(), agora = Date.now(), Tela = TELAS[nav.aba], fl = nav.folha, FolhaAtual = fl && FOLHAS[fl.tipo], largo = largura.matches;
  // O aviso precisa ficar dentro da folha aberta, senão o <dialog> o cobre.
  return html`<div class=${`app aba-${nav.aba}${largo ? ' largo' : ''}`}>
    <nav class="menu" aria-label="Principal"><p class="marca" aria-hidden="true"><img src="icon.svg" alt="" width="30" height="30" />Meu Tempo</p>${ABAS.filter(([k]) => largo || k !== 'ajustes').map(([k, n], i) => html`<button key=${k} aria-current=${nav.aba === k ? 'page' : undefined} onClick=${() => A.trocarAba(k)}><${Icone} n=${k} /><span>${n}</span>${largo && html`<kbd aria-hidden="true">${i + 1}</kbd>`}</button>`)}
      ${largo && html`<button class="p nova" onClick=${() => abrirFolha('nova')}><${Icone} n="mais" /><span>Nova tarefa</span><kbd aria-hidden="true">N</kbd></button>`}</nav>
    <main key=${nav.aba} id="conteudo" data-rola>${!largo && nav.aba !== 'ajustes' && html`<button class="engrenagem so-icone" aria-label="Ajustes" onClick=${() => A.trocarAba('ajustes')}><${Icone} n="ajustes" /></button>`}
      ${travada() && html`<div class="recado trava" role="alert">${travada()}</div>`}
      ${antigoMudou() && html`<div class="recado">O app antigo gravou coisas depois da passagem dos dados. <button onClick=${juntarAntigo}>Trazer para cá</button></div>`}
      ${atualizacao.esperando && html`<div class="recado">Há uma versão nova pronta. Seus dados não mudam. <button onClick=${() => { atualizacao.recarregar = true; atualizacao.esperando.postMessage('usar'); }}>Atualizar agora</button></div>`}
      <${Tela} e=${e} agora=${agora} largo=${largo} amplo=${ampla.matches} /></main>
    ${!largo && ['hoje', 'semana'].includes(nav.aba) && html`<button class="fab" aria-label="Nova tarefa" onClick=${() => abrirFolha('nova', { dia: nav.aba === 'hoje' && nav.dia >= hoje() ? nav.dia : '' })}><${Icone} n="mais" t=${28} /></button>`}
    ${e.ativo && nav.aba !== 'foco' && html`<${BarraFoco} e=${e} />`}
    ${FolhaAtual && html`<${FolhaAtual} key=${fl.tipo + (fl.id || '') + fl.n} e=${e} ...${fl} />`}
    <${Aviso} chave=${fl?.n || 0} /></div>`;
}
/** Usa popover para aparecer por cima de folhas abertas. */
function Aviso({ chave }) {
  const a = avisos.atual;
  useEffect(() => { const el = document.getElementById('aviso'); if (!el?.showPopover) return; if (el.matches(':popover-open')) el.hidePopover(); if (a) el.showPopover(); }, [a, chave]);
  const pop = 'popover' in HTMLElement.prototype;
  return html`<div id="aviso" class=${'aviso' + (a ? ' ver' : '')} popover=${pop ? 'manual' : undefined} role="status">${a && html`<span>${a.texto}</span>${a.acao && html`<button onClick=${a.acao}>${a.rotulo}</button>`}<button class="so-icone" aria-label="Fechar aviso" onClick=${fecharAviso}><${Icone} n="fechar" t=${18} /></button>`}</div>`;
}

/** Só observa o relógio: o tempo vem sempre da hora de início. */
let minuto = 0, lembrado = 0;
function pulso() {
  const e = ler(), agora = Date.now(), a = e.ativo;
  if (precisaConferir(a, agora) && podeConferir(a.rodando + a.alvo - a.acumulado)) {
    let fim, quando; mudar(x => { fim = conferir(x, agora); quando = x.ativo?.fimEm; if (!fim) return false; }, { desfazer: false });
    // Se o alvo passou há muito tempo (app fechado), não assusta com som.
    if (fim) { if (e.ajustes.som && agora - quando < 90000) tocar(); avisar(fim === 'foco' ? 'Tempo de foco cumprido.' : 'A pausa acabou.', () => { fecharAviso(); A.trocarAba('foco'); }, 'Ver', 12000); }
  }
  if (a && a.fase === 'foco' && !a.alvo && a.rodando != null && e.ajustes.lembretePausa && lembrado !== a.rodando) {
    const ha = agora - a.rodando;
    if (ha >= e.ajustes.lembretePausa * MIN) { lembrado = a.rodando; if (ha < 180 * MIN) { if (e.ajustes.som) tocar(); avisar(`Você está há ${duracao(ha / MIN)} sem parar. Que tal uma pausa?`, () => { fecharAviso(); A.pausar(); }, 'Pausar', 30000); } }
  }
  document.title = a ? `${visor(a, agora)} ${acharTarefa(e, a.tarefa).titulo}` : 'Meu Tempo';
  const m = Math.floor(agora / MIN); if (m !== minuto) { minuto = m; if (virarDia()) copiaDoDia(); redesenhar(); }
}
const copiaDoDia = () => { const e = ler(); if (!travada() && e.rev) guardarCopia(hoje(), paraBackup(e), Date.now()).catch(() => {}); };
let tema = '';
const aplicarTema = () => { const t = ler().ajustes.tema; if (t !== tema) { tema = t; window.meuTempoTema(t); } };

const situacao = abrir();
assinar(aplicarTema); aplicarTema();
if (temNuvem() && location.hash.startsWith('#entrada=')) { nav.aba = 'ajustes'; setTimeout(() => document.getElementById('sincronia')?.scrollIntoView(), 300); }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => window.meuTempoTema(ler().ajustes.tema));
arrastar.configurar({ soltar: A.soltar }); arrastar.ligar();
document.addEventListener('keydown', tecla);
render(html`<${App} />`, document.getElementById('app'));
if (situacao === 'migrado') avisar(`Seus dados vieram para o app novo: ${ler().tarefas.length} tarefas e ${ler().registros.length} registros. A cópia antiga continua guardada.`, null, '', 12000);
setInterval(pulso, 1000); pulso(); copiaDoDia();
const verEsquecido = () => { if (pareceEsquecido(ler().ativo, Date.now()) && !nav.folha) abrirFolha('esquecido'); };
verEsquecido(); iniciarNuvem(situacao);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { sincronizar(); pulso(); redesenhar(); verEsquecido(); } });
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); instalar.pedido = ev; redesenhar(); });
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const ver = r => { if (r.waiting && navigator.serviceWorker.controller) { atualizacao.esperando = r.waiting; redesenhar(); } };
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    ver(r); r.addEventListener('updatefound', () => { const n = r.installing; n?.addEventListener('statechange', () => { if (n.state === 'installed') ver(r); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (atualizacao.recarregar) location.reload(); });
}
