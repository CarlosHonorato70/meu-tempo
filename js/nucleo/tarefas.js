import { novoId, idDoFato, normalizarRepetir, CORES } from './estado.js';
import { diaDe, somaDias } from './datas.js';
import { proxima, primeira } from './repeticao.js';
import { limitar } from './blocos.js';
import { parar } from './cronometro.js';

export const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const achar = (e, id) => e.tarefas.find(t => t.id === id);

export function projetoPorNome(e, nome) {
  nome = nome.trim().replace(/\s+/g, ' ').slice(0, 80); if (!nome) return '';
  const p = e.projetos.find(x => semAcento(x.nome) === semAcento(nome));
  if (p) { p.arquivado = false; return p.id; }
  const usadas = new Set(e.projetos.map(x => x.cor));
  let cor = 0; for (let i = 1; i <= CORES; i++) if (!usadas.has(i)) { cor = i; break; }
  const novo = { id: novoId(), nome, cor, arquivado: false };
  e.projetos.push(novo); return novo.id;
}

export function criar(e, d, agora) {
  const t = {
    id: novoId(), titulo: d.titulo.trim(), projeto: d.projeto || '', prio: d.prio || 2, dia: d.dia || '', prazo: d.prazo || '',
    est: d.est || 30, nota: '', subs: [], repetir: normalizarRepetir(d.repetir), feitaEm: 0, excluida: 0, criadaEm: agora,
  };
  if (t.repetir) { t.dia = primeira(t.repetir, t.dia || diaDe(agora)); if (d.inicio != null) t.repetir.hora = d.inicio; }
  e.tarefas.push(t);
  if (d.inicio != null && t.dia) planejar(e, t.id, t.dia, d.inicio, t.est);
  return t;
}

/** Cria a tarefa a partir do que a entrada rápida entendeu. */
export const criarDaFrase = (e, f, agora) => criar(e, { ...f, projeto: f.projeto ? projetoPorNome(e, f.projeto) : f.projetoId || '', est: f.dur }, agora);

export function planejar(e, tarefa, dia, inicio, dur, auto = false) {
  const t = achar(e, tarefa), b = { id: auto ? idDoFato(e.blocos, 'a', dia, tarefa) : novoId(), tarefa, dia, ...limitar(inicio, dur ?? t?.est ?? 30), resolvido: false, auto };
  e.blocos.push(b);
  // Tarefa simples passa a pertencer ao dia do bloco; a repetida mantém a sua data.
  if (t && !t.repetir) t.dia = dia;
  return b;
}
export function moverBloco(e, id, m) {
  const b = e.blocos.find(x => x.id === id); if (!b) return;
  const t = achar(e, b.tarefa), antes = b.dia;
  Object.assign(b, limitar(m.inicio ?? b.inicio, m.dur ?? b.dur)); if (m.dia) b.dia = m.dia;
  b.auto = false; if (b.dia !== antes) b.resolvido = false;
  if (t && t.dia === antes && b.dia !== antes && !e.blocos.some(x => x.tarefa === t.id && x.dia === antes)) t.dia = b.dia;
}
/** Tira o horário; a tarefa continua no dia. */
export function tirarBloco(e, id) { e.blocos = e.blocos.filter(b => b.id !== id); }

export function concluir(e, id, agora) {
  const t = achar(e, id); if (!t || t.feitaEm) return;
  if (e.ativo?.tarefa === id) parar(e, agora);
  if (!t.repetir) { t.feitaEm = agora; return; }
  avancar(e, t, agora, false);
}
export function pular(e, id, agora) { const t = achar(e, id); if (t?.repetir) avancar(e, t, agora, true); }

function avancar(e, t, agora, pulada) {
  const hoje = diaDe(agora), dia = t.dia || hoje;
  e.conclusoes.push({ id: idDoFato(e.conclusoes, 'c', dia, t.id), tarefa: t.id, dia, em: agora, est: t.est, pulada });
  if (pulada) for (const b of e.blocos) if (b.tarefa === t.id && b.dia <= dia) b.resolvido = true;
  // Atrasada: a próxima cai depois de hoje, para não empilhar ocorrências.
  const prox = proxima(t.repetir, dia, pulada && dia >= hoje ? dia : dia > hoje ? dia : pulada ? somaDias(hoje, -1) : hoje);
  t.subs.forEach(s => { s.feita = false; });
  if (!prox) { t.feitaEm = agora; return; }
  t.dia = prox;
  if (t.repetir.hora != null && !e.blocos.some(b => b.tarefa === t.id && b.dia === prox)) planejar(e, t.id, prox, t.repetir.hora, t.est, true);
}

