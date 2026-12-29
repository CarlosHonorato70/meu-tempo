import { ehData } from './datas.js';

export const CHAVE = 'meutempo-v2';
export const CHAVE_ANTIGA = 'meutempo-v1';
export const CORES = 8;

export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** O mesmo fato visto em dois aparelhos ganha o mesmo id e não vira item repetido. */
export const idDoFato = (lista, letra, quando, tarefa) => { const i = `${letra}${quando}-${tarefa}`; return lista.some(x => x.id === i) ? novoId() : i; };

export const ajustesPadrao = () => ({
  capacidade: 480, inicioDia: 480, fimDia: 1080,
  almoco: true, almocoInicio: 720, almocoFim: 780,
  tema: 'auto', modo: 'livre',
  foco: 25, pausa: 5, pausaLonga: 15, ciclos: 4, regressiva: 30,
  lembretePausa: 50, som: true, telaAcesa: true, avisarBlocos: true, avisoAntes: 5,
});

export const novoEstado = () => ({
  app: 'meu-tempo', v: 2, rev: 0,
  projetos: [], tarefas: [], blocos: [], registros: [], conclusoes: [],
  dias: {}, ativo: null, ajustes: ajustesPadrao(), ultimoBackup: 0, migradoEm: 0, antigo: '',
});

const texto = (v, max = 5000) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max);
const num = (v, min, max, padrao) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : padrao);
const id = v => { if (typeof v !== 'string' || !v) throw new Error('Há um item sem identificação.'); return v; };
const dia = v => (ehData(v) ? v : '');
const FUTURO = 8.64e15;

