import { html, Icone, Vazio, corDe } from './ui.js';
import { Grade } from './agenda.js';
import { Cartao, EntradaRapida, PorDia } from './cartao.js';
import { nav, hoje, abrirFolha } from '../app/nav.js';
import * as A from '../app/acoes.js';
import { carga, semHorario, sobras } from '../nucleo/dia.js';
import { conflitos, gruposDeConflito, doDia } from '../nucleo/blocos.js';
import { real } from '../nucleo/relatorio.js';
import { dataLonga, duracao, minutoDe, somaDias, nomeDia } from '../nucleo/datas.js';
import { filtrar } from '../nucleo/tarefas.js';

const maiuscula = s => s[0].toUpperCase() + s.slice(1);

/** O plano é o trilho tracejado; o real é a tinta que o preenche. */
export function Trilho({ plano, feito, limite }) {
  const max = Math.max(plano, feito, limite || 0, 1);
  return html`<div class="trilho" role="img" aria-label=${`Planejado ${duracao(plano)}, real ${duracao(feito)}${limite ? `, limite ${duracao(limite)}` : ''}`}>
    ${plano > 0 && html`<i class="trilho-plano" style=${{ width: (plano / max) * 100 + '%' }}></i>`}<i class="trilho-real" style=${{ width: (feito / max) * 100 + '%' }}></i>${limite ? html`<i class="trilho-limite" style=${{ left: (limite / max) * 100 + '%' }}></i>` : ''}</div>`;
}

/** Leva a agenda até os blocos que se cruzam e os destaca por um instante. Cada toque vai ao trecho seguinte. */
let proximo = { dia: '', n: 0 };
function mostrarConflito(dia, grupos) {
  const g = document.querySelector('.grade'); if (!g) return;
  const n = proximo.dia === dia ? proximo.n % grupos.length : 0, grupo = grupos[n]; proximo = { dia, n: n + 1 };
  const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches, el = b => g.querySelector(`[data-bloco="${CSS.escape(b.id)}"]`);
  g.scrollTo({ top: g.querySelector('.grade-corpo').clientHeight * grupo[0].inicio / 1440 - g.clientHeight / 4, behavior: calmo ? 'auto' : 'smooth' });
  for (const b of grupo) el(b)?.animate([{ outline: '3px solid var(--margem)' }, { outline: '3px solid var(--margem)', offset: .8 }, { outline: '3px solid transparent' }], 2400);
  el(grupo[0])?.focus({ preventScroll: true });
}

/** Celular: um botão em destaque conforme o momento, avisos em uma linha e os totais no alto das colunas. */
function HojeCelular({ e, agora, dia, h, c, feito, soltas, sb, fechado, vazio, dias }) {
  const grupos = gruposDeConflito(doDia(e, dia)), planejado = e.dias[dia]?.planejadoEm, acabou = dia < h || (dia === h && minutoDe(agora) >= e.ajustes.fimDia);
  const vez = !acabou && !planejado ? 'planejar' : acabou && !fechado && !vazio ? 'fechar' : '', classe = k => (vez === k ? 'p' : 'leve');
  const avisos = [
    c.passou > 0 && ['planejar', `Passou ${duracao(c.passou)} do limite`, () => abrirFolha('planejar', { dia })],
    sb.length > 0 && ['sobras', sb.length === 1 ? 'Sobrou 1 tarefa' : `Sobraram ${sb.length} tarefas`, () => abrirFolha('planejar', { dia: h })],
    grupos.length > 0 && ['conflito', grupos.length === 1 ? `${grupos[0].length} no mesmo horário` : `${grupos.length} horários com choque`, () => mostrarConflito(dia, grupos)],
  ].filter(Boolean);
  return html`<div class="tela-hoje compacta"><header class="topo-tela">${dias}
      <div class="ritual">${dia >= h && html`<button class=${classe('planejar')} onClick=${() => abrirFolha('planejar', { dia })}>Planejar o dia</button>`}${dia <= h && html`<button class=${classe('fechar')} onClick=${() => abrirFolha('fechar', { dia })}>${fechado ? 'Ver fechamento' : 'Fechar o dia'}</button>`}</div></header>
    ${avisos.length > 0 && html`<div class="recados-linha">${avisos.map(([k, texto, ir]) => html`<button key=${k} class="recado" onClick=${ir}>${texto}</button>`)}</div>`}
    ${vazio && html`<div class="recados"><p class="dica">Nada planejado. Toque em um horário vazio${dia >= h ? ' ou em “Planejar o dia”' : ''}.</p></div>`}
    ${soltas.length > 0 && html`<div class="bandeja" aria-label="Sem horário"><span>Sem horário: segure e arraste, ou toque</span><div class="bandeja-l">${soltas.map(t => html`<button key=${t.id} class=${'solta ' + corDe(e, t.projeto)} data-arrastar=${JSON.stringify({ tipo: 'tarefa', id: t.id, dur: t.est, titulo: t.titulo })} onClick=${() => abrirFolha('encaixe', { id: t.id, dia })}>${t.titulo}<small>${duracao(t.est)}</small></button>`)}</div></div>`}
    <${Trilho} plano=${c.total} feito=${feito} limite=${c.limite} />
    <${Grade} e=${e} dias=${[dia]} agora=${agora} totais=${[duracao(c.total), duracao(feito)]} /></div>`;
}