export function reabrir(e, id, dia) {
  const t = achar(e, id); if (!t) return;
  t.feitaEm = 0;
  if (!t.repetir) return;
  const c = e.conclusoes.filter(x => x.tarefa === id && !x.pulada && (!dia || x.dia === dia || diaDe(x.em) === dia)).at(-1);
  if (!c) return;
  e.conclusoes = e.conclusoes.filter(x => x !== c);
  if (t.dia !== c.dia) e.blocos = e.blocos.filter(b => !(b.tarefa === id && b.auto && b.dia === t.dia));
  t.dia = c.dia;
}

export function editar(e, id, m) {
  const t = achar(e, id); if (!t) return;
  Object.assign(t, m);
  if ('repetir' in m) { t.repetir = normalizarRepetir(m.repetir); if (t.repetir) t.dia = primeira(t.repetir, t.dia || m.hoje); }
  delete t.hoje;
}
/** O tempo já registrado e o plano dos dias passados ficam no histórico. */
export function excluir(e, id, agora) {
  const t = achar(e, id); if (!t) return;
  if (e.ativo?.tarefa === id) parar(e, agora);
  const hoje = diaDe(agora);
  t.excluida = agora; e.blocos = e.blocos.filter(b => b.tarefa !== id || b.dia < hoje);
}

/** Caixa de entrada: aberta, sem projeto, sem prazo e sem dia. */
export const naCaixa = t => !t.projeto && !t.prazo && !t.dia && !t.repetir;

/** Próximo horário de cada tarefa, de hoje em diante. Não conta plano já resolvido nem a vez que a repetida já cumpriu. */
export function proximosBlocos(e, hoje) {
  const tarefas = new Map(e.tarefas.map(t => [t.id, t])), mapa = new Map();
  for (const b of e.blocos) {
    const t = tarefas.get(b.tarefa); if (b.dia < hoje || b.resolvido || (t?.repetir && b.dia < t.dia)) continue;
    const a = mapa.get(b.tarefa); if (!a || b.dia < a.dia || (b.dia === a.dia && b.inicio < a.inicio)) mapa.set(b.tarefa, b);
  }
  return mapa;
}
/** Prazo vencido, ou ficou de um dia que passou sem ganhar outro horário. */
const atrasada = (t, hoje, bloco) => !!(t.prazo && t.prazo < hoje) || !!(t.dia && t.dia < hoje && !bloco);

/** Separa tarefas abertas em Atrasadas, Hoje, Próximos dias e Sem dia; dentro de cada parte, por dia e horário. */
export function gruposPorDia(e, lista, hoje, blocos = proximosBlocos(e, hoje)) {
  const g = { atrasadas: [], hoje: [], proximos: [], semDia: [] };
  for (const t of lista) {
    const b = blocos.get(t.id), dia = b?.dia || (t.dia >= hoje ? t.dia : '') || t.prazo;
    const k = atrasada(t, hoje, b) ? 'atrasadas' : !dia ? 'semDia' : dia <= hoje ? 'hoje' : 'proximos';
    g[k].push({ t, dia: k === 'atrasadas' ? [t.prazo, t.dia].filter(d => d && d < hoje).sort()[0] : dia, inicio: b?.inicio ?? 1440 });
  }
  return [['atrasadas', 'Atrasadas'], ['hoje', 'Hoje'], ['proximos', 'Próximos dias'], ['semDia', 'Sem dia']].filter(([k]) => g[k].length)
    .map(([k, nome]) => ({ k, nome, tarefas: g[k].sort((x, y) => x.dia.localeCompare(y.dia) || (k === 'atrasadas' ? 0 : x.inicio - y.inicio) || x.t.prio - y.t.prio).map(x => x.t) }));
}

export function filtrar(e, { texto = '', projeto = '', prio = 0, lista = 'abertas' }, hoje) {
  const q = semAcento(texto.trim()), nome = id => e.projetos.find(p => p.id === id)?.nome || '';
  const proximos = lista === 'atrasadas' && proximosBlocos(e, hoje), temBloco = new Set(e.blocos.filter(b => b.dia >= hoje).map(b => b.tarefa));
  return e.tarefas.filter(t => !t.excluida
    && (lista === 'feitas' ? t.feitaEm : !t.feitaEm)
    && (lista !== 'caixa' || naCaixa(t) && !temBloco.has(t.id))
    && (lista !== 'atrasadas' || atrasada(t, hoje, proximos.get(t.id)))
    && (!projeto || t.projeto === projeto) && (!prio || t.prio === prio)
    && (!q || semAcento([t.titulo, t.nota, nome(t.projeto), ...t.subs.map(s => s.titulo)].join(' ')).includes(q)))
    .sort((a, b) => (lista === 'feitas' ? b.feitaEm - a.feitaEm
      : (a.prazo || a.dia || '9').localeCompare(b.prazo || b.dia || '9') || a.prio - b.prio || b.criadaEm - a.criadaEm));
}