export function normalizarRepetir(r) {
  if (!r || typeof r !== 'object' || !['dia', 'semana', 'mes'].includes(r.unidade)) return null;
  return {
    unidade: r.unidade, cada: Math.round(num(r.cada, 1, 99, 1)),
    dias: Array.isArray(r.dias) ? [...new Set(r.dias.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [],
    diaMes: Math.round(num(r.diaMes, 1, 31, 1)),
    hora: r.hora == null ? null : num(r.hora, 0, 1435, null),
    base: r.base === 'conclusao' ? 'conclusao' : 'plano', fim: dia(r.fim),
  };
}

/** Confere e completa um estado v2. Lança erro em vez de descartar dados sem avisar. */
export function normalizar(d) {
  if (!d || d.v !== 2) throw new Error('Formato desconhecido.');
  for (const k of ['projetos', 'tarefas', 'blocos', 'registros', 'conclusoes'])
    if (!Array.isArray(d[k]) || d[k].some(x => !x || typeof x !== 'object')) throw new Error(`A lista "${k}" está faltando ou danificada.`);
  const base = novoEstado();
  const e = { ...base, rev: num(d.rev, 0, 1e15, 0), ultimoBackup: num(d.ultimoBackup, 0, FUTURO, 0), migradoEm: num(d.migradoEm, 0, FUTURO, 0), antigo: texto(d.antigo, 100) };
  e.projetos = d.projetos.map(p => ({ id: id(p.id), nome: texto(p.nome, 80) || 'Sem nome', cor: Math.round(num(p.cor, 0, CORES, 0)), arquivado: !!p.arquivado }));
  const projetos = new Set(e.projetos.map(p => p.id));
  e.tarefas = d.tarefas.map(t => ({
    id: id(t.id), titulo: texto(t.titulo, 300) || '(sem título)', projeto: projetos.has(t.projeto) ? t.projeto : '',
    prio: [1, 2, 3].includes(t.prio) ? t.prio : 2, dia: dia(t.dia), prazo: dia(t.prazo),
    est: Math.round(num(t.est, 1, 1440, 30)), nota: texto(t.nota),
    subs: (Array.isArray(t.subs) ? t.subs : []).filter(Boolean).map(s => ({ id: id(s.id), titulo: texto(s.titulo, 300), feita: !!s.feita })),
    repetir: normalizarRepetir(t.repetir),
    feitaEm: num(t.feitaEm, 0, FUTURO, 0), excluida: num(t.excluida, 0, FUTURO, 0), criadaEm: num(t.criadaEm, 0, FUTURO, 0),
  }));
  e.blocos = d.blocos.map(b => {
    if (!ehData(b.dia)) throw new Error('Há um bloco com data inválida.');
    const inicio = Math.round(num(b.inicio, 0, 1435, 540));
    return { id: id(b.id), tarefa: id(b.tarefa), dia: b.dia, inicio, dur: Math.round(num(b.dur, 1, 1440 - inicio, 30)), resolvido: !!b.resolvido, auto: !!b.auto };
  });
  e.registros = d.registros.map(r => {
    const inicio = num(r.inicio, 0, FUTURO, NaN), fim = num(r.fim, 0, FUTURO, NaN);
    if (!(fim >= inicio)) throw new Error('Há um registro de tempo com horário inválido.');
    return { id: id(r.id), tarefa: id(r.tarefa), inicio, fim };
  });
  e.conclusoes = d.conclusoes.map(c => {
    if (!ehData(c.dia)) throw new Error('Há uma conclusão com data inválida.');
    return { id: id(c.id), tarefa: id(c.tarefa), dia: c.dia, em: num(c.em, 0, FUTURO, 0), est: num(c.est, 1, 1440, 30), pulada: !!c.pulada };
  });
  if (d.dias && typeof d.dias === 'object') for (const [k, v] of Object.entries(d.dias))
    if (ehData(k) && v) e.dias[k] = { planejadoEm: num(v.planejadoEm, 0, FUTURO, 0), fechadoEm: num(v.fechadoEm, 0, FUTURO, 0), nota: texto(v.nota) };
  const a = d.ativo;
  if (a && typeof a === 'object' && typeof a.tarefa === 'string' && ['foco', 'pausa', 'fim'].includes(a.fase)) e.ativo = {
    tarefa: a.tarefa, modo: ['livre', 'pomodoro', 'regressiva'].includes(a.modo) ? a.modo : 'livre', fase: a.fase,
    rodando: a.rodando == null ? null : num(a.rodando, 0, FUTURO, null), acumulado: num(a.acumulado, 0, FUTURO, 0),
    alvo: num(a.alvo, 0, 864e5, 0), ciclo: num(a.ciclo, 1, 999, 1),
    acabou: a.acabou === 'pausa' ? 'pausa' : 'foco', fimEm: num(a.fimEm, 0, FUTURO, 0),
  };
  const j = d.ajustes || {}, q = base.ajustes, lim = {
    capacidade: [15, 1440], inicioDia: [0, 1425], fimDia: [15, 1440], almocoInicio: [0, 1425], almocoFim: [15, 1440],
    foco: [1, 240], pausa: [1, 120], pausaLonga: [1, 120], ciclos: [1, 12], regressiva: [1, 480], lembretePausa: [0, 480], avisoAntes: [0, 60],
  };
  for (const [k, [a1, b1]] of Object.entries(lim)) q[k] = Math.round(num(j[k], a1, b1, q[k]));
  for (const k of ['almoco', 'som', 'telaAcesa', 'avisarBlocos']) if (typeof j[k] === 'boolean') q[k] = j[k];
  if (['auto', 'claro', 'escuro'].includes(j.tema)) q.tema = j.tema;
  if (['livre', 'pomodoro', 'regressiva'].includes(j.modo)) q.modo = j.modo;
  if (q.fimDia <= q.inicioDia) { q.inicioDia = 480; q.fimDia = 1080; }
  if (q.almocoFim <= q.almocoInicio) { q.almocoInicio = 720; q.almocoFim = 780; }
  return e;
}

const REMOVIDA = { id: '', titulo: '(tarefa removida)', projeto: '', prio: 2, dia: '', prazo: '', est: 30, nota: '', subs: [], repetir: null, feitaEm: 0, excluida: 1, criadaEm: 0 };
export const acharTarefa = (e, i) => e.tarefas.find(t => t.id === i) || { ...REMOVIDA, id: i };
export const acharProjeto = (e, i) => e.projetos.find(p => p.id === i) || null;
export const abertas = e => e.tarefas.filter(t => !t.feitaEm && !t.excluida);
