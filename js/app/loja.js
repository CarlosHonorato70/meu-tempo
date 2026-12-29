// Guarda o estado no aparelho. Cada mudança relê o que está salvo, para duas janelas não se atropelarem.
import { CHAVE, CHAVE_ANTIGA, novoEstado, normalizar } from '../nucleo/estado.js';
import { ehV1, migrarV1, marca, juntar } from '../nucleo/migracao.js';

let estado = novoEstado(), bruto = null, pilha = [], bloqueio = '';
const ouvintes = new Set();
export const avisos = { atual: null, temporizador: 0 };
export const ler = () => estado;
export const travada = () => bloqueio;
export const assinar = f => { ouvintes.add(f); return () => ouvintes.delete(f); };
export const redesenhar = () => ouvintes.forEach(f => f());

export function avisar(texto, acao = null, rotulo = 'Desfazer', tempo = 7000) {
  clearTimeout(avisos.temporizador);
  avisos.atual = { texto, acao, rotulo };
  avisos.temporizador = setTimeout(fecharAviso, tempo); redesenhar();
}
export function fecharAviso() { clearTimeout(avisos.temporizador); avisos.atual = null; redesenhar(); }

/** Abre os dados. Devolve 'novo', 'pronto', 'migrado' ou 'erro'. */
export function abrir() {
  let salvo, antigo;
  try { salvo = localStorage.getItem(CHAVE); antigo = localStorage.getItem(CHAVE_ANTIGA); }
  catch { bloqueio = 'O navegador não está deixando o app guardar dados. Saia da navegação anônima e abra de novo.'; return 'erro'; }
  if (salvo) {
    try { estado = normalizar(JSON.parse(salvo)); bruto = salvo; return 'pronto'; }
    catch (e) { bloqueio = `Os dados salvos não puderam ser lidos (${e.message}) Nada foi apagado e nada será gravado por cima. Restaure um backup ou uma cópia automática em Ajustes.`; return 'erro'; }
  }
  if (antigo) {
    try {
      const d = JSON.parse(antigo); if (!ehV1(d)) throw new Error('formato desconhecido.');
      const e = migrarV1(d); e.antigo = marca(antigo);
      gravar(e);
      // Só vale depois de reler do armazenamento.
      normalizar(JSON.parse(localStorage.getItem(CHAVE))); return 'migrado';
    } catch (e) {
      bloqueio = `Seus dados do app antigo estão guardados, mas não consegui passá-los para o formato novo (${e.message}) Nada foi alterado.`; return 'erro';
    }
  }
  return 'novo';
}

/** O app antigo gravou algo depois da passagem? */
export function antigoMudou() {
  try { const a = localStorage.getItem(CHAVE_ANTIGA); return !!a && !!estado.migradoEm && estado.antigo !== marca(a) && ehV1(JSON.parse(a)); } catch { return false; }
}
export function juntarAntigo() {
  let n = 0;
  mudar(e => { const a = localStorage.getItem(CHAVE_ANTIGA); n = juntar(e, migrarV1(JSON.parse(a))); e.antigo = marca(a); });
  avisar(n ? `${n} ${n === 1 ? 'item trazido' : 'itens trazidos'} do app antigo.` : 'Não havia nada novo no app antigo.');
}
export function copiaAntiga() {
  try { const t = localStorage.getItem(CHAVE_ANTIGA); if (!t) return null; const d = JSON.parse(t); return { texto: t, tarefas: d.tasks?.length || 0, registros: d.logs?.length || 0 }; } catch { return null; }
}
export const apagarCopiaAntiga = () => { localStorage.removeItem(CHAVE_ANTIGA); redesenhar(); };

function gravar(e) {
  e.rev++; const t = JSON.stringify(e);
  localStorage.setItem(CHAVE, t); // se não couber, lança erro e o que estava salvo continua lá
  estado = e; bruto = t;
}

/**
 * Aplica uma mudança. `desfazer: false` para mudanças automáticas (não entram na pilha).
 * `texto` mostra um aviso com o botão Desfazer.
 */
export function mudar(fn, { texto = '', desfazer = true } = {}) {
  if (bloqueio) { avisar(bloqueio); return false; }
  sincronizar();
  const antes = bruto ?? JSON.stringify(estado), e = structuredClone(estado);
  if (fn(e) === false) return false;
  try { gravar(e); }
  catch { avisar('O espaço do navegador acabou: esta mudança não foi salva. Baixe um backup em Ajustes.', null, '', 15000); return false; }
  if (desfazer) { pilha.push({ antes, depois: bruto }); if (pilha.length > 40) pilha.shift(); }
  if (texto) avisar(texto, voltar); else if (desfazer && avisos.atual?.acao === voltar) fecharAviso(); else redesenhar();
  return true;
}
export function voltar() {
  sincronizar();
  const p = pilha.pop(); if (!p) return avisar('Nada para desfazer.');
  try { const e = normalizar(JSON.parse(p.antes)); e.rev = estado.rev; gravar(e); avisar('Desfeito.', null, '', 2500); } catch { avisar('Não foi possível desfazer.'); }
}
/** Substitui tudo (restauração). Pode ser desfeita. */
export function substituir(e, texto) {
  const antes = bruto;
  try { e.rev = Math.max(e.rev, estado.rev); gravar(e); } catch { avisar('Não há espaço para restaurar este backup.'); return false; }
  bloqueio = ''; pilha = antes ? [{ antes, depois: bruto }] : [];
  avisar(texto, antes ? voltar : null); return true;
}

/**
 * Traz o que veio de outro aparelho. `juntar(estado)` devolve { e, refazer } ou null se nada mudou.
 * `refazer` aplica as mesmas novidades ao que o Desfazer guarda: desfazer só volta o que foi feito aqui.
 */
export function trazer(juntar) {
  if (bloqueio) throw new Error(bloqueio);
  sincronizar();
  const r = juntar(structuredClone(estado)); if (!r) return false;
  const p = pilha.slice(-5).map(x => ({ antes: JSON.stringify(r.refazer(JSON.parse(x.antes))) }));
  gravar(r.e); pilha = p; redesenhar(); return true;
}

/** Traz mudanças feitas em outra janela. */
export function sincronizar() {
  let t; try { t = localStorage.getItem(CHAVE); } catch { return; }
  if (!t || t === bruto || bloqueio) return;
  try { estado = normalizar(JSON.parse(t)); bruto = t; pilha = []; redesenhar(); } catch { /* mantém o que está em memória */ }
}
if (typeof addEventListener === 'function') addEventListener('storage', e => { if (e.key === CHAVE) sincronizar(); });
