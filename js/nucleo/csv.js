import { acharTarefa, acharProjeto } from './estado.js';
import { diaDe, hm, minutoDe, inicioDoDia, somaDias, MIN } from './datas.js';
import { resumo } from './relatorio.js';

// Planilhas executam textos que começam com estes sinais: o apóstrofo impede.
const cel = v => { let s = typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
export const montar = linhas => '\ufeff' + linhas.map(l => l.map(cel).join(';')).join('\r\n');
const br = k => k.split('-').reverse().join('/');

/** Uma linha por registro; o que cruza a meia-noite vira uma linha por dia. */
export function csvRegistros(e, de, ate) {
  const l = [['Dia', 'Início', 'Fim', 'Minutos', 'Tarefa', 'Projeto']];
  for (const r of [...e.registros].sort((a, b) => a.inicio - b.inicio)) {
    for (let d = diaDe(r.inicio); inicioDoDia(d) < r.fim; d = somaDias(d, 1)) {
      if (d < de || d >= ate) continue;
      const a = Math.max(r.inicio, inicioDoDia(d)), b = Math.min(r.fim, inicioDoDia(somaDias(d, 1))), t = acharTarefa(e, r.tarefa);
      l.push([br(d), hm(minutoDe(a)), b === inicioDoDia(somaDias(d, 1)) ? '24:00' : hm(minutoDe(b)), (b - a) / MIN, t.titulo, acharProjeto(e, t.projeto)?.nome || '']);
    }
  }
  return montar(l);
}
export function csvResumo(e, de, ate, agora) {
  const r = resumo(e, de, ate, agora), dif = x => x.real - x.planejado;
  return montar([
    ['Período', br(de), br(somaDias(ate, -1))], [],
    ['Dia', 'Planejado (min)', 'Real (min)', 'Diferença (min)'], ...r.dias.map(d => [br(d.dia), d.planejado, d.real, dif(d)]), [],
    ['Projeto', 'Planejado (min)', 'Real (min)', 'Diferença (min)'], ...r.projetos.map(p => [p.nome, p.planejado, p.real, dif(p)]), [],
    ['Tarefa', 'Planejado (min)', 'Real (min)', 'Diferença (min)'], ...r.tarefas.map(t => [t.titulo, t.planejado, t.real, dif(t)]),
  ]);
}
