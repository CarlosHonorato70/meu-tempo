// Chave de acesso (Face ID, digital ou PIN do aparelho). Quando o aparelho permite, ela também guarda a chave mestra.
import { b64, deB64, embrulhar, desembrulhar } from './cifra.js';
const SAL = new TextEncoder().encode('meu-tempo/chave-mestra/1'), prf = { prf: { eval: { first: SAL } } };
export const podeSincronizar = () => !!globalThis.crypto?.subtle && !!globalThis.indexedDB;
/** O aparelho tem PIN, digital ou rosto configurado? */
export const temChaveDeAcesso = async () => { try { return !!navigator.credentials?.create && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; } };

const explicar = e => { throw new Error(['NotAllowedError', 'AbortError'].includes(e.name) ? 'A chave de acesso não foi confirmada. Tente de novo.' : e.name === 'NotSupportedError' || e.name === 'ConstraintError' ? 'Este aparelho não aceita chave de acesso. Ative o bloqueio de tela (Face ID, digital ou PIN) e tente de novo.' : 'Não consegui usar a chave de acesso neste aparelho.'); };
const ler = (desafio, id) => navigator.credentials.get({ publicKey: { challenge: deB64(desafio), userVerification: 'required', timeout: 120000, ...(id && { allowCredentials: [{ type: 'public-key', id }] }), extensions: prf } });

export async function criarChave(desafio, mestra) {
  const c = await navigator.credentials.create({ publicKey: {
    challenge: deB64(desafio), rp: { name: 'Meu Tempo' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'Meu Tempo', displayName: 'Meu Tempo' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' }, timeout: 120000, extensions: prf,
  } }).catch(explicar);
  const r = c.response, publica = r.getPublicKey?.(); if (!publica) throw new Error('Este navegador é antigo demais para a chave de acesso. Atualize o aparelho.');
  const x = c.getClientExtensionResults().prf; let segredo = x?.results?.first;
  // Alguns aparelhos só entregam o segredo na segunda leitura. Se não der, outro aparelho entra por código.
  if (!segredo && x?.enabled) segredo = await ler(b64(crypto.getRandomValues(new Uint8Array(16))), c.rawId).then(g => g.getClientExtensionResults().prf?.results?.first, () => null);
  return { id: b64(c.rawId), publica: b64(publica), alg: r.getPublicKeyAlgorithm(), cliente: b64(r.clientDataJSON), autenticador: b64(r.getAuthenticatorData()), embrulho: segredo ? await embrulhar(segredo, mestra) : null };
}
/** Devolve a prova para o servidor e uma função que abre a chave mestra (ou null). */
export async function usarChave(desafio) {
  const c = await ler(desafio).catch(explicar), r = c.response, segredo = c.getClientExtensionResults().prf?.results?.first;
  return { prova: { id: b64(c.rawId), cliente: b64(r.clientDataJSON), autenticador: b64(r.authenticatorData), assinatura: b64(r.signature) }, abrir: async e => (e && segredo ? desembrulhar(segredo, e).catch(() => null) : null) };
}
