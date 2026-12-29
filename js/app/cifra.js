// Tudo é embaralhado aqui antes de sair. A chave mestra nasce no aparelho e nunca vai aberta para o servidor.
const enc = new TextEncoder(), dec = new TextDecoder();
export const b64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const novaChave = () => crypto.getRandomValues(new Uint8Array(32));

async function derivar(bruto, uso, tipo) {
  const b = await crypto.subtle.importKey('raw', bruto, 'HKDF', false, ['deriveKey', 'deriveBits']), p = { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('meu-tempo/' + uso) };
  if (tipo === 'bits') return crypto.subtle.deriveBits(p, b, 256);
  return tipo === 'nome' ? crypto.subtle.deriveKey(p, b, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']) : crypto.subtle.deriveKey(p, b, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function fechar(chave, bytes, contexto) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(contexto) }, chave, bytes)), r = new Uint8Array(12 + c.length);
  r.set(iv); r.set(c, 12); return b64(r);
}
async function abrir(chave, texto, contexto) { const b = deB64(texto); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: enc.encode(contexto) }, chave, b.slice(12))); }

/** Fecha e abre itens. O nome do item também vai embaralhado. */
export async function cofre(mestra) {
  const dados = await derivar(mestra, 'dados'), nomes = await derivar(mestra, 'nomes', 'nome');
  return {
    async fechar(k, v) { const n = b64(await crypto.subtle.sign('HMAC', nomes, enc.encode(k))).slice(0, 24); return [n, await fechar(dados, enc.encode(JSON.stringify([k, v])), n)]; },
    abrir: async (n, texto) => JSON.parse(dec.decode(await abrir(dados, texto, n))),
  };
}
/** Guarda a chave mestra dentro de um segredo (o da chave de acesso ou o do código de convite). */
export const embrulhar = async (segredo, mestra) => fechar(await derivar(segredo, 'embrulho'), mestra, 'embrulho');
export const desembrulhar = async (segredo, texto) => abrir(await derivar(segredo, 'embrulho'), texto, 'embrulho');

// Sem letras que se confundem (0/O, 1/I/L, U). 16 letras de 30 opções, cerca de 78 bits.
const LETRAS = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export function novoCodigo() { let s = ''; while (s.length < 16) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 240 && s.length < 16) s += LETRAS[b % 30]; return s; }
export const limparCodigo = s => s.toUpperCase().replace(/[^0-9A-Z]/g, '');
export const codigoValido = s => s.length === 16 && [...s].every(c => LETRAS.includes(c));
export const mostrarCodigo = s => s.match(/.{4}/g).join(' ');
export const procuraDoCodigo = async s => b64(await derivar(enc.encode(s), 'convite', 'bits'));
export const bytesDoCodigo = s => enc.encode(s);
