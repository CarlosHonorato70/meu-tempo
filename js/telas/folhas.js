// Folhas de edição: bloco, encaixe, tarefa, registro, nova, atalhos, esquecido.
import { html, useState, Folha, Icone, Passos, Opcoes, Texto } from './ui.js';
import { EntradaRapida } from './cartao.js';
import { nav, hoje, abrirFolha, fecharFolha } from '../app/nav.js';
import * as A from '../app/acoes.js';
import { mudar, ler } from '../app/loja.js';
import { LISTA } from '../app/atalhos.js';
import { acharTarefa, abertas, novoId } from '../nucleo/estado.js';
import { hm, deHm, duracao, somaDias, nomeDia, diaDe, minutoDe, momento, diaSemana, DIAS_CURTOS, MIN } from '../nucleo/datas.js';
import { blocoFeito } from '../nucleo/dia.js';
import { livres, primeiroLivre, limitar } from '../nucleo/blocos.js';
import { projetoPorNome } from '../nucleo/tarefas.js';
import { encerrarEm } from '../nucleo/cronometro.js';
import { descrever, proxima } from '../nucleo/repeticao.js';
import { realDaTarefa, real } from '../nucleo/relatorio.js';

export const Linha = ({ r, children }) => html`<div class="linha"><span>${r}</span>${children}</div>`;
export const Campo = ({ r, children }) => html`<label class="campo"><span>${r}</span>${children}</label>`;
const Dia = ({ valor, mudar: m, rotulo = 'Dia', vazio }) => html`<input type="date" aria-label=${rotulo} value=${valor} onChange=${ev => { if (ev.target.value || vazio) m(ev.target.value); }} />`;

export function FolhaBloco({ e, id }) {
  const b = e.blocos.find(x => x.id === id); if (!b) { queueMicrotask(fecharFolha); return null; }
  const t = acharTarefa(e, b.tarefa), feito = blocoFeito(e, b), h = hoje(), gasto = real(e, b.dia, somaDias(b.dia, 1), Date.now(), t.id), m = x => A.mover(id, x);
  return html`<${Folha} titulo=${t.titulo}>
    <p class="nota">Plano: ${duracao(b.dur)}. Real neste dia: ${duracao(gasto)}.</p>
    <div class="linha-botoes">${!feito && !t.excluida && html`<button class="p" onClick=${() => { fecharFolha(); A.focar(t.id); A.trocarAba('foco'); }}><${Icone} n="play" /> Começar foco</button>`}${!t.excluida && html`<button onClick=${() => { A.alternar(t.id, feito, b.dia); fecharFolha(); }}>${feito ? 'Reabrir' : html`<${Icone} n="certo" /> Concluir`}</button>`}${!t.excluida && html`<button onClick=${() => abrirFolha('tarefa', { id: t.id })}><${Icone} n="lapis" /> Editar tarefa</button>`}</div>
    <${Linha} r="Início"><div class="junto"><button aria-label="15 minutos mais cedo" onClick=${() => m({ inicio: b.inicio - 15 })}>−15</button><input type="time" aria-label="Início" value=${hm(b.inicio)} onChange=${ev => ev.target.value && m({ inicio: deHm(ev.target.value) })} /><button aria-label="15 minutos mais tarde" onClick=${() => m({ inicio: b.inicio + 15 })}>+15</button></div><//>
    <${Linha} r="Duração"><${Passos} rotulo="duração" valor=${b.dur} passo=${15} max=${1440 - b.inicio} mostrar=${duracao} mudar=${dur => m({ dur })} /><//>
    <${Linha} r="Dia"><div class="junto"><button aria-label="Um dia antes" onClick=${() => m({ dia: somaDias(b.dia, -1) })}><${Icone} n="esq" t=${18} /></button><${Dia} valor=${b.dia} mudar=${dia => m({ dia })} /><button aria-label="Um dia depois" onClick=${() => m({ dia: somaDias(b.dia, 1) })}><${Icone} n="dir" t=${18} /></button></div><//>
    <div class="linha-botoes"><button class="perigo" onClick=${() => A.tirarBloco(id)}>Tirar da agenda</button><button onClick=${() => { fecharFolha(); abrirFolha('registro', { tarefa: t.id, dia: b.dia, inicio: b.inicio, dur: b.dur }); }} disabled=${b.dia > h}>Registrar tempo à mão</button></div><//>`;
}

