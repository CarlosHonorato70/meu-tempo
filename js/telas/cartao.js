// Uma tarefa em lista, e a entrada rápida.
import { html, useState, useRef, useLayoutEffect, Icone, Projeto, corDe } from './ui.js';
import { duracao, nomeDia, hm } from '../nucleo/datas.js';
import { descrever } from '../nucleo/repeticao.js';
import { realDaTarefa } from '../nucleo/relatorio.js';
import { proximosBlocos, gruposPorDia } from '../nucleo/tarefas.js';
import { entender } from '../nucleo/frase.js';
import { minutoDe } from '../nucleo/datas.js';
import { abrirFolha, hoje, nav } from '../app/nav.js';
import * as A from '../app/acoes.js';

let cache = {};
/** Próximo bloco de cada tarefa, calculado uma vez por mudança. */
function proximos(e, h) {
  if (cache.blocos !== e.blocos || cache.tarefas !== e.tarefas || cache.h !== h) cache = { blocos: e.blocos, tarefas: e.tarefas, h, mapa: proximosBlocos(e, h) };
  return cache.mapa;
}

export function Cartao({ e, t, agora, dia }) {
  const h = hoje(), gasto = realDaTarefa(e, t.id, agora), feita = !!t.feitaEm, correndo = e.ativo?.tarefa === t.id;
  const bloco = proximos(e, h).get(t.id);
  const subs = t.subs.length, ok = t.subs.filter(s => s.feita).length;
  const partes = [
    bloco ? html`<span>${nomeDia(bloco.dia, h)}, ${hm(bloco.inicio)}</span>` : t.dia && html`<span class=${t.dia < h && !feita ? 'ruim' : ''}>${t.dia < h && !feita ? 'ficou de ' : ''}${nomeDia(t.dia, h)}</span>`,
    html`<span>${gasto >= 1 && !t.repetir ? `${duracao(gasto)} de ` : ''}${duracao(t.est)}</span>`,
    t.prazo && html`<span class=${t.prazo < h && !feita ? 'ruim' : ''}>prazo ${nomeDia(t.prazo, h)}</span>`,
    subs > 0 && html`<span>${ok}/${subs} passos</span>`, t.repetir && html`<span title=${descrever(t.repetir)}><${Icone} n="repetir" t=${14} /> ${descrever(t.repetir).toLowerCase()}</span>`,
  ];
  return html`<li class=${`cartao ${corDe(e, t.projeto)}${feita ? ' feita' : ''}`} data-tarefa=${t.id} data-arrastar=${feita ? undefined : JSON.stringify({ tipo: 'tarefa', id: t.id, dur: t.est, titulo: t.titulo })}>
    <button class="marcar" role="checkbox" aria-checked=${feita ? 'true' : 'false'} aria-label=${`${feita ? 'Reabrir' : 'Concluir'} ${t.titulo}`} onClick=${() => A.alternar(t.id, feita)}><i>${feita && html`<${Icone} n="certo" t=${16} />`}</i></button>
    <button class="cartao-meio" onClick=${() => abrirFolha('tarefa', { id: t.id })}><b>${t.prio === 1 && !feita && html`<em class="alta">Alta</em>`}${t.titulo}</b><span class="meta"><${Projeto} e=${e} id=${t.projeto} />${partes.filter(Boolean)}</span></button>
    ${!feita && html`<div class="cartao-acoes">${!bloco && html`<button class="so-icone" aria-label=${`Planejar horário para ${t.titulo}`} title="Planejar horário" onClick=${() => abrirFolha('encaixe', { id: t.id, dia: dia || (nav.dia < h ? h : nav.dia) })}><${Icone} n="hoje" /></button>`}
      <button class="so-icone play" disabled=${correndo} aria-label=${correndo ? `${t.titulo} está em foco` : `Começar foco em ${t.titulo}`} title="Começar foco" onClick=${() => { A.focar(t.id); A.trocarAba('foco'); }}><${Icone} n="play" /></button></div>`}</li>`;
}

/** Listas com título por dia. Corta em `max` tarefas, somando todas as partes. */
export function PorDia({ e, lista, agora, h, dia, max = Infinity, nivel = 'h2' }) {
  let resta = max;
  return gruposPorDia(e, lista, h, proximos(e, h)).map(g => { const l = g.tarefas.slice(0, resta); resta -= l.length;
    return l.length > 0 && html`<section key=${g.k} class=${'grupo-dia g-' + g.k} aria-label=${g.nome}><${nivel}>${g.nome} <small>${g.tarefas.length}</small><//><ul class="lista">${l.map(t => html`<${Cartao} key=${t.id} e=${e} t=${t} agora=${agora} dia=${dia} />`)}</ul></section>`; });
}

export function EntradaRapida({ e, extra, foco, aoCriar, agora }) {
  const [v, set] = useState(''), [ign, setIgn] = useState([]), r = useRef(), h = hoje();
  // Espera a folha abrir (efeito do pai) e foca antes da próxima tecla.
  useLayoutEffect(() => { if (foco) queueMicrotask(() => r.current?.focus()); }, []);
  const f = v.trim() ? entender(v, h, minutoDe(agora), ign) : null;
  const criar = ev => { ev.preventDefault(); if (!f) return r.current.focus(); const t = A.criarDaFrase(f, extra); if (t) { set(''); setIgn([]); aoCriar?.(t); r.current?.focus(); } };
  return html`<form class="rapida" onSubmit=${criar}><div class="rapida-linha"><input ref=${r} value=${v} maxlength="300" enterkeyhint="done" autocomplete="off" aria-label="Nova tarefa" aria-describedby="dica-rapida" placeholder="Relatório amanhã 14h 45min #clínica" onInput=${ev => { set(ev.target.value); if (!ev.target.value) setIgn([]); }} />
    <button class="p" type="submit" aria-label="Criar tarefa"><${Icone} n="mais" /></button></div>
    <div class="entendi" id="dica-rapida" aria-live="polite">${f && (f.partes.length || ign.length) ? html`<span class="entendi-t">${f.titulo}</span>${f.partes.map(([tipo, txt]) => html`<button type="button" key=${tipo} class="ficha" title="Não era isso? Toque para ignorar" aria-label=${`${txt}. Toque para ignorar`} onClick=${() => { setIgn([...ign, tipo]); r.current.focus(); }}>${txt}<${Icone} n="fechar" t=${12} /></button>`)}`
      : foco ? 'Escreva como falaria: dia, horário, duração, #projeto, “até sexta”, “toda segunda”.' : ''}</div></form>`;
}
