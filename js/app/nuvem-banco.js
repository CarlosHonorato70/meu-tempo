// Banco próprio da sincronia: a sombra (o que já foi combinado) e os dados da ligação. O sw.js lê "lembretes" daqui.
const BANCO = 'meutempo-nuvem';
let aberto = null;
const abrir = () => aberto ??= new Promise((ok, erro) => {
  const p = indexedDB.open(BANCO, 1);
  p.onupgradeneeded = () => { p.result.createObjectStore('sombra', { keyPath: 'k' }); p.result.createObjectStore('geral'); };
  p.onsuccess = () => { const b = p.result; b.onclose = b.onversionchange = () => { b.close(); aberto = null; }; ok(b); }; p.onerror = () => { aberto = null; erro(p.error); };
});
async function pedir(modo, fn) {
  const b = await abrir();
  return new Promise((ok, erro) => { let t; try { t = b.transaction(['sombra', 'geral'], modo); } catch (e) { aberto = null; return erro(e); } const r = fn(t.objectStore('geral'), t.objectStore('sombra')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => erro(t.error || new Error('Não consegui gravar.')); });
}
export const lerGeral = k => pedir('readonly', g => g.get(k));
export const gravarGeral = (k, v) => pedir('readwrite', g => { g.put(v, k); });
export const lerSombra = async () => new Map((await pedir('readonly', (g, s) => s.getAll())).map(x => [x.k, x]));
/** Grava junto: ou vai tudo, ou nada. */
export const gravarTudo = (conta, itens) => pedir('readwrite', (g, s) => { g.put(conta, 'conta'); for (const x of itens) s.put(x); });
export const recomecar = conta => pedir('readwrite', (g, s) => { s.clear(); if (conta) g.put(conta, 'conta'); else { g.delete('conta'); g.delete('lembretes'); } });
