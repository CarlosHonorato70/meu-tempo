// Agenda por horas: o plano a lápis, o real a caneta.
import { html, useEffect, useRef, corDe, Icone } from './ui.js';
import { hm, duracao, comSinal, DIAS_CURTOS, diaSemana, minutoDe, dataLonga } from '../nucleo/datas.js';
import { doDia, colunas, conflitos } from '../nucleo/blocos.js';
import { blocoFeito } from '../nucleo/dia.js';
import { reaisDoDia, comparados, planejado, real } from '../nucleo/relatorio.js';
import { previstas } from '../nucleo/repeticao.js';
import { acharTarefa } from '../nucleo/estado.js';
import { abrirFolha, hoje, ir } from '../app/nav.js';
import { somaDias } from '../nucleo/datas.js';

const pc = m => (m / 1440) * 100 + '%';
const HORAS = [...Array(25).keys()];

export function BlocoPlano({ e, b, col, cols, conflito, semana }) {
  const t = acharTarefa(e, b.tarefa), feito = blocoFeito(e, b), correndo = e.ativo?.tarefa === b.tarefa && b.dia === hoje();
  const dados = { tipo: 'bloco', id: b.id, dia: b.dia, inicio: b.inicio, dur: b.dur, titulo: t.titulo };
  const classes = ['bloco', corDe(e, t.projeto), feito && 'feito', b.resolvido && !feito && 'passado', correndo && 'correndo', b.dur < 30 ? 'baixo' : b.dur < 50 && 'medio'].filter(Boolean).join(' ');
  return html`<div class=${classes} role="button" tabindex="0" data-bloco=${b.id} data-arrastar=${JSON.stringify(dados)}
    style=${{ top: pc(b.inicio), height: pc(b.dur), left: (col / cols) * 100 + '%', width: 100 / cols + '%' }}
    aria-label=${`${t.titulo}, planejado das ${hm(b.inicio)} às ${hm(b.inicio + b.dur)}${feito ? ', feito' : ''}${conflito ? ', no mesmo horário de outro bloco' : ''}`}
    title=${semana ? undefined : `${t.titulo}\n${hm(b.inicio)} – ${hm(b.inicio + b.dur)}`}
    onClick=${() => abrirFolha('bloco', { id: b.id })} onKeyDown=${ev => { if (ev.key === 'Enter' && ev.target === ev.currentTarget) { ev.preventDefault(); abrirFolha('bloco', { id: b.id }); } }}>
    <div class="bloco-dentro"><b>${feito && html`<${Icone} n="certo" t=${14} />`}${t.titulo}</b><span class="bloco-h">${hm(b.inicio)} – ${hm(b.inicio + b.dur)}${conflito ? ' · mesmo horário' : ''}</span></div>
    <i class="alca" data-esticar=${b.id} aria-hidden="true"></i></div>`;
}

const soma = (e, d, agora) => { const r = real(e, d, somaDias(d, 1), agora), p = planejado(e, d, somaDias(d, 1)); return r || p ? `${duracao(r)} de ${duracao(p)}` : 'livre'; };
/** No horário planejado, a cor e a posição já dizem qual é a tarefa: aparece a diferença. Fora dele, também o nome. */
const Real = ({ e, x, col, cols }) => {
  const t = acharTarefa(e, x.registro.tarefa), vivo = !x.registro.id, alto = x.fim - x.ini, dif = x.dif == null ? '' : x.dif ? comSinal(x.dif) : 'no tempo';
  const nome = !dif || !x.noPlano, falada = x.dif == null ? '' : x.dif ? `${duracao(x.dif)} a ${x.dif > 0 ? 'mais' : 'menos'} que o plano` : 'no tempo planejado';
  return html`<button class=${`feito-real ${corDe(e, t.projeto)}${vivo ? ' vivo' : ''}${alto < 20 ? ' baixo' : ''}${nome ? '' : ' so-dif'}`} style=${{ top: pc(x.ini), height: pc(alto), left: (col / cols) * 100 + '%', width: 100 / cols + '%' }}
    title=${`${t.titulo}\n${hm(x.ini)} – ${vivo ? 'agora' : hm(x.fim)} (${duracao(alto)})${falada && '\n' + falada}`} aria-label=${`${t.titulo}, feito das ${hm(x.ini)} ${vivo ? 'até agora' : 'às ' + hm(x.fim)}${falada && ', ' + falada}`}
    onClick=${() => (vivo ? ir({ aba: 'foco' }) : abrirFolha('registro', { id: x.registro.id }))}><span>${alto >= 12 && html`${nome && t.titulo}${dif && (!nome || alto >= 36) && html`<b class="dif">${dif}</b>`}`}</span></button>`;
};

