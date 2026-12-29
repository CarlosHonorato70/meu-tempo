// Tudo é calculado pela hora de início. Nada depende de o app ficar aberto.
import { idDoFato } from './estado.js';
import { MIN } from './datas.js';

export const decorrido = (a, agora) => (a ? a.acumulado + (a.rodando == null ? 0 : Math.max(0, agora - a.rodando)) : 0);
export const restante = (a, agora) => Math.max(0, a.alvo - decorrido(a, agora));

/** Trecho em andamento, como se fosse um registro (limitado ao alvo). */
export function trechoAtual(a, agora) {
  if (!a || a.fase !== 'foco' || a.rodando == null) return null;
  const fim = a.alvo ? Math.min(agora, a.rodando + a.alvo - a.acumulado) : agora;
  return fim > a.rodando ? { id: '', tarefa: a.tarefa, inicio: a.rodando, fim } : null;
}

export const idDoTrecho = (inicio, tarefa) => `r${inicio.toString(36)}-${tarefa}`;
const registrar = (e, tarefa, inicio, fim) => e.registros.push({ id: idDoFato(e.registros, 'r', inicio.toString(36), tarefa), tarefa, inicio, fim });
const guardar = (e, agora) => {
  const t = trechoAtual(e.ativo, agora);
  if (t && t.fim - t.inicio >= 1000) registrar(e, t.tarefa, t.inicio, t.fim);
};

const alvoDoFoco = (e, modo) => (modo === 'pomodoro' ? e.ajustes.foco * MIN : modo === 'regressiva' ? e.ajustes.regressiva * MIN : 0);

export function iniciar(e, tarefa, modo, agora) {
  parar(e, agora);
  e.ativo = { tarefa, modo, fase: 'foco', rodando: agora, acumulado: 0, alvo: alvoDoFoco(e, modo), ciclo: 1, acabou: 'foco', fimEm: 0 };
}
export function pausar(e, agora) {
  const a = e.ativo; if (!a || a.rodando == null || a.fase === 'fim') return;
  if (a.fase === 'foco') guardar(e, agora);
  a.acumulado = decorrido(a, agora); a.rodando = null;
}
export function continuar(e, agora) { if (e.ativo && e.ativo.rodando == null && e.ativo.fase !== 'fim') e.ativo.rodando = agora; }
export function parar(e, agora) { conferir(e, agora); if (e.ativo) guardar(e, agora); e.ativo = null; }

/** Chegou ao alvo? Fecha a fase no instante exato, mesmo que o app estivesse fechado. */
export function conferir(e, agora) {
  const a = e.ativo;
  if (!a || !a.alvo || a.rodando == null || a.fase === 'fim' || decorrido(a, agora) < a.alvo) return null;
  const fimEm = a.rodando + a.alvo - a.acumulado;
  if (a.fase === 'foco') guardar(e, fimEm);
  Object.assign(a, { acabou: a.fase, fase: 'fim', rodando: null, acumulado: a.alvo, fimEm });
  return a.acabou;
}
export const precisaConferir = (a, agora) => !!a && !!a.alvo && a.rodando != null && a.fase !== 'fim' && decorrido(a, agora) >= a.alvo;

export const pausaLonga = (e, ciclo) => ciclo % e.ajustes.ciclos === 0;
export function fazerPausa(e, agora) {
  const a = e.ativo; if (!a) return;
  Object.assign(a, { fase: 'pausa', rodando: agora, acumulado: 0, alvo: (pausaLonga(e, a.ciclo) ? e.ajustes.pausaLonga : e.ajustes.pausa) * MIN, fimEm: 0 });
}
/** Novo período de foco. */
export function voltarAoFoco(e, agora) {
  const a = e.ativo; if (!a) return;
  Object.assign(a, { ciclo: a.ciclo + 1, fase: 'foco', rodando: agora, acumulado: 0, alvo: alvoDoFoco(e, a.modo), fimEm: 0 });
}
/** "Continuei trabalhando": soma do fim previsto até agora e segue em modo livre. */
export function somarExtra(e, agora) {
  const a = e.ativo; if (!a || a.fase !== 'fim' || a.acabou !== 'foco') return;
  if (agora - a.fimEm >= 1000) registrar(e, a.tarefa, a.fimEm, agora);
  Object.assign(a, { modo: 'livre', fase: 'foco', rodando: agora, acumulado: a.alvo + Math.max(0, agora - a.fimEm), alvo: 0, fimEm: 0 });
}
/** Cronômetro esquecido: encerra no horário informado. */
export function encerrarEm(e, fim) {
  const a = e.ativo; if (!a) return;
  if (a.fase === 'foco' && a.rodando != null && fim > a.rodando) registrar(e, a.tarefa, a.rodando, fim);
  e.ativo = null;
}
export const ESQUECIDO = 180 * MIN;
export const pareceEsquecido = (a, agora) => !!a && a.fase === 'foco' && !a.alvo && a.rodando != null && agora - a.rodando > ESQUECIDO;
