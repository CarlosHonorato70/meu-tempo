// Junta as mudanças de vários aparelhos. Cada item (tarefa, bloco, registro...) é comparado sozinho:
// vale a mudança mais recente. A "sombra" lembra o que já foi combinado: k → { k, h, t, sujo }.
import { normalizar } from './estado.js';
import { semAcento } from './tarefas.js';
import { trechoAtual, idDoTrecho } from './cronometro.js';

const LISTAS = ['projetos', 'tarefas', 'blocos', 'registros', 'conclusoes'];
/** Preferências de cada aparelho: não viajam. */
const LOCAIS = new Set(['tema', 'som', 'telaAcesa']);

const estavel = v => (v && typeof v === 'object' ? (Array.isArray(v) ? `[${v.map(estavel)}]` : `{${Object.keys(v).sort().map(k => `${k}:${estavel(v[k])}`)}}`) : JSON.stringify(v) ?? 'null');
/** Impressão digital curta (cyrb53, domínio público): só serve para notar que algo mudou. */
export function resumo(v) {
  const s = estavel(v); let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Tudo que viaja, em itens soltos. Projetos primeiro, para nunca chegar tarefa sem o seu projeto. */
export function itens(e) {
  const m = new Map();
  for (const l of LISTAS) for (const x of e[l]) m.set(`${l}:${x.id}`, x);
  for (const [d, v] of Object.entries(e.dias)) m.set('dias:' + d, v);
  for (const [k, v] of Object.entries(e.ajustes)) if (!LOCAIS.has(k)) m.set('ajustes:' + k, v);
  if (e.ativo) m.set('ativo', e.ativo);
  return m;
}

/** Marca na sombra o que mudou neste aparelho. Devolve as chaves mexidas. `inicial`: primeira ligação, o que já está na nuvem vence. */
export function anotar(e, sombra, agora, inicial = false) {
  const atual = itens(e), mexidas = [], por = (k, h, t) => { sombra.set(k, { k, h, t, sujo: 1 }); mexidas.push(k); };
  for (const [k, v] of atual) {
    const h = resumo(v), s = sombra.get(k); if (s?.h === h) continue;
    por(k, h, (inicial && k !== 'ativo') || (!s && k.startsWith('ajustes:')) ? 1 : Math.max(agora, (s?.t || 0) + 1));
  }
  for (const [k, s] of sombra) if (s.h && !atual.has(k)) por(k, '', Math.max(agora, s.t + 1));
  return mexidas;
}

/** Põe no estado uma lista de [k, valor]; valor null apaga. */
export function por(e, lista) {
  const porLista = new Map(LISTAS.map(l => [l, new Map()]));
  for (const [k, v] of lista) {
    const i = k.indexOf(':'), tipo = i < 0 ? k : k.slice(0, i), id = k.slice(i + 1);
    if (porLista.has(tipo)) porLista.get(tipo).set(id, v);
    else if (tipo === 'ativo') e.ativo = v;
    else if (tipo === 'dias') { if (v) e.dias[id] = v; else delete e.dias[id]; }
    else if (tipo === 'ajustes' && !LOCAIS.has(id) && v != null) e.ajustes[id] = v;
  }
  for (const [l, m] of porLista) if (m.size) {
    e[l] = e[l].filter(x => m.get(x.id) !== null).map(x => { const v = m.get(x.id); m.delete(x.id); return v || x; });
    for (const v of m.values()) if (v) e[l].push(v);
  }
  return e;
}

/**
 * Junta o que veio da nuvem: remotos = Map k → { v, t }. Altera a sombra.
 * Devolve { e, lista, mudou, mexidas }: estado novo, o que foi aceito e as chaves da sombra a salvar.
 */
export function juntar(e, sombra, remotos, agora, inicial = false) {
  const mexidas = anotar(e, sombra, agora, inicial), lista = []; let perdeu = null;
  for (const [k, r] of remotos) {
    const s = sombra.get(k), fica = s && (r.t < s.t || (r.t === s.t && !s.sujo));
    // Dois cronômetros ao mesmo tempo, em aparelhos sem contato: um segue, o tempo do outro vira registro.
    if (k === 'ativo' && s?.sujo) perdeu = fica ? [r.v, e.ativo] : [e.ativo, r.v];
    if (!fica) lista.push([k, r.v]);
  }
  const antes = itens(e), mudou = lista.some(([k, v]) => (v == null ? antes.has(k) : !antes.has(k) || resumo(antes.get(k)) !== resumo(v)));
  por(e, lista);
  let extra = false;
  if (inicial) extra = unirProjetos(e, new Set(lista.filter(([k, v]) => v && k.startsWith('projetos:')).map(([k]) => k.slice(9))));
  if (perdeu) extra = guardarPerdido(e, perdeu[0], perdeu[1], agora) || extra;
  e = normalizar(e);
  const depois = itens(e);
  for (const [k] of lista) { const v = depois.get(k); sombra.set(k, { k, h: v === undefined ? '' : resumo(v), t: remotos.get(k).t, sujo: 0 }); mexidas.push(k); }
  if (extra) mexidas.push(...anotar(e, sombra, agora));
  return { e, lista, mudou: mudou || extra, mexidas: [...new Set(mexidas)] };
}

function guardarPerdido(e, a, vence, agora) {
  const t = trechoAtual(a, agora); if (!t || (vence && vence.rodando === a.rodando && vence.tarefa === a.tarefa)) return false;
  const id = idDoTrecho(t.inicio, t.tarefa); if (e.registros.some(r => r.id === id)) return false;
  // Os tempos não se sobrepõem: o que perdeu termina quando o outro começou.
  const fim = vence?.rodando > t.inicio ? Math.min(t.fim, vence.rodando) : t.fim;
  e.registros.push({ id, tarefa: t.tarefa, inicio: t.inicio, fim }); return true;
}

/** Na primeira ligação, "Clínica" daqui e "Clínica" da nuvem viram um projeto só. */
function unirProjetos(e, daNuvem) {
  const nomes = new Map(e.projetos.filter(p => daNuvem.has(p.id)).map(p => [semAcento(p.nome), p.id])), troca = new Map();
  for (const p of e.projetos) if (!daNuvem.has(p.id) && nomes.has(semAcento(p.nome))) troca.set(p.id, nomes.get(semAcento(p.nome)));
  if (!troca.size) return false;
  e.projetos = e.projetos.filter(p => !troca.has(p.id));
  for (const t of e.tarefas) if (troca.has(t.projeto)) t.projeto = troca.get(t.projeto);
  return true;
}
