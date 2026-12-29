// Planejar o dia (três passos) e fechar o dia.
import { html, useState, Folha, Icone, Passos, Projeto, Texto } from './ui.js';
import { EntradaRapida } from './cartao.js';
import { Trilho } from './hoje.js';
import { hoje, fecharFolha } from '../app/nav.js';
import * as A from '../app/acoes.js';
import { mudar, avisar } from '../app/loja.js';
import { sobras, carga, semHorario, pendentes, feitasNoDia, levar } from '../nucleo/dia.js';
import { sugerir, doDia } from '../nucleo/blocos.js';
import { planejar } from '../nucleo/tarefas.js';
import { acharTarefa, abertas } from '../nucleo/estado.js';
import { real } from '../nucleo/relatorio.js';
import { duracao, hm, nomeDia, somaDias, comSinal } from '../nucleo/datas.js';

/** Destino de uma tarefa que sobrou: botões, porque a decisão é da pessoa. */
function Destino({ e, t, de, principal, rotulo }) {
  const h = hoje(), [outro, set] = useState(false);
  return html`<li class="destino"><div><b>${t.titulo}</b><span class="meta"><${Projeto} e=${e} id=${t.projeto} /><span>${duracao(t.est)}</span><span>${rotulo}</span></span></div>
    <div class="linha-botoes"><button onClick=${() => A.levarPara(t.id, de, principal)}>${principal === h ? 'Hoje' : nomeDia(principal, h) === 'amanhã' ? 'Amanhã' : nomeDia(principal, h)}</button>
    ${outro ? html`<input type="date" aria-label="Outro dia" min=${h} autofocus onChange=${ev => ev.target.value && A.levarPara(t.id, de, ev.target.value)} />` : html`<button onClick=${() => set(true)}>Outro dia</button>`}
    ${t.repetir ? html`<button onClick=${() => A.pular(t.id)}>Pular esta vez</button>` : html`<button onClick=${() => A.levarPara(t.id, de, '')}>Sem dia</button>`}<button aria-label=${'Já fiz ' + t.titulo} onClick=${() => A.concluir(t.id)}>Já fiz</button></div></li>`;
}
export const Medidor = ({ e, dia }) => { const c = carga(e, dia); return html`<div class=${'medidor' + (c.passou ? ' passou' : '')} role="status"><${Trilho} plano=${c.total} feito=${0} limite=${c.limite} /><p>${duracao(c.total)} de ${duracao(c.limite)}. ${c.passou ? html`<b>Não cabe: passou ${duracao(c.passou)}.</b>` : `Ainda cabem ${duracao(c.limite - c.total)}.`}</p></div>`; };

