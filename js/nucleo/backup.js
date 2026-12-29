import { normalizar } from './estado.js';
import { ehV1, migrarV1 } from './migracao.js';

export const paraBackup = e => JSON.stringify(e, null, 1);

/** Lê um backup novo ou antigo e devolve um estado pronto para usar. */
export function deBackup(texto, agora = Date.now()) {
  let d;
  try { d = JSON.parse(texto.replace(/^\ufeff/, '')); } catch { throw new Error('Este arquivo não é um backup do Meu Tempo.'); }
  if (ehV1(d)) return migrarV1(d, agora);
  if (d?.v === 2 && d.app === 'meu-tempo') return normalizar(d);
  if (d?.v > 2) throw new Error('Este backup foi feito em uma versão mais nova do app. Atualize o app e tente de novo.');
  throw new Error('Este arquivo não é um backup do Meu Tempo.');
}
