// Arrastar com dedo, caneta e mouse, sem biblioteca.
// Origem:  data-arrastar='{"tipo":"tarefa"|"bloco","id","dur"}'  ·  alça: data-esticar="idDoBloco"
// Destino: data-grade="AAAA-MM-DD" (por hora) ou data-soltar-dia="AAAA-MM-DD" (só o dia)
import { encaixe, limitar } from '../nucleo/blocos.js';
import { hm } from '../nucleo/datas.js';

let g = null, fantasma = null, acoes = {}, quadro = 0;
const ESPERA = 230, FOLGA = 7;
export const configurar = a => { acoes = a; };
export const pxMin = el => el.getBoundingClientRect().height / 1440;

function comecar() {
  g.ativo = true; clearTimeout(g.espera);
  document.documentElement.classList.add('arrastando'); g.el.classList.add('origem');
  if (g.toque) navigator.vibrate?.(12);
  fantasma = document.createElement('div'); fantasma.className = 'fantasma'; fantasma.setAttribute('aria-hidden', 'true');
  const t = document.createElement('b'), h = document.createElement('span'); t.textContent = g.dados.titulo; fantasma.append(t, h);
  const cor = getComputedStyle(g.el).getPropertyValue('--cor'); if (cor) fantasma.style.setProperty('--cor', cor);
  document.body.append(fantasma); acoes.aoComecar?.(g.dados); rolar();
}
function destino() {
  if (g.esticar) return { grade: g.grade };
  const els = document.elementsFromPoint(g.x, g.y);
  const alvo = els.map(e => e.closest('[data-grade],[data-soltar-dia]')).find(Boolean);
  return alvo ? (alvo.dataset.grade ? { grade: alvo } : { dia: alvo }) : {};
}
function mostrar() {
  const d = destino(); document.querySelectorAll('.alvo').forEach(e => e.classList.remove('alvo')); g.solta = null;
  const [, rotulo] = fantasma.children;
  if (d.grade) {
    const r = d.grade.getBoundingClientRect(), px = r.height / 1440, min = (g.y - r.top) / px;
    let v;
    if (g.esticar) v = { inicio: g.dados.inicio, dur: Math.max(15, encaixe(min - g.dados.inicio + g.pega)) };
    else v = limitar(encaixe(min - g.pega), g.dados.dur);
    v = limitar(v.inicio, Math.min(v.dur, 1440 - v.inicio));
    g.solta = { dia: d.grade.dataset.grade, ...v };
    Object.assign(fantasma.style, { left: r.left + 'px', width: r.width + 'px', top: r.top + v.inicio * px + 'px', height: Math.max(20, v.dur * px) + 'px', transform: '' });
    fantasma.classList.remove('solto'); rotulo.textContent = `${hm(v.inicio)} – ${hm(v.inicio + v.dur)}`; d.grade.classList.add('alvo');
  } else {
    if (d.dia) { d.dia.classList.add('alvo'); g.solta = { dia: d.dia.dataset.soltarDia }; }
    Object.assign(fantasma.style, { left: Math.min(innerWidth - 190, Math.max(8, g.x - 90)) + 'px', top: g.y - 52 + 'px', width: '180px', height: '40px' });
    fantasma.classList.add('solto'); rotulo.textContent = d.dia ? 'Soltar aqui' : '';
  }
}
/** Perto da borda, a agenda rola sozinha. */
function rolar() {
  if (!g?.ativo) return;
  const cx = g.esticar ? g.grade : document.elementsFromPoint(g.x, g.y).find(e => e.closest('[data-rola]')), c = cx?.closest('[data-rola]');
  if (c) { const r = c.getBoundingClientRect(), topo = Math.max(0, r.top), base = Math.min(innerHeight, r.bottom), z = 56; const v = g.y < topo + z ? g.y - topo - z : g.y > base - z ? g.y - base + z : 0; if (v) c.scrollTop += Math.max(-14, Math.min(14, v / 4)); }
  mostrar(); quadro = requestAnimationFrame(rolar);
}
function limpar() {
  if (!g) return; clearTimeout(g.espera); cancelAnimationFrame(quadro); g.el.classList.remove('origem');
  document.documentElement.classList.remove('arrastando'); document.querySelectorAll('.alvo').forEach(e => e.classList.remove('alvo'));
  fantasma?.remove(); fantasma = null; const foi = g.ativo; g = null; if (foi) acoes.aoTerminar?.();
}

export function ligar() {
  document.addEventListener('pointerdown', e => {
    if (g || e.button || !e.isPrimary) return;
    const alca = e.target.closest('[data-esticar]'), el = e.target.closest('[data-arrastar]');
    if (!el || (!alca && e.target.closest('[data-nao-arrasta]'))) return;
    const dados = JSON.parse(el.dataset.arrastar), grade = el.closest('[data-grade]'), toque = e.pointerType !== 'mouse';
    let pega = Math.min(dados.dur, 30) / 2;
    if (grade && dados.tipo === 'bloco') { const r = grade.getBoundingClientRect(), min = (e.clientY - r.top) / (r.height / 1440); pega = alca ? dados.inicio + dados.dur - min : min - dados.inicio; }
    g = { el, dados, grade, toque, pega, esticar: !!alca, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, ativo: false };
    if (toque && !alca) g.espera = setTimeout(comecar, ESPERA);
  });
  document.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    g.x = e.clientX; g.y = e.clientY;
    if (g.ativo) return;
    const longe = Math.hypot(g.x - g.x0, g.y - g.y0) > FOLGA;
    if (longe) { if (g.toque && !g.esticar) limpar(); else comecar(); } // dedo que se move antes da espera está rolando a tela
  });
  document.addEventListener('pointerup', e => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.ativo) return limpar();
    mostrar(); const { dados, solta, esticar } = g; limpar();
    // Evita que soltar conte como clique no que está embaixo.
    const parar = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', parar, { capture: true, once: true }); setTimeout(() => removeEventListener('click', parar, true), 60);
    if (solta) acoes.soltar?.(dados, solta, esticar);
  });
  document.addEventListener('pointercancel', e => { if (g && e.pointerId === g.id) limpar(); });
  document.addEventListener('touchmove', e => { if (g?.ativo || g?.esticar) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (g?.toque) e.preventDefault(); });
  document.addEventListener('dragstart', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.key === 'Escape' && g?.ativo) { e.stopImmediatePropagation(); e.preventDefault(); limpar(); } }, true);
  addEventListener('blur', limpar);
}