export function FolhaEncaixe({ e, id, dia: d0, inicio }) {
  const lista = abertas(e).sort((a, b) => (b.dia === d0) - (a.dia === d0) || a.prio - b.prio), h = hoje();
  const [tarefa, setT] = useState(id || ''), [dia, setDia] = useState(d0), t = acharTarefa(e, tarefa);
  const sug = (d, est) => primeiroLivre(e, d, est, A.agoraMin(d)) ?? Math.max(e.ajustes.inicioDia, Math.min(1380, Math.ceil(A.agoraMin(d) / 15) * 15));
  const [ini, setIni] = useState(inicio ?? sug(d0, t.est)), [dur, setDur] = useState(id ? t.est : 30), v = limitar(ini, dur), vagas = livres(e, dia, A.agoraMin(dia));
  const cruza = e.blocos.filter(b => b.dia === dia && b.inicio < v.inicio + v.dur && b.inicio + b.dur > v.inicio);
  return html`<${Folha} titulo=${id ? t.titulo : 'O que vai entrar aqui?'} rodape=${html`<button class="p" disabled=${!tarefa} onClick=${() => { A.encaixar(tarefa, dia, v.inicio, v.dur); fecharFolha(); }}>Planejar ${hm(v.inicio)} – ${hm(v.inicio + v.dur)}</button>`}>
    ${!id && html`<${EntradaRapida} e=${e} foco=${!lista.length} agora=${Date.now()} extra=${{}} aoCriar=${n => { if (ler().blocos.some(b => b.tarefa === n.id)) return fecharFolha(); setT(n.id); setDur(n.est); if (n.dia && n.dia !== dia) setDia(n.dia); }} />
      ${lista.length > 0 && html`<div class="escolhas" role="radiogroup" aria-label="Tarefa">${lista.slice(0, 30).map(x => html`<label key=${x.id}><input type="radio" name="tarefa" checked=${tarefa === x.id} onChange=${() => { setT(x.id); setDur(x.est); }} /><span>${x.titulo}<small>${duracao(x.est)}</small></span></label>`)}</div>`}`}
    <${Linha} r="Dia"><${Dia} valor=${dia} mudar=${x => { setDia(x); if (inicio == null) setIni(sug(x, dur)); }} /><//>
    <${Linha} r="Início"><div class="junto"><button aria-label="15 minutos mais cedo" onClick=${() => setIni(limitar(v.inicio - 15, dur).inicio)}>−15</button><input type="time" aria-label="Início" value=${hm(v.inicio)} onChange=${ev => ev.target.value && setIni(deHm(ev.target.value))} /><button aria-label="15 minutos mais tarde" onClick=${() => setIni(limitar(v.inicio + 15, dur).inicio)}>+15</button></div><//>
    <${Linha} r="Duração"><${Passos} rotulo="duração" valor=${dur} passo=${5} mostrar=${duracao} mudar=${setDur} /><//>
    ${vagas.length > 0 && html`<p class="nota">Horários livres em ${nomeDia(dia, h)}:</p><div class="linha-botoes">${vagas.slice(0, 6).map(x => html`<button key=${x.ini} class="ficha-g" onClick=${() => setIni(x.ini)}>${hm(x.ini)} – ${hm(x.fim)}</button>`)}</div>`}
    ${cruza.length > 0 && html`<p class="recado">Esse horário já tem “${acharTarefa(e, cruza[0].tarefa).titulo}”. Dá para planejar assim mesmo.</p>`}<//>`;
}

