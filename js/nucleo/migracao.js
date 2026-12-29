import { novoEstado, normalizar } from './estado.js';
import { momento, ehData } from './datas.js';

export const ehV1 = d => !!d && d.v === 1 && ['tasks', 'blocks', 'logs'].every(k => Array.isArray(d[k]));

/** Impressão digital curta, só para saber se a cópia antiga mudou. */
export const marca = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return `${s.length}-${h.toString(36)}`; };

/** Converte os dados do app antigo. Não altera a entrada. */
export function migrarV1(d, agora = Date.now()) {
  if (!ehV1(d)) throw new Error('Este não é um conjunto de dados do Meu Tempo antigo.');
  const e = novoEstado(), porNome = new Map();
  const projeto = nome => {
    nome = String(nome || '').trim(); if (!nome) return '';
    if (!porNome.has(nome)) {
      const p = { id: 'p' + (porNome.size + 1) + '-' + agora.toString(36), nome, cor: porNome.size < 8 ? porNome.size + 1 : 0, arquivado: false };
      porNome.set(nome, p); e.projetos.push(p);
    }
    return porNome.get(nome).id;
  };
  e.tarefas = d.tasks.map(t => {
    // O app antigo não guardava a data de conclusão: usa o último sinal de trabalho.
    const fimLog = Math.max(0, ...d.logs.filter(l => l.taskId === t.id).map(l => l.end));
    const dias = d.blocks.filter(b => b.taskId === t.id && ehData(b.date)).map(b => b.date).sort();
    return {
      id: t.id, titulo: t.title, projeto: projeto(t.project), prio: +t.prio, prazo: t.due || '', dia: '', est: +t.est || 30,
      nota: '', subs: [], repetir: null, feitaEm: t.done ? fimLog || (dias.length ? momento(dias.at(-1), 720) : 1) : 0,
      excluida: t.deleted ? agora : 0, criadaEm: 0,
    };
  });
  e.blocos = d.blocks.map(b => ({ id: b.id, tarefa: b.taskId, dia: b.date, inicio: +b.start, dur: +b.dur }));
  e.registros = d.logs.map(l => ({ id: l.id, tarefa: l.taskId, inicio: +l.start, fim: +l.end }));
  if (d.timer) e.ativo = { tarefa: d.timer.taskId, modo: 'livre', fase: 'foco', rodando: +d.timer.start, acumulado: 0, alvo: 0, ciclo: 1 };
  if (d.capacity) e.ajustes.capacidade = +d.capacity;
  if (d.pomo) e.ajustes.lembretePausa = 25;
  e.ultimoBackup = +d.backup || 0; e.migradoEm = agora;
  const novo = normalizar(e);
  conferir(d, novo);
  return novo;
}

/** A passagem só vale se nada se perdeu. */
export function conferir(d, e) {
  const soma = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const ok = d.tasks.length === e.tarefas.length && d.blocks.length === e.blocos.length && d.logs.length === e.registros.length
    && soma(d.logs, l => l.end - l.start) === soma(e.registros, r => r.fim - r.inicio)
    && soma(d.blocks, b => +b.dur) === soma(e.blocos, b => b.dur)
    && d.tasks.every((t, i) => t.title === e.tarefas[i].titulo && !!t.done === !!e.tarefas[i].feitaEm && !!t.deleted === !!e.tarefas[i].excluida)
    && !!d.timer === !!e.ativo;
  if (!ok) throw new Error('A conferência dos dados antigos não bateu.');
}

/** Junta ao estado novo o que o app antigo gravou depois da passagem. Só acrescenta. */
export function juntar(e, outro) {
  const mapa = new Map(); let n = 0;
  for (const p of outro.projetos) {
    const igual = e.projetos.find(x => x.nome === p.nome);
    if (igual) mapa.set(p.id, igual.id); else { e.projetos.push(p); mapa.set(p.id, p.id); }
  }
  for (const k of ['tarefas', 'blocos', 'registros']) {
    const tem = new Set(e[k].map(x => x.id));
    for (const x of outro[k]) if (!tem.has(x.id)) { e[k].push(k === 'tarefas' ? { ...x, projeto: mapa.get(x.projeto) || '' } : x); n++; }
  }
  return n;
}