export function Hoje({ e, agora, largo }) {
  const h = hoje(), dia = nav.dia, c = carga(e, dia), feito = real(e, dia, somaDias(dia, 1), agora), soltas = semHorario(e, dia), cf = conflitos(doDia(e, dia)).size, sb = dia === h ? sobras(e, h) : [], fechado = e.dias[dia]?.fechadoEm;
  const dias = html`<div class="dias"><button class="so-icone" aria-label="Dia anterior" onClick=${() => A.mudarDia(-1)}><${Icone} n="esq" /></button>
      <h1>${dia === h ? 'Hoje' : maiuscula(nomeDia(dia, h))}<small>${dataLonga(dia)}</small></h1><button class="so-icone" aria-label="Próximo dia" onClick=${() => A.mudarDia(1)}><${Icone} n="dir" /></button>
      ${dia !== h && html`<button class="leve" onClick=${A.verHoje}>Ir para hoje</button>`}</div>`;
  const vazio = !c.total && !feito && !doDia(e, dia).length;
  if (!largo) return html`<${HojeCelular} ...${{ e, agora, dia, h, c, feito, soltas, sb, fechado, vazio, dias }} />`;
  const topo = html`<header class="topo-tela">${dias}
    <div class="placar"><div class="placar-n"><span class="leg lapis">Plano <b>${duracao(c.total)}</b></span><span class="leg caneta">Real <b>${duracao(feito)}</b></span></div><${Trilho} plano=${c.total} feito=${feito} limite=${c.limite} /></div>
    <div class="ritual">${dia >= h && html`<button class=${e.dias[dia]?.planejadoEm ? '' : 'p'} onClick=${() => abrirFolha('planejar', { dia })}>Planejar o dia</button>`}${dia <= h && html`<button onClick=${() => abrirFolha('fechar', { dia })}>${fechado ? 'Ver fechamento' : 'Fechar o dia'}</button>`}</div></header>`;
  const recados = html`${c.passou > 0 && html`<p class="recado">Não cabe: o plano passou do seu limite em <b>${duracao(c.passou)}</b>. Mova algo para outro dia.</p>`}
    ${cf > 0 && html`<p class="dica">${cf} blocos dividem o mesmo horário.</p>`}
    ${sb.length > 0 && html`<button class="recado" onClick=${() => abrirFolha('planejar', { dia: h })}>${sb.length === 1 ? 'Sobrou 1 tarefa' : `Sobraram ${sb.length} tarefas`}. Decidir agora</button>`}`;
  return html`<div class="tela-hoje largo"><section class="lado" aria-label="Tarefas"><${ListaLado} e=${e} dia=${dia} soltas=${soltas} agora=${agora} /></section>
    <section class="agenda-area" aria-label="Agenda">${topo}<div class="recados">${recados}${vazio && html`<p class="dica">Arraste uma tarefa da esquerda para um horário, ou clique em um espaço vazio da agenda.</p>`}</div><${Grade} e=${e} dias=${[dia]} agora=${agora} /></section></div>`;
}

/** Coluna de tarefas do computador: primeiro o que é do dia, depois o resto. */
export function ListaLado({ e, dia, soltas, agora }) {
  const h = hoje(), f = nav.filtro, resto = filtrar(e, { texto: f.texto }, h).filter(t => !soltas.includes(t));
  return html`<h2 class="lado-t">Tarefas</h2><${EntradaRapida} e=${e} agora=${agora} extra=${{}} />
    <${Busca} />
    <div class="lado-rola">${soltas.length > 0 && !f.texto && html`<h3>${dia === h ? 'Para hoje' : 'Para este dia'}, sem horário</h3><ul class="lista">${soltas.map(t => html`<${Cartao} key=${t.id} e=${e} t=${t} agora=${agora} dia=${dia} />`)}</ul>`}
    ${resto.length > 0 && !f.texto && html`<${PorDia} e=${e} lista=${resto} agora=${agora} h=${h} dia=${dia} nivel="h3" />`}
    ${f.texto && resto.length > 0 && html`<h3>Encontradas</h3><ul class="lista">${[...soltas.filter(t => filtrar(e, { texto: f.texto }, h).includes(t)), ...resto].map(t => html`<${Cartao} key=${t.id} e=${e} t=${t} agora=${agora} dia=${dia} />`)}</ul>`}
    ${!resto.length && !soltas.length && html`<${Vazio} titulo=${f.texto ? 'Nada encontrado' : 'Nenhuma tarefa aberta'}><p>${f.texto ? 'Tente outra palavra.' : 'Escreva a primeira no campo acima. Pode incluir dia, horário e duração.'}</p><//>`}</div>`;
}
export const Busca = () => html`<label class="busca"><${Icone} n="busca" t=${18} /><input type="search" data-busca aria-label="Buscar tarefas" placeholder="Buscar" value=${nav.filtro.texto} onInput=${ev => { nav.filtro = { ...nav.filtro, texto: ev.target.value }; dispatchEvent(new Event('meutempo:desenhar')); }} /></label>`;
