import { nav, ir, abrirFolha, fecharFolha, ABAS, hoje } from './nav.js';
import * as A from './acoes.js';
import { ler, voltar } from './loja.js';
import { somaDias } from '../nucleo/datas.js';
import { blocoFeito } from '../nucleo/dia.js';

export const LISTA = [
  ['Em qualquer lugar', [['N', 'Nova tarefa'], ['/', 'Buscar tarefa'], ['1 a 6', 'Trocar de tela'], ['P', 'Planejar o dia'], ['F', 'Abrir o foco'], ['Espaço', 'Pausar ou continuar o cronômetro'], ['Ctrl Z', 'Desfazer'], ['?', 'Ver estes atalhos']]],
  ['Na agenda', [['← →', 'Dia ou semana anterior e seguinte'], ['H', 'Voltar para hoje'], ['Tab', 'Ir de bloco em bloco']]],
  ['Com um bloco selecionado', [['↑ ↓', 'Mover 15 minutos'], ['Shift ↑ ↓', 'Mudar a duração'], ['Shift ← →', 'Mudar de dia'], ['Enter', 'Abrir'], ['C', 'Concluir ou reabrir'], ['Delete', 'Tirar da agenda']]],
];
const escrevendo = el => el?.matches?.('input:not([type=checkbox]):not([type=radio]), textarea, select');

export function tecla(ev) {
  if (ev.defaultPrevented || ev.isComposing) return;
  const alvo = ev.target, mod = ev.ctrlKey || ev.metaKey, k = ev.key;
  if (mod && k.toLowerCase() === 'z' && !ev.shiftKey && !escrevendo(alvo)) { ev.preventDefault(); return voltar(); }
  if (mod || ev.altKey || escrevendo(alvo) || nav.folha) return;
  const bloco = alvo.closest?.('[data-bloco]');
  if (bloco && noBloco(ev, bloco.dataset.bloco)) { ev.preventDefault(); return; }
  const agenda = nav.aba === 'hoje' || nav.aba === 'semana' || nav.aba === 'relatorios', passo = nav.aba === 'hoje' ? 1 : nav.aba === 'semana' ? 7 : 0;
  const usar = f => { ev.preventDefault(); f(); };
  if (/^[1-6]$/.test(k)) return usar(() => A.trocarAba(ABAS[k - 1][0]));
  switch (k.length === 1 ? k.toLowerCase() : k) {
    case 'n': return usar(() => abrirFolha('nova'));
    case '/': return usar(() => { const c = document.querySelector('[data-busca]'); if (c?.offsetParent) return c.focus(); nav.filtro = { ...nav.filtro, aberto: true }; A.trocarAba('tarefas'); requestAnimationFrame(() => document.querySelector('[data-busca]')?.focus()); });
    case 'p': return usar(() => abrirFolha('planejar', { dia: nav.dia < hoje() ? hoje() : nav.dia }));
    case 'f': return usar(() => A.trocarAba('foco'));
    case 'h': return usar(A.verHoje);
    case '?': return usar(() => abrirFolha('atalhos'));
    case ' ': if (ler().ativo && !alvo.closest?.('button,a,summary,[role=button],input')) usar(A.alternarPausa); return;
    case 'ArrowLeft': case 'ArrowRight':
      if (agenda && passo && !ev.shiftKey && !alvo.closest?.('[role=radiogroup]')) usar(() => ir({ dia: somaDias(nav.dia, k === 'ArrowLeft' ? -passo : passo) }));
  }
}
function noBloco(ev, id) {
  const e = ler(), b = e.blocos.find(x => x.id === id); if (!b) return false;
  const v = { ArrowUp: -15, ArrowDown: 15 }[ev.key], h = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
  if (v) A.mover(id, ev.shiftKey ? { dur: Math.max(15, b.dur + v) } : { inicio: b.inicio + v });
  else if (h && ev.shiftKey) A.mover(id, { dia: somaDias(b.dia, h) });
  else if (ev.key.toLowerCase() === 'c') A.alternar(b.tarefa, blocoFeito(e, b), b.dia);
  else if (ev.key === 'Delete' || ev.key === 'Backspace') A.tirarBloco(id);
  else return false;
  // O foco acompanha o bloco, inclusive quando ele muda de dia na semana.
  requestAnimationFrame(() => document.querySelector(`[data-bloco="${CSS.escape(id)}"]`)?.focus());
  return true;
}
export { fecharFolha };