export function FolhaPlanejar({ e, dia }) {
  const h = hoje(), sb = sobras(e, h), [passo, setPasso] = useState(sb.length ? 1 : 2), quando = nomeDia(dia, h);
  const [sug, setSug] = useState(null), [fora, setFora] = useState([]);
  const ir = n => { setPasso(n); if (n === 3) { setSug(sugerir(e, dia, semHorario(e, dia).map(t => t.id), A.agoraMin(dia))); setFora([]); } };
  const fim = () => { mudar(x => { x.dias[dia] = { fechadoEm: 0, nota: '', ...x.dias[dia], planejadoEm: Date.now() }; }, { desfazer: false }); fecharFolha(); };
  const usar = sug ? sug.blocos.filter(b => !fora.includes(b.tarefa)) : [];
  const aplicar = () => { const ok = mudar(x => { for (const b of usar) planejar(x, b.tarefa, dia, b.inicio, b.dur); }); if (!ok) return; fim(); avisar(`${usar.length} ${usar.length === 1 ? 'horário aplicado' : 'horários aplicados'}. Ajuste arrastando na agenda.`, null, '', 4500); };
  const rodape = passo === 1 ? html`<button class="p" onClick=${() => ir(2)}>${sb.length ? 'Deixar para depois' : 'Continuar'}</button>`
    : passo === 2 ? html`<button class="p" onClick=${() => (semHorario(e, dia).length ? ir(3) : fim())}>${semHorario(e, dia).length ? 'Ver horários livres' : 'Terminar'}</button>${sb.length > 0 && html`<button onClick=${() => ir(1)}>Voltar</button>`}`
      : html`${usar.length > 0 && html`<button class="p" onClick=${aplicar}>Aplicar ${usar.length} ${usar.length === 1 ? 'horário' : 'horários'}</button>`}<button onClick=${fim}>${usar.length ? 'Não aplicar' : 'Terminar'}</button><button class="leve" onClick=${() => ir(2)}>Voltar</button>`;
  return html`<${Folha} grande titulo=${`Planejar ${quando}`} rodape=${rodape}><ol class="etapas" aria-label="Etapas">${['O que sobrou', 'Escolher e estimar', 'Encaixar'].map((n, i) => html`<li key=${n} class=${passo === i + 1 ? 'atual' : ''} aria-current=${passo === i + 1 ? 'step' : undefined}>${n}</li>`)}</ol>
    ${passo === 1 ? html`${sb.length ? html`<p>Decida o que fazer com cada uma. O plano antigo continua no histórico.</p>${sb.length > 1 && html`<button onClick=${() => mudar(x => sb.forEach(s => levar(x, s.tarefa.id, s.dia, dia)), { texto: `${sb.length} tarefas trazidas para ${quando}.` })}>Trazer todas para ${quando}</button>`}<ul class="destinos">${sb.map(s => html`<${Destino} key=${s.tarefa.id} e=${e} t=${s.tarefa} de=${s.dia} principal=${dia} rotulo=${'de ' + nomeDia(s.dia, h)} />`)}</ul>` : html`<p class="bom">Tudo decidido. Nada pendente de dias anteriores.</p>`}`
    : passo === 2 ? html`<${Escolher} e=${e} dia=${dia} />` : html`<${Encaixar} e=${e} sug=${sug} fora=${fora} setFora=${setFora} dia=${dia} />`}<//>`;
}

function Escolher({ e, dia }) {
  const no = new Set([...doDia(e, dia).map(b => b.tarefa), ...semHorario(e, dia).map(t => t.id)]), h = hoje(), [ordem] = useState(() => abertas(e).sort((a, b) => no.has(b.id) - no.has(a.id) || (a.prazo || '9').localeCompare(b.prazo || '9') || a.prio - b.prio).map(t => t.id));
  const novas = abertas(e).filter(t => !ordem.includes(t.id)).map(t => t.id).reverse(), lista = [...novas, ...ordem].map(i => acharTarefa(e, i)).filter(t => !t.feitaEm && !t.excluida);
  const com = new Set(doDia(e, dia).map(b => b.tarefa));
  const alternar = t => mudar(x => { const q = x.tarefas.find(y => y.id === t.id); if (no.has(t.id)) { x.blocos = x.blocos.filter(b => !(b.tarefa === t.id && b.dia === dia)); if (q.dia === dia) q.dia = ''; } else q.dia = dia; }, { texto: com.has(t.id) ? 'Saiu do dia, junto com o horário.' : '' });
  return html`<${Medidor} e=${e} dia=${dia} /><${EntradaRapida} e=${e} agora=${Date.now()} extra=${{ dia }} />
    ${lista.length ? html`<ul class="escolher">${lista.map(t => html`<li key=${t.id} class=${no.has(t.id) ? 'sim' : ''}><label class="check"><input type="checkbox" checked=${no.has(t.id)} disabled=${!!t.repetir && no.has(t.id)} onChange=${() => alternar(t)} /><span>${t.titulo}<small class="meta"><${Projeto} e=${e} id=${t.projeto} />${t.prazo && html`<span class=${t.prazo < h ? 'ruim' : ''}>prazo ${nomeDia(t.prazo, h)}</span>`}${com.has(t.id) && html`<span>já tem horário</span>`}${t.repetir && no.has(t.id) && html`<span>repete neste dia</span>`}${t.dia && t.dia !== dia && html`<span>${nomeDia(t.dia, h)}</span>`}</small></span></label>
      ${no.has(t.id) && !com.has(t.id) && html`<${Passos} rotulo=${'estimativa de ' + t.titulo} valor=${t.est} mostrar=${duracao} mudar=${est => A.editarTarefa(t.id, { est })} />`}</li>`)}</ul>` : html`<p class="nota">Escreva acima a primeira tarefa do dia.</p>`}`;
}

