// Uma cópia por dia, em um banco próprio do Meu Tempo. Guarda as 14 mais recentes.
const BANCO = 'meutempo-copias', LOJA = 'copias', MAX = 14;
const abrir = () => new Promise((ok, erro) => {
  const p = indexedDB.open(BANCO, 1);
  p.onupgradeneeded = () => p.result.createObjectStore(LOJA, { keyPath: 'dia' });
  p.onsuccess = () => ok(p.result); p.onerror = () => erro(p.error);
});
const pedir = async (modo, fn) => {
  const b = await abrir();
  try { return await new Promise((ok, erro) => { const t = b.transaction(LOJA, modo), r = fn(t.objectStore(LOJA)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => erro(t.error); }); }
  finally { b.close(); }
};
export const listar = async () => (await pedir('readonly', l => l.getAll())).sort((a, b) => b.dia.localeCompare(a.dia));
export async function guardar(dia, texto, agora) {
  const l = await listar();
  // A primeira cópia do dia é a que vale: mostra como tudo estava antes das mudanças de hoje.
  if (l.some(c => c.dia === dia)) return;
  await pedir('readwrite', s => { s.put({ dia, texto, em: agora }); for (const c of l.slice(MAX - 1)) s.delete(c.dia); });
}
