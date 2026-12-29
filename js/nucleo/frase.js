// Entrada rápida em português. A ideia de mostrar e poder recusar cada trecho entendido
// vem do super-productivity (short-syntax); as regras daqui são próprias.
import { somaDias, diaSemana, ehData, ultimoDiaDoMes, hm, duracao, nomeDia } from './datas.js';
import { descrever } from './repeticao.js';

const NUM = { segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6, domingo: 0 };
const D = '(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)s?(?:-feiras?| feiras?)?';
const FIM = '(?=$|[\\s,.;!?)])', INI = '(?<=^|[\\s,(])';
// "segunda via", "quinta edição": são números, não dias.
const NAO_ORDINAL = '(?!\\s+(?:via|vez|parte|versao|etapa|fase|edicao|chamada|opcao|aula|sessao|turma|serie)\\b)';
const re = s => new RegExp(INI + s + FIM, 'i');
const numDia = s => NUM[s.toLowerCase().replace(/[- ]feiras?$/, '').replace(/s$/, '')];

/** Tira acentos sem mudar o tamanho do texto, para as posições continuarem valendo. */
const plano = s => [...s].map(c => { const b = c.normalize('NFD')[0]; return b.length === c.length ? b : c; }).join('');

const proximoDia = (hoje, n) => somaDias(hoje, ((n - diaSemana(hoje) + 6) % 7) + 1);
const DATA = `(?:hoje|amanha|depois de amanha|(?:n?[ao] )?(?:proxim[ao] )?${D}|dia \\d{1,2}|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?|(?:daqui a|em) \\d{1,3} dias?)`;