/** modo "dia": plano e real em faixas. modo "semana": o real vira um traço na lateral. */
export function Grade({ e, dias, agora, semana, totais }) {
  const r = useRef(), h = hoje(), aj = e.ajustes, chave = dias[0] + dias.length;
  useEffect(() => {
    const c = r.current, px = c.querySelector('.grade-corpo').clientHeight / 1440, temHoje = dias.includes(h);
    const primeiro = Math.min(aj.inicioDia, ...dias.flatMap(d => [...doDia(e, d).map(b => b.inicio), ...reaisDoDia(e, d, agora).map(x => x.ini)]));
    c.scrollTop = Math.max(0, (temHoje ? Math.max(0, minutoDe(agora) - 75) : primeiro - 20) * px);
  }, [chave]);
  return html`<div class=${'grade' + (semana ? ' semana' : '')} ref=${r} data-rola tabindex="-1">
    <div class="grade-topo"><span class="canto"></span>${dias.map(d => (semana
      ? html`<button key=${d} class=${'topo-dia' + (d === h ? ' hoje' : '')} data-soltar-dia=${d} onClick=${() => ir({ aba: 'hoje', dia: d })} aria-label=${`Abrir ${dataLonga(d)}`}><b>${DIAS_CURTOS[diaSemana(d)]} ${+d.slice(8)}</b><span>${soma(e, d, agora)}</span></button>`
      : html`<div key=${d} class=${"topo-faixas" + (totais ? " totais" : "")}><span class="leg lapis">Plano${totais && html` <b>${totais[0]}</b>`}</span><span class="leg caneta">Real${totais && html` <b>${totais[1]}</b>`}</span></div>`))}</div>
    <div class="grade-corpo"><div class="horas" aria-hidden="true">${HORAS.slice(1, 24).map(i => html`<span key=${i} style=${{ top: pc(i * 60) }}>${i}h</span>`)}</div>
      ${dias.map(d => html`<${Coluna} key=${d} e=${e} dia=${d} agora=${agora} semana=${semana} hoje=${h} />`)}</div></div>`;
}

function Coluna({ e, dia, agora, semana, hoje: h }) {
  const aj = e.ajustes, blocos = doDia(e, dia), cf = conflitos(blocos), reais = comparados(e, dia, agora), min = minutoDe(agora);
  const planos = colunas(blocos.map(b => ({ ini: b.inicio, fim: b.inicio + Math.max(b.dur, 15), b })));
  const futuras = e.tarefas.filter(t => t.repetir?.hora != null && dia > h && previstas(t, dia, somaDias(dia, 1)).length && !blocos.some(b => b.tarefa === t.id));
  const clicar = ev => {
    if (ev.target !== ev.currentTarget) return;
    const q = ev.currentTarget.getBoundingClientRect(); abrirFolha('encaixe', { dia, inicio: Math.floor(((ev.clientY - q.top) / q.height) * 1440 / 30) * 30 });
  };
  return html`<div class=${'coluna' + (dia === h ? ' hoje' : '')}>
    <div class="fora" style=${{ top: 0, height: pc(aj.inicioDia) }}></div><div class="fora" style=${{ top: pc(aj.fimDia), bottom: 0 }}></div>
    ${aj.almoco && html`<div class="almoco" style=${{ top: pc(aj.almocoInicio), height: pc(aj.almocoFim - aj.almocoInicio) }}><span>${semana ? '' : 'Almoço'}</span></div>`}
    <div class="faixa-plano" data-grade=${dia} onClick=${clicar}>
      ${futuras.map(t => html`<div key=${t.id} class=${'previsto ' + corDe(e, t.projeto)} style=${{ top: pc(t.repetir.hora), height: pc(t.est) }} title="Vai se repetir aqui"><${Icone} n="repetir" t=${12} /> ${t.titulo}</div>`)}
      ${planos.map(p => html`<${BlocoPlano} key=${p.item.b.id} e=${e} b=${p.item.b} col=${p.col} cols=${p.cols} conflito=${cf.has(p.item.b.id)} semana=${semana} />`)}</div>
    <div class="faixa-real">${colunas(reais).map(p => html`<${Real} key=${(p.item.registro.id || 'vivo')} e=${e} x=${p.item} col=${p.col} cols=${p.cols} />`)}</div>
    ${dia === h && html`<div class="agora" style=${{ top: pc(min) }}><span>${hm(min)}</span></div>`}</div>`;
}
