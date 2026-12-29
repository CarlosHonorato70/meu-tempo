// Sincronia entre aparelhos. O app funciona inteiro sem isto: aqui só se copia o que já está salvo.
import { ENDERECO } from './nuvem-endereco.js';
import * as B from './nuvem-banco.js';
import * as X from './cifra.js';
import { criarChave, usarChave } from './chave.js';
import { ler, assinar, redesenhar, trazer, travada, avisar } from './loja.js';
import { ehIOS, instalado } from './aparelho.js';
import { anotar, juntar, itens, por, resumo } from '../nucleo/juncao.js';
import { proximosAvisos } from '../nucleo/avisos.js';
import { normalizar } from '../nucleo/estado.js';

/** O que a tela mostra. fase: 'ocupado' | 'pronto' | 'semrede' | 'entrar' | 'erro' */
export const nuvem = { ligado: false, fase: 'pronto', texto: '', ultima: 0, lembretes: false, nomes: false, aparelhos: null };
export const temNuvem = () => !!ENDERECO;
const mostrar = m => { if (Object.keys(m).some(k => m[k] !== nuvem[k])) { Object.assign(nuvem, m); redesenhar(); } };
class Falha extends Error { constructor(texto, status) { super(texto); this.status = status; } }

async function api(rota, corpo, token) {
  let r; const texto = corpo && JSON.stringify(corpo);
  try { r = await fetch(ENDERECO + rota, { method: corpo ? 'POST' : 'GET', headers: { ...(corpo && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) }, body: texto, signal: AbortSignal.timeout?.(25000), credentials: 'omit', referrerPolicy: 'no-referrer' }); }
  catch { throw new Falha('Sem conexão com a sincronia. Vai tentar de novo sozinho.', 0); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Falha(d.erro || (r.status === 429 ? 'O limite gratuito de hoje acabou. Volta sozinho amanhã.' : 'O servidor não respondeu direito.'), r.status);
  return d;
}

// Só uma janela mexe na sincronia por vez.
let fila = Promise.resolve();
const sozinho = fn => (navigator.locks ? navigator.locks.request('meutempo-nuvem', fn) : (fila = fila.then(fn, fn)));
let conta = null, sombra = null, versao = -1, cofre = null, chaveDoCofre = '';
async function carregar() {
  conta = await B.lerGeral('conta') || null;
  if (!conta) { sombra = null; versao = -1; mostrar({ ligado: false, aparelhos: null }); return false; }
  if (!sombra || versao !== conta.versao) { sombra = await B.lerSombra(); versao = conta.versao; }
  if (chaveDoCofre !== conta.k) { cofre = await X.cofre(X.deB64(conta.k)); chaveDoCofre = conta.k; }
  mostrar({ ligado: true, lembretes: !!conta.lembretes, nomes: !!conta.nomes }); return true;
}
async function salvar(chaves = []) {
  conta.versao = versao = (conta.versao || 0) + 1;
  try { await B.gravarTudo(conta, chaves.map(k => sombra.get(k))); } catch (e) { sombra = null; throw e; }
}
const agora = () => Date.now() + (conta?.desvio || 0);

const espelhar = async () => { if (conta.lembretes) await B.gravarGeral('lembretes', { lista: proximosAvisos(ler(), Date.now()), nomes: !!conta.nomes }); };
/** Registra a hora de cada mudança assim que ela acontece, mesmo sem internet. */
const anotarJa = () => sozinho(async () => {
  if (travada() || !await carregar() || conta.inicial) return;
  const m = anotar(ler(), sombra, agora()); if (m.length) { await salvar(m); await espelhar(); }
});

let aplicando = false, desdeAlvo = 0;
async function ciclo() {
  if (!await carregar()) return;
  if (travada()) return mostrar({ fase: 'erro', texto: 'Parada até os dados deste aparelho serem recuperados.' });
  const comecou = Date.now(); mostrar({ fase: 'ocupado', texto: '' });
  if (!conta.inicial) { const m = anotar(ler(), sombra, agora()); if (m.length) await salvar(m); }
  // 1. Receber tudo antes de juntar: assim nunca chega tarefa sem projeto.
  const novos = new Map(); let cursor = conta.cursor, r, ruins = 0;
  do {
    r = await api('/receber', cursor, conta.token); cursor = { seq: r.seq, k: r.k };
    for (const [n, t, v] of r.itens) try { const [k, valor] = await cofre.abrir(n, v); novos.set(k, { v: valor, t }); } catch { ruins++; }
  } while (r.mais);
  const desvio = r.agora - Date.now(); conta.desvio = Math.abs(desvio) > 3000 ? desvio : 0;
  // 2. Juntar, de uma vez só.
  let mexidas = [];
  aplicando = true;
  try {
    trazer(e => {
      const j = juntar(e, sombra, novos, agora(), !!conta.inicial); mexidas = j.mexidas;
      return j.mudou ? { e: j.e, refazer: x => normalizar(por(x, j.lista)) } : null;
    });
  } catch (e) { sombra = null; throw e.name === 'QuotaExceededError' ? new Falha('Não há espaço neste aparelho para receber as novidades.', -1) : e; }
  finally { aplicando = false; }
  conta.cursor = cursor; conta.inicial = false; await salvar(mexidas);
  // 3. Enviar o que é daqui.
  const grandes = await enviar(r.agora); await espelhar();
  // 4. Horários dos lembretes, só se algum aparelho quer ser avisado. Vai a hora, nunca o nome.
  if (r.avisa || conta.lembretes) {
    const l = proximosAvisos(ler(), Date.now()).map(a => a.quando), h = resumo(l);
    if (h !== conta.avisos) { await api('/avisos', { quando: l.map(q => Math.round(q + conta.desvio)) }, conta.token); conta.avisos = h; await salvar(); }
  }
  desdeAlvo = comecou;
  mostrar({ fase: ruins || grandes ? 'erro' : 'pronto', ultima: Date.now(), texto: ruins ? `${ruins} ${ruins === 1 ? 'item da nuvem não pôde ser aberto' : 'itens da nuvem não puderam ser abertos'} neste aparelho.` : grandes ? 'Uma tarefa é grande demais para sincronizar. O resto está em dia.' : '' });
}
async function enviar(horaDoServidor) {
  const atual = itens(ler()), sujos = [...sombra.values()].filter(s => s.sujo && (s.h ? atual.has(s.k) && resumo(atual.get(s.k)) === s.h : !atual.has(s.k)));
  let lote = [], tamanho = 0, grandes = 0;
  const despachar = async () => {
    if (!lote.length) return;
    await api('/enviar', { itens: lote.map(x => x.item) }, conta.token);
    for (const x of lote) sombra.set(x.s.k, { ...x.s, sujo: 0 });
    await salvar(lote.map(x => x.s.k)); lote = []; tamanho = 0;
  };
  for (const s of sujos) {
    // Relógio adiantado não pode vencer para sempre.
    if (s.t > horaDoServidor + 3e4) { s.t = horaDoServidor; }
    const [n, v] = await cofre.fechar(s.k, s.h ? atual.get(s.k) : null);
    if (v.length > 39e4) { grandes++; continue; }
    if (lote.length === 150 || tamanho + v.length > 3e5) await despachar();
    lote.push({ s, item: [n, s.t, v] }); tamanho += v.length;
  }
  await despachar(); return grandes;
}

let rodando = null, outra = false, tAnotar = 0, tCiclo = 0;
export function sincronizarJa() {
  if (!nuvem.ligado) return Promise.resolve();
  if (rodando) { outra = true; return rodando; }
  clearTimeout(tCiclo);
  return rodando = sozinho(ciclo).catch(e => {
    if (e.status === 401) mostrar({ fase: 'entrar', texto: 'Este aparelho foi desligado da sincronia. Seus dados continuam aqui.' });
    else if (e.status === 0) mostrar({ fase: 'semrede', texto: e.message });
    else mostrar({ fase: 'erro', texto: e.message || 'A sincronia falhou.' });
  }).finally(() => { rodando = null; if (outra) { outra = false; tCiclo = setTimeout(sincronizarJa, 300); } });
}

/**
 * O foco terminou? Antes de fechar a conta, confere se ele não foi parado em outro aparelho.
 * Sem internet, segue sozinho depois de alguns segundos.
 */
let espera = 0;
export function podeConferir(alvoEm) {
  if (!nuvem.ligado || nuvem.fase === 'entrar' || navigator.onLine === false || desdeAlvo >= alvoEm) { espera = 0; return true; }
  if (!espera) { espera = Date.now(); sincronizarJa(); }
  if (Date.now() - espera > 6000) { espera = 0; return true; }
  return false;
}

let rev = 0;
function aoMudar() {
  if (ler().rev === rev) return; rev = ler().rev;
  if (aplicando || !nuvem.ligado) return;
  clearTimeout(tAnotar); tAnotar = setTimeout(() => anotarJa().catch(() => {}), 400);
  if (nuvem.fase !== 'entrar') { clearTimeout(tCiclo); tCiclo = setTimeout(sincronizarJa, 2500); }
}
export async function iniciarNuvem(situacao) {
  if (!ENDERECO || !globalThis.indexedDB) return;
  rev = ler().rev; assinar(aoMudar);
  try {
    await sozinho(async () => {
      if (!await carregar()) return;
      // Os dados daqui sumiram ou estragaram: a nuvem manda, nada é apagado nos outros aparelhos.
      if (situacao !== 'pronto') { Object.assign(conta, { inicial: true, cursor: { seq: 0, k: '' } }); await B.recomecar(conta); sombra = new Map(); }
    });
  } catch { return; }
  const vivo = () => nuvem.ligado && !document.hidden && nuvem.fase !== 'entrar';
  document.addEventListener('visibilitychange', () => { if (vivo()) sincronizarJa(); else if (nuvem.ligado && nuvem.fase !== 'entrar') { anotarJa().catch(() => {}); if (tCiclo) sincronizarJa(); } });
  addEventListener('online', () => vivo() && sincronizarJa());
  setInterval(() => { if (vivo() && navigator.onLine !== false) sincronizarJa(); }, 60000);
  if (nuvem.ligado) { await sincronizarJa(); renovarInscricao().catch(() => {}); }
}

// ---- Ligar, convidar, sair ----
const nomeDoAparelho = () => {
  const u = navigator.userAgent, i = ehIOS() ? (/iPhone/.test(u) ? 'iPhone' : 'iPad') : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Computador Windows' : /Mac/.test(u) ? 'Mac' : /CrOS/.test(u) ? 'Chromebook' : 'Computador';
  return `${i}${instalado() ? ' (app)' : /Edg\//.test(u) ? ' (Edge)' : /Firefox/.test(u) ? ' (Firefox)' : /Chrome/.test(u) ? ' (Chrome)' : ' (Safari)'}`;
};
export const situacaoDaNuvem = () => api('/situacao');
export const pedirDesafio = codigo => api('/desafio', codigo == null ? {} : { codigo }).then(r => ({ desafio: r.desafio, em: Date.now() }));
const valido = async d => (Date.now() - d.em < 24e4 ? d.desafio : (await pedirDesafio()).desafio);

async function ligar(s, k) {
  await sozinho(async () => {
    const velha = await B.lerGeral('conta'), kk = X.b64(k);
    // Mesma conta de antes: continua de onde parou. Conta diferente: começa do zero, juntando.
    if (velha?.k === kk) { conta = { ...velha, token: s.token, aparelho: s.aparelho, endereco: '', avisos: '' }; await B.gravarGeral('conta', conta); }
    else { await B.recomecar({ token: s.token, aparelho: s.aparelho, k: kk, cursor: { seq: 0, k: '' }, inicial: true, desvio: 0, versao: 1 }); sombra = null; }
    await carregar();
  });
  mostrar({ fase: 'ocupado', texto: '', aparelhos: null }); await sincronizarJa();
  renovarInscricao().catch(() => {});
}
const entrada = async (d, k, semChave) => (semChave ? { semChave: true } : criarChave(await valido(d), k));
export async function comecar(codigo, d, semChave) {
  const k = X.novaChave(), c = await entrada(d, k, semChave);
  await ligar(await api('/comecar', { ...c, codigo, nome: nomeDoAparelho() }), k);
}
export async function abrirConvite(texto) {
  const c = X.limparCodigo(texto); if (!X.codigoValido(c)) throw new Error('O código tem 16 letras e números. Confira e tente de novo.');
  const r = await api('/convite/abrir', { hash: await X.procuraDoCodigo(c) });
  return { k: await X.desembrulhar(X.bytesDoCodigo(c), r.v), passe: r.passe, d: await pedirDesafio() };
}
export async function entrarComConvite({ k, passe, d }, semChave) {
  const c = await entrada(d, k, semChave);
  await ligar(await api('/convite/entrar', { ...c, passe, nome: nomeDoAparelho() }), k);
}
export async function entrarComChave(d) {
  const c = await usarChave(await valido(d)), s = await api('/entrar', { ...c.prova, nome: nomeDoAparelho() });
  const k = await c.abrir(s.embrulho) || (conta?.k && X.deB64(conta.k));
  if (!k) { await api('/aparelho/remover', { id: s.aparelho }, s.token).catch(() => {}); throw Object.assign(new Error('A chave confere, mas não consegue abrir os dados. Use o código de um aparelho já ligado.'), { trancada: true }); }
  await ligar(s, k);
}
export const recomecarNuvem = codigo => api('/recomecar', { codigo });
/** Sem nenhum aparelho ligado e sem a chave dos dados, a cópia da nuvem não abre mais. A chave de acesso ainda permite apagá-la. */
export async function apagarTrancada() {
  const c = await usarChave((await pedirDesafio()).desafio), s = await api('/entrar', { ...c.prova, nome: nomeDoAparelho() }); await api('/apagar-tudo', {}, s.token);
}
/** Código de uso único para ligar outro aparelho. */
export async function convidar() {
  const c = X.novoCodigo(); await api('/convite', { hash: await X.procuraDoCodigo(c), v: await X.embrulhar(X.bytesDoCodigo(c), X.deB64(conta.k)) }, conta.token);
  return { codigo: X.mostrarCodigo(c), ate: Date.now() + 6e5 };
}
export async function verAparelhos() { mostrar({ aparelhos: (await api('/aparelhos', null, conta.token)).aparelhos }); }
export async function removerAparelho(id) { await api('/aparelho/remover', { id, invalidar: true }, conta.token); await verAparelhos(); }
async function desligar() {
  const r = await navigator.serviceWorker?.getRegistration(); await (await r?.pushManager?.getSubscription())?.unsubscribe().catch(() => {});
  await sozinho(async () => { await B.recomecar(null); conta = sombra = null; }); clearTimeout(tCiclo); clearTimeout(tAnotar);
  mostrar({ ligado: false, lembretes: false, fase: 'pronto', texto: '', ultima: 0, aparelhos: null });
}
/** Os dados daqui ficam. Sem internet, a ligação some daqui e o servidor é avisado quando der, pela lista de aparelhos. */
export async function sair() {
  const c = conta; let avisou = true; await api('/aparelho/remover', { id: c.aparelho }, c.token).catch(e => { avisou = e.status === 401; });
  await desligar(); avisar(avisou ? 'Este aparelho saiu da sincronia. Seus dados continuam aqui.' : 'Saiu daqui, mas sem internet. Remova este aparelho da lista em outro aparelho.', null, '', 8000);
}
export async function apagarNuvem() { await api('/apagar-tudo', {}, conta.token); await desligar(); avisar('Tudo foi apagado da nuvem. Seus dados continuam em cada aparelho.', null, '', 8000); }

// ---- Lembretes com o app fechado ----
export const podeLembrar = () => (ehIOS() && !instalado() ? 'instalar' : 'serviceWorker' in navigator && 'PushManager' in globalThis && 'Notification' in globalThis ? (Notification.permission === 'denied' ? 'negado' : '') : 'sem');
async function inscrever() {
  const { push } = await situacaoDaNuvem(); if (!push) throw new Error('O servidor ainda não está pronto para lembretes.');
  const r = await navigator.serviceWorker.ready, chave = X.deB64(push); let s = await r.pushManager.getSubscription();
  if (s && s.options.applicationServerKey && X.b64(s.options.applicationServerKey) !== push) { await s.unsubscribe(); s = null; }
  s ??= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave }); return s.endpoint;
}
const guardarConta = m => sozinho(async () => { if (!await carregar()) return; Object.assign(conta, m); await salvar(); await espelhar(); await carregar(); });
export async function ligarLembretes() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Sem a permissão de notificações, não consigo avisar. Você pode liberar nas configurações do aparelho.');
  let endereco; try { endereco = await inscrever(); } catch (e) { throw new Error(e.name === 'AbortError' || e.name === 'NotAllowedError' ? 'O navegador não liberou os avisos. No Brave ou em janela anônima eles não funcionam.' : e.message); }
  await api('/inscrever', { endereco }, conta.token); await guardarConta({ lembretes: true, endereco, avisos: '' }); await sincronizarJa();
}
export async function desligarLembretes() {
  await api('/inscrever', { endereco: null }, conta.token); await guardarConta({ lembretes: false, endereco: '' });
  const r = await navigator.serviceWorker.getRegistration(); await (await r?.pushManager.getSubscription())?.unsubscribe();
}
export const mostrarNomes = nomes => guardarConta({ nomes });
/** O navegador pode trocar o endereço dos avisos. Confere ao abrir o app. */
async function renovarInscricao() {
  if (!conta?.lembretes || nuvem.fase !== 'pronto') return;
  if (Notification.permission !== 'granted') { await api('/inscrever', { endereco: null }, conta.token); return guardarConta({ lembretes: false, endereco: '' }); }
  const endereco = await inscrever(); if (endereco !== conta.endereco) { await api('/inscrever', { endereco }, conta.token); await guardarConta({ endereco }); }
}
