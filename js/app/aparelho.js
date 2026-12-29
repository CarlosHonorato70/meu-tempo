// Som, vibração, tela acesa, arquivos.
let audio = null;
/** O iPhone só libera som depois de um toque: chame ao iniciar o foco. */
export function prepararSom() { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch { /* sem som */ } }
export function tocar() {
  navigator.vibrate?.([250, 120, 250]);
  if (!audio) return;
  try {
    [[660, 0], [880, .22], [990, .44]].forEach(([f, t]) => {
      const o = audio.createOscillator(), g = audio.createGain(), i = audio.currentTime + t;
      o.frequency.value = f; g.gain.setValueAtTime(0, i); g.gain.linearRampToValueAtTime(.18, i + .02); g.gain.exponentialRampToValueAtTime(.001, i + .5);
      o.connect(g).connect(audio.destination); o.start(i); o.stop(i + .55);
    });
  } catch { /* sem som */ }
}
let trava = null, querida = false;
const pedirTrava = async () => { try { if (querida && !trava && !document.hidden) { trava = await navigator.wakeLock?.request('screen'); trava?.addEventListener('release', () => { trava = null; }); if (!querida) trava?.release(); } } catch { trava = null; } };
export function telaAcesa(sim) { querida = sim; if (sim) pedirTrava(); else { trava?.release?.(); trava = null; } }
document.addEventListener('visibilitychange', pedirTrava);

/** Entrega um arquivo. No iPhone usa a folha de compartilhar ("Salvar em Arquivos"). Devolve false se a pessoa cancelar. */
export async function baixar(nome, texto, tipo) {
  if (ehIOS()) {
    const arq = new File([texto], nome, { type: tipo });
    if (navigator.canShare?.({ files: [arq] })) {
      try { await navigator.share({ files: [arq] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    }
  }
  const u = URL.createObjectURL(new Blob([texto], { type: tipo + ';charset=utf-8' })), a = document.createElement('a');
  a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); return true;
}
export const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const ehIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