function Encaixar({ e, sug, fora, setFora, dia }) {
  return html`<${Medidor} e=${e} dia=${dia} />${sug.blocos.length > 0 && html`<p>Sugestão para os horários livres. Nada muda até você aplicar.</p><ul class="escolher">${sug.blocos.map(b => html`<li key=${b.tarefa} class=${fora.includes(b.tarefa) ? '' : 'sim'}><label class="check"><input type="checkbox" checked=${!fora.includes(b.tarefa)} onChange=${() => setFora(fora.includes(b.tarefa) ? fora.filter(x => x !== b.tarefa) : [...fora, b.tarefa])} /><span>${acharTarefa(e, b.tarefa).titulo}<small>${hm(b.inicio)} – ${hm(b.inicio + b.dur)}</small></span></label></li>`)}</ul>`}
    ${sug.semLugar.length > 0 && html`<div class="recado"><p><b>Não couberam:</b></p><ul>${sug.semLugar.map(i => html`<li key=${i}>${acharTarefa(e, i).titulo} (${duracao(acharTarefa(e, i).est)}) <button onClick=${() => A.levarPara(i, dia, somaDias(dia, 1))} disabled=${acharTarefa(e, i).dia !== dia}>${acharTarefa(e, i).dia !== dia ? 'Movida' : 'Deixar para o dia seguinte'}</button></li>`)}</ul></div>`}`;
}

export function FolhaFechar({ e, dia }) {
  const h = hoje(), agora = Date.now(), feitas = feitasNoDia(e, dia), pend = pendentes(e, dia), R = real(e, dia, somaDias(dia, 1), agora), P = doDia(e, dia).reduce((n, b) => n + b.dur, 0), info = e.dias[dia] || {}, prox = somaDias(dia < h ? somaDias(h, -1) : dia, 1);
  const fechar = () => { document.activeElement?.blur(); const ok = mudar(x => { x.dias[dia] = { planejadoEm: 0, nota: '', ...x.dias[dia], fechadoEm: agora }; }); if (!ok) return; fecharFolha(); avisar('Dia fechado. Bom descanso.', null, '', 4000); };
  return html`<${Folha} grande titulo=${`Fechar ${nomeDia(dia, h)}`} rodape=${html`<button class="p" onClick=${fechar}>${info.fechadoEm ? 'Salvar' : 'Fechar o dia'}</button>`}>
    ${e.ativo && dia === h && html`<p class="recado">O cronômetro ainda está ligado. <button onClick=${A.parar}>Parar agora</button></p>`}
    <div class="placar"><div class="placar-n"><span class="leg lapis">Plano <b>${duracao(P)}</b></span><span class="leg caneta">Real <b>${duracao(R)}</b></span><span>Diferença <b>${comSinal(R - P)}</b></span></div><${Trilho} plano=${P} feito=${R} /></div>
    <h3>O que foi feito</h3>${feitas.length ? html`<ul class="feitas">${feitas.map((f, i) => html`<li key=${i}><${Icone} n="certo" t=${18} /> ${f.tarefa.titulo}<small>${duracao(real(e, dia, somaDias(dia, 1), agora, f.tarefa.id))} de ${duracao(f.tarefa.est)}</small></li>`)}</ul>` : html`<p class="nota">Nenhuma tarefa concluída${R >= 1 ? `, mas houve ${duracao(R)} de trabalho` : ''}.</p>`}
    <h3>O que sobrou</h3>${pend.length ? html`${pend.length > 1 && html`<button onClick=${() => mudar(x => pend.forEach(t => levar(x, t.id, dia, prox)), { texto: `${pend.length} tarefas foram para ${nomeDia(prox, h)}.` })}>Mandar tudo para ${nomeDia(prox, h)}</button>`}<ul class="destinos">${pend.map(t => html`<${Destino} key=${t.id} e=${e} t=${t} de=${dia} principal=${prox} rotulo=${R ? `${duracao(real(e, dia, somaDias(dia, 1), agora, t.id))} hoje` : ''} />`)}</ul>` : html`<p class="bom">Nada ficou para trás.</p>`}
    <label class="campo"><span>Uma frase sobre o dia (opcional)</span><${Texto} linhas="2" valor=${info.nota || ''} maxlength="1000" placeholder="O que ajudou, o que atrapalhou" salvar=${nota => mudar(x => { x.dias[dia] = { planejadoEm: 0, fechadoEm: 0, ...x.dias[dia], nota }; })} /></label><//>`;
}
