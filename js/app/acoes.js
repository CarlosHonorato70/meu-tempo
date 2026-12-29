// O que a pessoa pode fazer. Telas, arrastar e atalhos usam as mesmas ações.
import { mudar, ler, avisar } from './loja.js';
import { nav, ir, hoje, abrirFolha, fecharFolha } from './nav.js';
import { prepararSom } from './aparelho.js';
import * as T from '../nucleo/tarefas.js';
import * as C from '../nucleo/cronometro.js';
import { levar } from '../nucleo/dia.js';
import { primeiroLivre } from '../nucleo/blocos.js';
import { acharTarefa } from '../nucleo/estado.js';
import { hm, nomeDia, minutoDe, somaDias } from '../nucleo/datas.js';
import { proxima } from '../nucleo/repeticao.js';

const agora = () => Date.now();
const nome = id => { const t = acharTarefa(ler(), id).titulo; return t.length > 42 ? t.slice(0, 40) + '…' : t; };
export const agoraMin = dia => (dia === hoje() ? minutoDe(agora()) : 0);

export function criarDaFrase(frase, extra = {}) {
  let t; const ok = mudar(e => { t = T.criarDaFrase(e, { ...frase, ...extra, dia: frase.dia || extra.dia || '' }, agora()); });
  if (!ok) return null; // o motivo já foi mostrado; o texto digitado continua no campo
  const onde = frase.inicio != null ? ` para ${nomeDia(t.dia, hoje())}, ${hm(frase.inicio)}` : t.dia ? ` para ${nomeDia(t.dia, hoje())}` : '';
  avisar(`Tarefa criada${onde}.`, null, '', 3000); return t;
}
export const concluir = id => { const n = nome(id); mudar(e => T.concluir(e, id, agora()), { texto: `“${n}” concluída.` }); };
export const reabrir = (id, dia) => mudar(e => T.reabrir(e, id, dia), { texto: 'Tarefa reaberta.' });
export const alternar = (id, feita, dia) => (feita ? reabrir(id, dia) : concluir(id));
export const pular = id => { if (mudar(e => T.pular(e, id, agora()))) avisar(`Pulada. A próxima é ${nomeDia(acharTarefa(ler(), id).dia || hoje(), hoje())}.`, null, '', 4000); };
export const excluirTarefa = id => { const n = nome(id); fecharFolha(); mudar(e => T.excluir(e, id, agora()), { texto: `“${n}” excluída.` }); };
export const editarTarefa = (id, m) => mudar(e => T.editar(e, id, { ...m, hoje: hoje() }));

export function encaixar(id, dia, inicio, dur) { return mudar(e => { T.planejar(e, id, dia, inicio, dur); }, { texto: `Planejado para ${nomeDia(dia, hoje())}, ${hm(inicio)}.` }); }
/** Põe no primeiro horário livre do dia; sem vaga, abre a escolha manual. */
export function encaixarLivre(id, dia) {
  const h = hoje(); if (dia < h) dia = h;
  const v = primeiroLivre(ler(), dia, acharTarefa(ler(), id).est, agoraMin(dia));
  if (v == null) { avisar('Não há um espaço livre desse tamanho no dia. Escolha o horário.', null, ''); abrirFolha('encaixe', { id, dia }); } else encaixar(id, dia, v);
}
export function mover(id, m) {
  mudar(e => T.moverBloco(e, id, m)); const b = ler().blocos.find(x => x.id === id);
  if (b) anunciar(`${nome(b.tarefa)}: ${nomeDia(b.dia, hoje())}, ${hm(b.inicio)} até ${hm(b.inicio + b.dur)}`);
}
export const tirarBloco = id => { fecharFolha(); mudar(e => T.tirarBloco(e, id), { texto: 'Horário removido. A tarefa continua na lista.' }); };
export const levarPara = (id, de, para) => mudar(e => levar(e, id, de, para), { texto: para ? `Foi para ${nomeDia(para, hoje())}.` : 'Voltou para a lista, sem dia.' });

export function focar(id, modo) { prepararSom(); mudar(e => { if (modo) e.ajustes.modo = modo; C.iniciar(e, id, modo || e.ajustes.modo, agora()); }); }
export const pausar = () => mudar(e => C.pausar(e, agora()));
export const continuar = () => { prepararSom(); mudar(e => C.continuar(e, agora())); };
export const alternarPausa = () => { const a = ler().ativo; if (a && a.fase !== 'fim') (a.rodando == null ? continuar : pausar)(); };
export const parar = () => mudar(e => C.parar(e, agora()), { texto: 'Cronômetro parado. O tempo foi registrado.' });
export const fazerPausa = () => { prepararSom(); mudar(e => C.fazerPausa(e, agora())); };
export const voltarAoFoco = () => { prepararSom(); mudar(e => C.voltarAoFoco(e, agora())); };
export const somarExtra = () => mudar(e => C.somarExtra(e, agora()));

export function trocarAba(aba) { ir({ aba }); document.querySelector('main')?.scrollTo(0, 0); }
export const mudarDia = n => ir({ dia: somaDias(nav.dia, n) });
export const verHoje = () => ir({ dia: hoje() });

/** Solto pelo arrastar. */
export function soltar(d, s) {
  if (d.tipo === 'bloco') { if (s.dia !== d.dia || s.inicio !== undefined && (s.inicio !== d.inicio || s.dur !== d.dur)) mover(d.id, s); }
  else if (s.inicio != null) encaixar(d.id, s.dia, s.inicio, d.dur);
  else mudar(e => { const t = e.tarefas.find(x => x.id === d.id); if (t) t.dia = s.dia; }, { texto: `Vai ficar para ${nomeDia(s.dia, hoje())}.` });
}
export function anunciar(t) { const el = document.getElementById('anuncio'); if (el) el.textContent = t; }
export { proxima };