export function FolhaTarefa({ e, id }) {
  const t = e.tarefas.find(x => x.id === id), [passoNovo, setPasso] = useState(''), [novoProj, setNovo] = useState(null), h = hoje();
  if (!t || t.excluida) { queueMicrotask(fecharFolha); return null; }
  const ed = m => A.editarTarefa(id, m), sub = f => mudar(x => f(x.tarefas.find(y => y.id === id))), r = t.repetir, rep = m => ed({ repetir: { ...r, ...m } });
  const tipo = !r ? 'nao' : r.unidade, gasto = realDaTarefa(e, id, Date.now());
  const trocarTipo = v => ed({ repetir: v === 'nao' ? null : { unidade: v, cada: 1, dias: v === 'semana' ? [diaSemana(t.dia || h)] : [], diaMes: +(t.dia || h).slice(8), hora: r?.hora ?? e.blocos.filter(b => b.tarefa === id).at(-1)?.inicio ?? null, base: 'plano', fim: r?.fim || '' } });
  const somar = ev => { ev.preventDefault(); if (passoNovo.trim()) { sub(x => x.subs.push({ id: novoId(), titulo: passoNovo.trim(), feita: false })); setPasso(''); } };
  return html`<${Folha} titulo="Tarefa" rodape=${html`<button class="p" onClick=${() => { document.activeElement?.blur(); fecharFolha(); }}>Pronto</button>`}>
    <${Campo} r="Título"><${Texto} valor=${t.titulo} maxlength="300" salvar=${v => v.trim() && ed({ titulo: v.trim() })} /><//>
    <${Campo} r="Projeto">${novoProj == null ? html`<select value=${t.projeto} onChange=${ev => (ev.target.value === '+' ? setNovo('') : ed({ projeto: ev.target.value }))}><option value="">Sem projeto</option>${e.projetos.filter(p => !p.arquivado || p.id === t.projeto).map(p => html`<option key=${p.id} value=${p.id}>${p.nome}</option>`)}<option value="+">Novo projeto…</option></select>`
      : html`<input autofocus placeholder="Nome do projeto" maxlength="80" value=${novoProj} onInput=${ev => setNovo(ev.target.value)} onKeyDown=${ev => ev.key === 'Enter' && ev.target.blur()} onBlur=${() => { if (novoProj.trim()) mudar(x => { x.tarefas.find(y => y.id === id).projeto = projetoPorNome(x, novoProj); }); setNovo(null); }} />`}<//>
    <${Linha} r="Prioridade"><${Opcoes} nome="Prioridade" valor=${t.prio} itens=${[[1, 'Alta'], [2, 'Média'], [3, 'Baixa']]} mudar=${prio => ed({ prio })} /><//>
    <${Linha} r="Estimativa"><${Passos} rotulo="estimativa" valor=${t.est} mostrar=${duracao} mudar=${est => ed({ est })} /><//>
    ${gasto >= 1 && html`<p class="nota">Tempo já registrado: ${duracao(gasto)}</p>`}
    <${Linha} r=${r ? 'Próxima vez' : 'Fazer no dia'}><${Dia} valor=${t.dia} vazio=${!r} mudar=${dia => ed({ dia })} /><//>
    ${!r && html`<${Linha} r="Prazo final"><${Dia} rotulo="Prazo final" valor=${t.prazo} vazio mudar=${prazo => ed({ prazo })} /><//>`}
    <h3>Passos</h3>${t.subs.length > 0 && html`<ul class="subs">${t.subs.map(s => html`<li key=${s.id}><input type="checkbox" aria-label=${'Feito: ' + s.titulo} checked=${s.feita} onChange=${() => sub(x => { const q = x.subs.find(y => y.id === s.id); q.feita = !q.feita; })} /><${Texto} valor=${s.titulo} aria-label="Passo" maxlength="300" salvar=${v => sub(x => { const q = x.subs.find(y => y.id === s.id); if (v.trim()) q.titulo = v.trim(); })} /><button class="so-icone" aria-label=${'Excluir passo ' + s.titulo} onClick=${() => mudar(x => { const y = x.tarefas.find(z => z.id === id); y.subs = y.subs.filter(z => z.id !== s.id); }, { texto: 'Passo excluído.' })}><${Icone} n="fechar" t=${18} /></button></li>`)}</ul>`}
    <form class="rapida-linha" onSubmit=${somar}><input aria-label="Novo passo" placeholder="Dividir em passos menores" maxlength="300" value=${passoNovo} onInput=${ev => setPasso(ev.target.value)} /><button aria-label="Adicionar passo"><${Icone} n="mais" /></button></form>
    <h3>Repetição</h3><${Opcoes} nome="Repetir" valor=${tipo} cheio itens=${[['nao', 'Não'], ['dia', 'Dias'], ['semana', 'Semanas'], ['mes', 'Meses']]} mudar=${trocarTipo} />
    ${r && html`<${Linha} r="A cada"><${Passos} rotulo="intervalo" valor=${r.cada} passo=${1} min=${1} max=${99} mudar=${cada => rep({ cada })} mostrar=${v => `${v} ${{ dia: ['dia', 'dias'], semana: ['semana', 'semanas'], mes: ['mês', 'meses'] }[r.unidade][v > 1 ? 1 : 0]}`} /><//>
      ${r.unidade === 'semana' && html`<div class="semana-dias" role="group" aria-label="Dias da semana">${[1, 2, 3, 4, 5, 6, 0].map(d => html`<label key=${d}><input type="checkbox" checked=${r.dias.includes(d)} onChange=${() => { const l = r.dias.includes(d) ? r.dias.filter(x => x !== d) : [...r.dias, d]; if (l.length) rep({ dias: l }); }} /><span>${DIAS_CURTOS[d]}</span></label>`)}</div>`}
      ${r.unidade === 'mes' && html`<${Linha} r="No dia"><${Passos} rotulo="dia do mês" valor=${r.diaMes} passo=${1} min=${1} max=${31} mudar=${diaMes => rep({ diaMes })} mostrar=${v => (v === 31 ? 'último' : v)} /><//>`}
      <${Linha} r="Horário fixo"><input type="time" aria-label="Horário fixo" value=${r.hora == null ? '' : hm(r.hora)} onChange=${ev => rep({ hora: ev.target.value ? deHm(ev.target.value) : null })} /><//>
      <${Linha} r="Até (opcional)"><${Dia} rotulo="Repetir até" vazio valor=${r.fim} mudar=${fim => rep({ fim })} /><//>
      ${r.unidade === 'dia' && r.cada > 1 && html`<label class="check"><input type="checkbox" checked=${r.base === 'conclusao'} onChange=${() => rep({ base: r.base === 'conclusao' ? 'plano' : 'conclusao' })} /><span>Contar a partir do dia em que eu concluir</span></label>`}
      <p class="nota">${descrever(r)}. ${proxima(r, t.dia) ? `Depois desta: ${nomeDia(proxima(r, t.dia), h)}.` : 'Esta é a última vez.'}</p>${!t.feitaEm && html`<button onClick=${() => A.pular(id)}>Pular esta vez</button>`}`}
    <${Campo} r="Anotações"><${Texto} linhas="3" valor=${t.nota} maxlength="5000" salvar=${nota => ed({ nota })} /><//>
    <div class="linha-botoes">${!t.feitaEm && html`<button onClick=${() => abrirFolha('encaixe', { id, dia: t.dia && t.dia >= h ? t.dia : h })}>Planejar horário</button>`}<button onClick=${() => { A.alternar(id, !!t.feitaEm); fecharFolha(); }}>${t.feitaEm ? 'Reabrir' : 'Concluir'}</button><button class="perigo" onClick=${() => A.excluirTarefa(id)}><${Icone} n="lixo" /> Excluir</button></div><//>`;
}

const local = ms => `${diaDe(ms)}T${hm(minutoDe(ms))}`;
export function FolhaRegistro({ e, id, tarefa, dia, inicio, dur }) {
  const r = e.registros.find(x => x.id === id), agora = Date.now(), base = dia ? momento(dia, inicio ?? 600) : agora - 30 * MIN;
  const [t, setT] = useState(r?.tarefa || tarefa || abertas(e)[0]?.id || ''), [a, setA] = useState(local(r?.inicio ?? base)), [b, setB] = useState(local(Math.min(agora, r?.fim ?? base + (dur || 30) * MIN)));
  // Campo não alterado mantém os segundos originais.
  const ms = (v, o) => (o != null && v === local(o) ? o : +new Date(v)), ini = ms(a, r?.inicio), fim = ms(b, r?.fim);
  const erro = !t ? 'Crie uma tarefa antes de registrar tempo.' : !a || !b ? 'Preencha início e fim.' : fim <= ini ? 'O fim precisa ser depois do início.' : fim > agora + MIN ? 'O fim não pode estar no futuro.' : '';
  const cruza = !erro && e.registros.some(x => x.id !== id && x.inicio < fim - 999 && x.fim > ini + 999);
  const salvar = () => { mudar(x => { const v = { tarefa: t, inicio: ini, fim }; const q = x.registros.find(y => y.id === id); if (q) Object.assign(q, v); else x.registros.push({ id: novoId(), ...v }); }, { texto: 'Tempo registrado.' }); fecharFolha(); };
  const op = e.tarefas.filter(x => x.id === t || !x.excluida).sort((x, y) => !!x.feitaEm - !!y.feitaEm);
  return html`<${Folha} titulo=${r ? 'Tempo registrado' : 'Registrar tempo'} rodape=${html`<button class="p" disabled=${!!erro} onClick=${salvar}>Salvar ${erro ? '' : duracao((fim - ini) / MIN)}</button>`}>
    <${Campo} r="Tarefa"><select value=${t} onChange=${ev => setT(ev.target.value)}>${!op.some(x => x.id === t) && t && html`<option value=${t}>(tarefa removida)</option>`}${op.map(x => html`<option key=${x.id} value=${x.id}>${x.titulo}${x.feitaEm ? ' (feita)' : ''}</option>`)}</select><//>
    <${Campo} r="Início"><input type="datetime-local" value=${a} onInput=${ev => setA(ev.target.value)} /><//><${Campo} r="Fim"><input type="datetime-local" value=${b} onInput=${ev => setB(ev.target.value)} /><//>
    ${erro && html`<p class="ruim" role="alert">${erro}</p>`}${cruza && html`<p class="recado">Já existe outro registro nesse horário. O tempo dos dois será somado.</p>`}
    ${r && html`<button class="perigo" onClick=${() => { fecharFolha(); mudar(x => { x.registros = x.registros.filter(y => y.id !== id); }, { texto: 'Registro excluído.' }); }}><${Icone} n="lixo" /> Excluir registro</button>`}<//>`;
}

export const FolhaNova = ({ e, dia }) => html`<${Folha} titulo="Nova tarefa"><${EntradaRapida} e=${e} foco agora=${Date.now()} extra=${{ dia }} aoCriar=${fecharFolha} />
  <div class="linha-botoes"><button onClick=${() => abrirFolha('encaixe', { dia: nav.dia < hoje() ? hoje() : nav.dia })}>Planejar uma que já existe</button><button onClick=${() => abrirFolha('registro', { dia: nav.dia < hoje() ? nav.dia : undefined })}>Registrar tempo à mão</button></div><//>`;

export const FolhaAtalhos = () => html`<${Folha} titulo="Atalhos do teclado">${LISTA.map(([t, l]) => html`<h3 key=${t}>${t}</h3><dl class="teclas">${l.map(([k, d]) => html`<div key=${k}><dt>${k.split(' ').map(x => (['a'].includes(x) ? ' a ' : html`<kbd>${x}</kbd>`))}</dt><dd>${d}</dd></div>`)}</dl>`)}<//>`;

export function FolhaEsquecido({ e }) {
  const a = e.ativo, [v, set] = useState(local(Date.now())); if (!a || a.rodando == null) { queueMicrotask(fecharFolha); return null; }
  const fim = +new Date(v), ruim = !(fim > a.rodando) || fim > Date.now() + MIN;
  return html`<${Folha} titulo="O cronômetro ficou ligado?" rodape=${html`<button class="p" disabled=${ruim} onClick=${() => { fecharFolha(); mudar(x => encerrarEm(x, Math.min(fim, Date.now())), { texto: 'Tempo registrado.' }); }}>Parei nesse horário</button><button onClick=${fecharFolha}>Ainda estou nela</button>`}>
    <p>“${acharTarefa(e, a.tarefa).titulo}” está contando há ${duracao((Date.now() - a.rodando) / MIN)}, desde ${nomeDia(diaDe(a.rodando), hoje())} às ${hm(minutoDe(a.rodando))}.</p><${Campo} r="Quando você parou?"><input type="datetime-local" value=${v} onInput=${ev => set(ev.target.value)} /><//>${ruim && html`<p class="ruim" role="alert">Escolha um horário entre o início e agora.</p>`}<//>`;
}
