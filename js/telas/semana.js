import { html, Icone, corDe } from './ui.js';
import { Grade } from './agenda.js';
import { ListaLado, Trilho } from './hoje.js';
import { nav, ir, hoje, abrirFolha } from '../app/nav.js';
import * as A from '../app/acoes.js';
import { inicioSemana, somaDias, listaDias, dataCurta, duracao, DIAS, diaSemana, hm } from '../nucleo/datas.js';
import { doDia } from '../nucleo/blocos.js';
import { carga, semHorario, blocoFeito } from '../nucleo/dia.js';
import { planejado, real } from '../nucleo/relatorio.js';
import { previstas } from '../nucleo/repeticao.js';
import { acharTarefa } from '../nucleo/estado.js';

export function Semana({ e, agora, largo, amplo }) {
  const h = hoje(), a = inicioSemana(nav.dia), b = somaDias(a, 7), dias = listaDias(a, b), P = planejado(e, a, b), R = real(e, a, b, agora);
  const topo = html`<header class="topo-tela"><div class="dias"><button class="so-icone" aria-label="Semana anterior" onClick=${() => A.mudarDia(-7)}><${Icone} n="esq" /></button><h1>Semana<small>${dataCurta(a, h)} a ${dataCurta(somaDias(a, 6), h)}</small></h1><button class="so-icone" aria-label="Próxima semana" onClick=${() => A.mudarDia(7)}><${Icone} n="dir" /></button>${(h < a || h >= b) && html`<button class="leve" onClick=${A.verHoje}>Esta semana</button>`}</div>
    <div class="placar"><div class="placar-n"><span class="leg lapis">Plano <b>${duracao(P)}</b></span><span class="leg caneta">Real <b>${duracao(R)}</b></span></div><${Trilho} plano=${P} feito=${R} /></div></header>`;
  if (largo) return html`<div class=${'tela-hoje largo' + (amplo ? '' : ' sem-lado')}>${amplo && html`<section class="lado" aria-label="Tarefas"><${ListaLado} e=${e} dia=${nav.dia} soltas=${[]} agora=${agora} /></section>`}<section class="agenda-area" aria-label="Agenda da semana">${topo}<${Grade} e=${e} dias=${dias} agora=${agora} semana /></section></div>`;
  return html`<div class="tela" data-rola>${topo}<p class="nota">Segure um bloco e arraste para outro dia, ou toque para escolher.</p>
    ${dias.map(d => { const c = carga(e, d), bl = doDia(e, d), so = semHorario(e, d), fut = d > h ? e.tarefas.filter(t => t.repetir && previstas(t, d, somaDias(d, 1)).length && !bl.some(x => x.tarefa === t.id)) : [];
      return html`<section key=${d} class=${'dia-linha' + (d === h ? ' hoje' : '')} data-soltar-dia=${d}><button class="dia-nome" onClick=${() => ir({ aba: 'hoje', dia: d })}><b>${DIAS[diaSemana(d)]}</b><span>${dataCurta(d, h)}</span><span class="dia-soma">${duracao(real(e, d, somaDias(d, 1), agora))} de ${duracao(c.total)}</span></button>${c.passou > 0 && html`<p class="ruim nota">passou ${duracao(c.passou)} do limite</p>`}
        <div class="dia-blocos">${bl.map(x => { const t = acharTarefa(e, x.tarefa); return html`<button key=${x.id} data-bloco=${x.id} class=${`solta ${corDe(e, t.projeto)}${blocoFeito(e, x) ? ' feito' : ''}`} data-arrastar=${JSON.stringify({ tipo: 'bloco', id: x.id, dia: d, inicio: x.inicio, dur: x.dur, titulo: t.titulo })} onClick=${() => abrirFolha('bloco', { id: x.id })}><small>${hm(x.inicio)}</small>${t.titulo}</button>`; })}
          ${so.map(t => html`<button key=${t.id} class=${'solta sem ' + corDe(e, t.projeto)} data-arrastar=${JSON.stringify({ tipo: 'tarefa', id: t.id, dur: t.est, titulo: t.titulo })} onClick=${() => abrirFolha('encaixe', { id: t.id, dia: d })}>${t.titulo}</button>`)}
          ${fut.map(t => html`<span key=${t.id} class=${'solta futura ' + corDe(e, t.projeto)}><${Icone} n="repetir" t=${13} />${t.titulo}</span>`)}${!bl.length && !so.length && !fut.length && html`<span class="nota">Livre</span>`}</div></section>`; })}</div>`;
}
