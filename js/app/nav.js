// Onde a pessoa está: aba, dia e folha aberta. Não faz parte dos dados.
import { diaDe } from '../nucleo/datas.js';
import { redesenhar, fecharAviso, avisos } from './loja.js';

export const hoje = () => diaDe(Date.now());
export const nav = { aba: 'hoje', dia: hoje(), folha: null, periodo: 'semana', filtro: { texto: '', projeto: '', prio: 0, lista: 'abertas' }, visto: hoje() };
export const ABAS = [['hoje', 'Hoje'], ['tarefas', 'Tarefas'], ['foco', 'Foco'], ['semana', 'Semana'], ['relatorios', 'Relatórios'], ['ajustes', 'Ajustes']];

export function ir(m) { Object.assign(nav, m); redesenhar(); }
// O botão Voltar do Android fecha a folha em vez de sair do app.
// "voltando" cobre o intervalo em que o navegador ainda está processando a volta.
let voltando = false;
export function abrirFolha(tipo, dados = {}) {
  if (!nav.folha && !voltando) history.pushState({ folha: 1 }, '');
  nav.folha = { tipo, n: (nav.folha?.n || 0) + 1, ...dados }; redesenhar();
}
export function fecharFolha() {
  if (!nav.folha) return; nav.folha = null;
  if (history.state?.folha && !voltando) { voltando = true; history.back(); }
  redesenhar();
}
addEventListener('popstate', () => {
  if (voltando) { voltando = false; if (nav.folha) history.pushState({ folha: 1 }, ''); return; }
  if (nav.folha && !history.state?.folha) { nav.folha = null; redesenhar(); }
});

/** Virou a meia-noite com o app aberto: quem estava em "hoje" continua em "hoje". */
export function virarDia() { const h = hoje(); if (h === nav.visto) return false; if (nav.dia === nav.visto) nav.dia = h; nav.visto = h; return true; }
export const limparAviso = () => avisos.atual && fecharAviso();
