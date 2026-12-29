import { acharTarefa, acharProjeto } from './estado.js';
import { trechoAtual } from './cronometro.js';
import { doDia } from './blocos.js';
import { blocoFeito } from './dia.js';
import { minutoDe, inicioDoDia, somaDias, listaDias, diaDe, MIN } from './datas.js';

export const registrosCom = (e, agora) => { const t = trechoAtual(e.ativo, agora); return t ? [...e.registros, t] : e.registros; };
const corte = (r, a, b) => Math.max(0, Math.min(r.fim, b) - Math.max(r.inicio, a));

/** Partes dos registros dentro do dia, em minutos desde a meia-noite. */
export function reaisDoDia(e, dia, agora) {
  const a = inicioDoDia(dia), b = inicioDoDia(somaDias(dia, 1));
  return registrosCom(e, agora).filter(r => corte(r, a, b) > 0)
    .map(r => ({ registro: r, ini: (Math.max(r.inicio, a) - a) / MIN, fim: (Math.min(r.fim, b) - a) / MIN })).sort((x, y) => x.ini - y.ini);
}
/**
 * Os trechos reais do dia, comparados com o plano da mesma tarefa. `noPlano`: caiu no horário planejado.
 * `dif` (minutos, só no último trecho): quanto a mais ou a menos. Fica null sem plano, ou enquanto ainda dá tempo de completar.
 */
export function comparados(e, dia, agora) {
  const reais = reaisDoDia(e, dia, agora), blocos = doDia(e, dia), hoje = diaDe(agora);
  return reais.map((x, i) => {
    const id = x.registro.tarefa, meus = blocos.filter(b => b.tarefa === id), noPlano = meus.some(b => b.inicio < x.fim && x.ini < b.inicio + b.dur);
    if (!meus.length || reais.some((y, j) => j > i && y.registro.tarefa === id)) return { ...x, noPlano, dif: null };
    const dif = Math.round(reais.reduce((n, y) => (y.registro.tarefa === id ? n + y.fim - y.ini : n), 0) - meus.reduce((n, b) => n + b.dur, 0));
    const acabou = x.registro.id && (dia < hoje || meus.every(b => blocoFeito(e, b) || minutoDe(agora) >= b.inicio + b.dur));
    return { ...x, noPlano, dif: dif > 0 || acabou ? dif : null };
  });
}
/** Minutos reais em [de, ate), com filtro opcional por tarefa. */
export function real(e, de, ate, agora, tarefa) {
  const a = inicioDoDia(de), b = inicioDoDia(ate);
  return registrosCom(e, agora).reduce((n, r) => (tarefa && r.tarefa !== tarefa ? n : n + corte(r, a, b)), 0) / MIN;
}
export const planejado = (e, de, ate, tarefa) => e.blocos.reduce((n, b) => (b.dia >= de && b.dia < ate && (!tarefa || b.tarefa === tarefa) ? n + b.dur : n), 0);
// Índice por tarefa: com anos de uso, varrer tudo a cada cartão deixaria a tela lenta.
let indice = { lista: null, n: 0, mapa: null };
function daTarefa(e, id) {
  if (indice.lista !== e.registros || indice.n !== e.registros.length) {
    const mapa = new Map();
    for (const r of e.registros) { const l = mapa.get(r.tarefa); if (l) l.push(r); else mapa.set(r.tarefa, [r]); }
    indice = { lista: e.registros, n: e.registros.length, mapa };
  }
  return indice.mapa.get(id) || [];
}
export function realDaTarefa(e, id, agora) {
  const t = trechoAtual(e.ativo, agora);
  return daTarefa(e, id).reduce((n, r) => n + r.fim - r.inicio, t?.tarefa === id ? t.fim - t.inicio : 0) / MIN;
}

export function resumo(e, de, ate, agora) {
  const dias = listaDias(de, ate).map(dia => ({ dia, planejado: planejado(e, dia, somaDias(dia, 1)), real: real(e, dia, somaDias(dia, 1), agora) }));
  const a = inicioDoDia(de), b = inicioDoDia(ate), tar = new Map(), proj = new Map();
  const de_ = id => { if (!tar.has(id)) tar.set(id, { id, titulo: acharTarefa(e, id).titulo, projeto: acharTarefa(e, id).projeto, planejado: 0, real: 0 }); return tar.get(id); };
  for (const x of e.blocos) if (x.dia >= de && x.dia < ate) de_(x.tarefa).planejado += x.dur;
  for (const r of registrosCom(e, agora)) { const c = corte(r, a, b); if (c) de_(r.tarefa).real += c / MIN; }
  for (const t of tar.values()) {
    if (!proj.has(t.projeto)) { const p = acharProjeto(e, t.projeto); proj.set(t.projeto, { id: t.projeto, nome: p?.nome || 'Sem projeto', cor: p?.cor || 0, planejado: 0, real: 0 }); }
    const p = proj.get(t.projeto); p.planejado += t.planejado; p.real += t.real;
  }
  const ord = (x, y) => y.real - x.real || y.planejado - x.planejado;
  const soma = k => dias.reduce((n, d) => n + d[k], 0);
  return { dias, tarefas: [...tar.values()].sort(ord), projetos: [...proj.values()].sort(ord), planejado: soma('planejado'), real: soma('real') };
}

/** Tarefas concluídas no período que têm tempo real: estimado x gasto. */
export function concluidasComTempo(e, de, ate) {
  const res = [], no = ms => { const d = diaDe(ms); return d >= de && d < ate; };
  const soma = (id, a, b) => daTarefa(e, id).reduce((n, r) => (r.inicio > a && r.inicio <= b ? n + r.fim - r.inicio : n), 0) / MIN;
  const feitas = Map.groupBy ? Map.groupBy(e.conclusoes, c => c.tarefa) : e.conclusoes.reduce((m, c) => m.set(c.tarefa, [...(m.get(c.tarefa) || []), c]), new Map());
  for (const t of e.tarefas) {
    const cs = (feitas.get(t.id) || []).sort((x, y) => x.em - y.em);
    let antes = 0;
    for (const c of cs) { if (!c.pulada && no(c.em)) res.push({ tarefa: t, est: c.est, real: soma(t.id, antes, c.em) }); antes = c.em; }
    if (t.feitaEm && !cs.length && no(t.feitaEm)) res.push({ tarefa: t, est: t.est, real: soma(t.id, 0, Infinity) });
  }
  return res.filter(x => x.real >= 1);
}

export const TAMANHOS = [['Até 15 min', 15], ['16 a 30 min', 30], ['31 a 60 min', 60], ['Mais de 1h', Infinity]];
/** Agrupa os erros de estimativa por 'projeto' ou 'tamanho', do maior erro para o menor. */
export function errosDeEstimativa(e, de, ate, por) {
  const g = new Map();
  for (const x of concluidasComTempo(e, de, ate)) {
    const nome = por === 'tamanho' ? TAMANHOS.find(t => x.est <= t[1])[0] : acharProjeto(e, x.tarefa.projeto)?.nome || 'Sem projeto';
    const k = g.get(nome) || { nome, n: 0, est: 0, real: 0, erro: 0 };
    k.n++; k.est += x.est; k.real += x.real; k.erro += Math.abs(x.real - x.est); g.set(nome, k);
  }
  return [...g.values()].map(k => ({ ...k, desvio: k.real / k.est - 1, erroMedio: k.erro / k.n, erroRel: k.erro / k.est })).sort((a, b) => b.erroRel - a.erroRel);
}
