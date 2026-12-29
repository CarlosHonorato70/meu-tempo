// Quando avisar. O servidor recebe só os horários; o texto fica no aparelho.
import { acharTarefa } from './estado.js';
import { blocoFeito } from './dia.js';
import { restante } from './cronometro.js';
import { momento, MIN } from './datas.js';

const ADIANTE = 14 * 864e5, MAX = 300;
export function proximosAvisos(e, agora) {
  const l = [], a = e.ativo, j = e.ajustes;
  if (a?.alvo && a.rodando != null && a.fase !== 'fim') l.push({ quando: agora + restante(a, agora), tipo: a.fase, nome: acharTarefa(e, a.tarefa).titulo, antes: 0 });
  if (j.avisarBlocos) for (const b of e.blocos) {
    const quando = momento(b.dia, b.inicio) - j.avisoAntes * MIN;
    if (quando <= agora || quando > agora + ADIANTE || b.resolvido) continue;
    const t = acharTarefa(e, b.tarefa); if (!t.excluida && !blocoFeito(e, b)) l.push({ quando, tipo: 'bloco', nome: t.titulo, antes: j.avisoAntes });
  }
  return l.filter(x => x.quando > agora).sort((x, y) => x.quando - y.quando).slice(0, MAX);
}