function lerData(s, hoje) {
  s = s.toLowerCase().trim(); let m;
  if (s === 'hoje') return hoje;
  if (s === 'amanha') return somaDias(hoje, 1);
  if (s === 'depois de amanha') return somaDias(hoje, 2);
  if ((m = s.match(/(\d+) dias?$/))) return somaDias(hoje, +m[1]);
  if ((m = s.match(/^dia (\d+)$/))) {
    let [a, me] = hoje.split('-').map(Number); const d = +m[1]; if (d < 1 || d > 31) return '';
    if (d < +hoje.slice(8)) { me++; if (me > 12) { me = 1; a++; } }
    while (d > ultimoDiaDoMes(a, me)) { me++; if (me > 12) { me = 1; a++; } }
    return montar(a, me, d);
  }
  if ((m = s.match(/^(\d+)\/(\d+)(?:\/(\d+))?$/))) {
    let a = m[3] ? +m[3] + (m[3].length === 2 ? 2000 : 0) : +hoje.slice(0, 4), k = montar(a, +m[2], +m[1]);
    if (!m[3] && ehData(k) && k < hoje) k = montar(a + 1, +m[2], +m[1]);
    return ehData(k) ? k : '';
  }
  if ((m = s.match(new RegExp(D + '$')))) return proximoDia(hoje, numDia(m[0]));
  return '';
}
const montar = (a, m, d) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export function entender(texto, hoje, agoraMin = 0, ignorar = []) {
  const f = { titulo: '', dia: '', inicio: null, dur: 0, projeto: '', prio: 0, prazo: '', repetir: null, partes: [] };
  let t = texto.replace(/\s+/g, ' ').trim(), p = plano(t); const original = t;
  const cortar = (i, n) => { t = t.slice(0, i) + ' ' + t.slice(i + n); p = p.slice(0, i) + ' ' + p.slice(i + n); };
  const pegar = (tipo, padrao, usar) => {
    if (ignorar.includes(tipo)) return false;
    const m = padrao.exec(p); if (!m || usar(m, t.slice(m.index, m.index + m[0].length)) === false) return false;
    cortar(m.index, m[0].length); return true;
  };

  pegar('projeto', /(?<=^|\s)#([\p{L}\p{N}][\p{L}\p{N}_-]*)/iu, (m, bruto) => { f.projeto = bruto.slice(1).replace(/_/g, ' '); });
  pegar('prio', re('!(alta|media|baixa|[123])'), m => { f.prio = { alta: 1, media: 2, baixa: 3 }[m[1].toLowerCase()] || +m[1]; });

  const rep = (o) => { f.repetir = { unidade: 'dia', cada: 1, dias: [], diaMes: 1, hora: null, base: 'plano', fim: '', ...o }; };
  const mesDe = () => +hoje.slice(8);
  pegar('repetir', re('(?:tod[oa]s?(?: os)? dias? ut(?:il|eis)|(?:nos )?dias uteis)'), () => rep({ unidade: 'semana', dias: [1, 2, 3, 4, 5] }))
    || pegar('repetir', re('todo dia (\\d{1,2})(?! *(?:h|:|min))'), m => (+m[1] >= 1 && +m[1] <= 31 ? rep({ unidade: 'mes', diaMes: +m[1] }) : false))
    || pegar('repetir', re('(?:todo dia|todos os dias|diariamente)'), () => rep({}))
    || pegar('repetir', re(`tod[oa]s?(?: [ao]s)? (${D}(?:(?:, ?| e )${D})*)`), m => rep({ unidade: 'semana', dias: m[1].split(/, ?| e /i).map(numDia) }))
    || pegar('repetir', re('a cada (\\d{1,2}) (dias?|semanas?|mes(?:es)?)'), m => (+m[1] ? rep({ unidade: { d: 'dia', s: 'semana', m: 'mes' }[m[2][0].toLowerCase()], cada: +m[1], diaMes: mesDe() }) : false))
    || pegar('repetir', re('(?:toda semana|semanalmente)'), () => rep({ unidade: 'semana' }))
    || pegar('repetir', re('(?:todo mes|mensalmente)'), () => rep({ unidade: 'mes', diaMes: mesDe() }));

  pegar('prazo', re(`(?:ate|prazo:?|vence) (?:o |a )?(${DATA})${NAO_ORDINAL}`), m => { f.prazo = lerData(m[1], hoje); return f.prazo !== ''; });
  pegar('dia', re(`(${DATA})${NAO_ORDINAL}`), m => { f.dia = lerData(m[1], hoje); return f.dia !== ''; });

  // Horários e durações
  const H = '(\\d{1,2})(?:h(\\d{2})?|:(\\d{2}))', hora = (h, m) => (+h < 24 && +(m || 0) < 60 ? +h * 60 + +(m || 0) : null);
  pegar('hora', re(`(?:das |de |as )?${H} ?(?:-|–|as|ate) ?(?:as )?${H}`), m => {
    const a = hora(m[1], m[2] ?? m[3]), b = hora(m[4], m[5] ?? m[6]); if (a == null || b == null || b <= a) return false;
    f.inicio = a; f.dur = b - a;
  });
  if (!f.dur) pegar('dur', re('(?:por |durante )?([1-5]) ?h(?:oras?)? ?(?:e )?(\\d{1,2}) ?min(?:utos?)?'), m => { f.dur = +m[1] * 60 + +m[2]; })
    || pegar('dur', re('(?:por |durante )?(\\d{1,3}) ?(?:min(?:utos?)?|m)'), m => { if (!+m[1]) return false; f.dur = +m[1]; })
    || pegar('dur', re('(?:por |durante )(\\d{1,2})(?:h| horas?)(\\d{2})?'), m => { f.dur = +m[1] * 60 + +(m[2] || 0); })
    || pegar('dur', re('(\\d{1,2}) horas?'), m => { f.dur = +m[1] * 60; })
    || pegar('dur', re('meia hora'), () => { f.dur = 30; });
  if (f.inicio == null) {
    const periodo = '(?: d[ae] (manha|tarde|noite))';
    const comPeriodo = m => { let h = hora(m[1], m[2] ?? m[3]); if (h == null) return false; if (m[4].toLowerCase() !== 'manha' && h < 720) h += 720; f.inicio = h; };
    pegar('hora', re(`(?:as |a )?${H}${periodo}`), comPeriodo)
      || pegar('hora', re('as (\\d{1,2})(?:h(\\d{2})?|:(\\d{2}))?'), m => { f.inicio = hora(m[1], m[2] ?? m[3]); return f.inicio != null; })
      || pegar('hora', re('(\\d{1,2}):(\\d{2})'), m => { f.inicio = hora(m[1], m[2]); return f.inicio != null; })
      // "14h" é horário; de 1h a 5h, sem "às", quase sempre é duração.
      || pegar('hora', re('(\\d|1\\d|2[0-3])h(\\d{2})?'), m => { if (+m[1] >= 1 && +m[1] <= 5) return false; f.inicio = hora(m[1], m[2]); return f.inicio != null; })
      || pegar('hora', re('(?:ao )?meio[- ]dia'), () => { f.inicio = 720; });
  }
  if (!f.dur) pegar('dur', re('(\\d{1,2})h(\\d{2})?'), m => { const d = +m[1] * 60 + +(m[2] || 0); if (!d || d > 720) return false; f.dur = d; });
  f.dur = Math.min(1440, f.dur);

  if (f.inicio != null && !f.dia && !f.repetir) f.dia = f.inicio < agoraMin ? somaDias(hoje, 1) : hoje;
  f.titulo = t.replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1').trim()
    .replace(/^(?:[-,;]\s*)+/, '').replace(/(?:[\s,;-]+(?:às|as|em|no|na|para|por|até|de|das|a))*[\s,;-]*$/i, '').trim();
  if (!f.titulo) f.titulo = original;

  if (f.dia) f.partes.push(['dia', nomeDia(f.dia, hoje)]);
  if (f.inicio != null) f.partes.push(['hora', hm(f.inicio)]);
  if (f.dur) f.partes.push(['dur', duracao(f.dur)]);
  if (f.repetir) f.partes.push(['repetir', descrever(f.repetir).toLowerCase()]);
  if (f.prazo) f.partes.push(['prazo', 'prazo ' + nomeDia(f.prazo, hoje)]);
  if (f.projeto) f.partes.push(['projeto', '#' + f.projeto]);
  if (f.prio) f.partes.push(['prio', ['', 'prioridade alta', 'prioridade média', 'prioridade baixa'][f.prio]]);
  return f;
}
