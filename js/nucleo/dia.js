// O ritual do dia: o que é de hoje, o que sobrou, quanto cabe.
import { acharTarefa, abertas } from './estado.js';
import { doDia } from './blocos.js';
import { diaDe } from './datas.js';

export function blocoFeito(e, b) {
  const t = acharTarefa(e, b.tarefa);
  if (t.feitaEm) return true;
  return e.conclusoes.some(c => c.tarefa === b.tarefa && !c.pulada && (c.dia === b.dia || diaDe(c.em) === b.dia));
}

/** Tarefas abertas marcadas para o dia, mas sem horário. */
export function semHorario(e, dia) {
  const com = new Set(e.blocos.filter(b => b.dia === dia).map(b => b.tarefa));
  return abertas(e).filter(t => t.dia === dia && !com.has(t.id)).sort((a, b) => a.prio - b.prio);
}

/** Minutos planejados no dia: blocos + estimativa do que ainda não tem horário. */
export function carga(e, dia) {
  const blocos = doDia(e, dia).reduce((n, b) => n + b.dur, 0), soltas = semHorario(e, dia).reduce((n, t) => n + t.est, 0);
  return { blocos, soltas, total: blocos + soltas, limite: e.ajustes.capacidade, passou: Math.max(0, blocos + soltas - e.ajustes.capacidade) };
}

/** Tarefas abertas que ficaram em dias anteriores a `hoje`. */
export function sobras(e, hoje) {
  return abertas(e).map(t => {
    const meus = e.blocos.filter(b => b.tarefa === t.id);
    if (t.dia >= hoje && t.dia || meus.some(b => b.dia >= hoje)) return null;
    const velhos = meus.filter(b => !b.resolvido && !blocoFeito(e, b)).map(b => b.dia);
    if (t.dia) velhos.push(t.dia);
    return velhos.length ? { tarefa: t, dia: velhos.sort().at(-1) } : null;
  }).filter(Boolean).sort((a, b) => a.dia.localeCompare(b.dia) || a.tarefa.prio - b.tarefa.prio);
}

/** O que ficou aberto em `dia`: usado para fechar o dia. */
export function pendentes(e, dia) {
  const ids = new Set([...doDia(e, dia).filter(b => !b.resolvido && !blocoFeito(e, b)).map(b => b.tarefa), ...semHorario(e, dia).map(t => t.id)]);
  return abertas(e).filter(t => ids.has(t.id));
}

/** Leva a tarefa para outro dia ('' = sem dia). O plano antigo fica como histórico. */
export function levar(e, id, de, para) {
  const t = e.tarefas.find(x => x.id === id); if (!t) return;
  for (const b of e.blocos) if (b.tarefa === id && b.dia <= de && !blocoFeito(e, b)) b.resolvido = true;
  t.dia = para;
}

/** Concluídas no dia: [{tarefa, em}] */
export const feitasNoDia = (e, dia) => [
  ...e.tarefas.filter(t => t.feitaEm && !t.excluida && diaDe(t.feitaEm) === dia && !e.conclusoes.some(c => c.tarefa === t.id && c.em === t.feitaEm)).map(t => ({ tarefa: t, em: t.feitaEm })),
  ...e.conclusoes.filter(c => !c.pulada && diaDe(c.em) === dia).map(c => ({ tarefa: acharTarefa(e, c.tarefa), em: c.em })),
].sort((a, b) => a.em - b.em);
