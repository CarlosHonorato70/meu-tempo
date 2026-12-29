import { DIA_MIN } from './datas.js';
import { acharTarefa } from './estado.js';

export const PASSO = 15;
export const encaixe = (min, passo = PASSO) => Math.round(min / passo) * passo;
/** Mantém o bloco dentro do dia. */
export const limitar = (inicio, dur) => {
  dur = Math.min(DIA_MIN, Math.max(5, Math.round(dur)));
  return { inicio: Math.min(DIA_MIN - dur, Math.max(0, Math.round(inicio))), dur };
};

export const doDia = (e, dia) => e.blocos.filter(b => b.dia === dia).sort((a, b) => a.inicio - b.inicio || a.dur - b.dur);

/**
 * Divide itens que se cruzam em colunas: cada um ocupa a primeira coluna livre.
 * A ideia da coloração gulosa veio de schedule-x (event-concurrency.ts, MIT).
 * itens: [{ini, fim}] → [{item, col, cols}]
 */
export function colunas(itens) {
  const res = []; let grupo = [], fimGrupo = -1;
  const fechar = () => { const cols = Math.max(0, ...grupo.map(g => g.col + 1)); grupo.forEach(g => { g.cols = cols; res.push(g); }); grupo = []; };
  for (const item of [...itens].sort((a, b) => a.ini - b.ini || b.fim - a.fim)) {
    if (item.ini >= fimGrupo) { fechar(); fimGrupo = -1; }
    const usadas = new Set(grupo.filter(g => g.item.fim > item.ini).map(g => g.col));
    let col = 0; while (usadas.has(col)) col++;
    grupo.push({ item, col, cols: 1 }); fimGrupo = Math.max(fimGrupo, item.fim);
  }
  fechar(); return res;
}

/** Ids dos blocos que dividem horário com outro. */
export function conflitos(blocos) {
  const ids = new Set(), l = [...blocos].sort((a, b) => a.inicio - b.inicio);
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j].inicio < l[i].inicio + l[i].dur; j++) { ids.add(l[i].id); ids.add(l[j].id); }
  return ids;
}

/** Os mesmos blocos, separados por trecho do dia: quem se cruza em cadeia fica junto. */
export function gruposDeConflito(blocos) {
  const grupos = []; let fim = -1;
  for (const b of [...blocos].sort((x, y) => x.inicio - y.inicio)) {
    if (b.inicio < fim) grupos.at(-1).push(b); else grupos.push([b]);
    fim = Math.max(fim, b.inicio + b.dur);
  }
  return grupos.filter(g => g.length > 1);
}

/** Espaços livres do expediente: [{ini, fim}] em minutos. */
export function livres(e, dia, aPartir = 0) {
  const a = e.ajustes, ocupados = doDia(e, dia).map(b => [b.inicio, b.inicio + b.dur]);
  if (a.almoco) ocupados.push([a.almocoInicio, a.almocoFim]);
  ocupados.sort((x, y) => x[0] - y[0]);
  const res = []; let ini = Math.max(a.inicioDia, Math.ceil(aPartir / 5) * 5);
  for (const [x, y] of [...ocupados, [a.fimDia, a.fimDia]]) {
    const fim = Math.min(x, a.fimDia); if (fim - ini >= 5) res.push({ ini, fim });
    ini = Math.max(ini, y);
  }
  return res;
}

/**
 * Sugere horários; não altera nada. Prazo mais próximo e prioridade maior entram primeiro
 * (a ideia de pontuar por prazo e prioridade veio do fluid-calendar).
 */
export function sugerir(e, dia, ids, aPartir = 0) {
  const vagas = livres(e, dia, aPartir).map(v => ({ ...v })), blocos = [], semLugar = [];
  const lista = ids.map(i => acharTarefa(e, i)).sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9') || a.prio - b.prio || b.est - a.est);
  for (const t of lista) {
    const v = vagas.find(x => x.fim - x.ini >= t.est);
    if (!v) { semLugar.push(t.id); continue; }
    blocos.push({ tarefa: t.id, inicio: v.ini, dur: t.est }); v.ini += t.est;
  }
  blocos.sort((a, b) => a.inicio - b.inicio);
  return { blocos, semLugar };
}

/** Primeiro horário livre para uma duração, ou null. */
export const primeiroLivre = (e, dia, dur, aPartir = 0) => livres(e, dia, aPartir).find(v => v.fim - v.ini >= dur)?.ini ?? null;
