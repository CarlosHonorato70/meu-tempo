// Datas como texto "AAAA-MM-DD" no horário do aparelho; horários como minutos desde a meia-noite.
export const MIN = 60000;
export const DIA_MIN = 1440;
const p2 = n => String(n).padStart(2, '0');

export const chave = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const diaDe = ms => chave(new Date(ms));
export const data = k => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d); };
export const inicioDoDia = k => +data(k);
export const somaDias = (k, n) => { const [a, m, d] = k.split('-').map(Number); return chave(new Date(a, m - 1, d + n)); };
export const diaSemana = k => data(k).getDay();
export const inicioSemana = k => somaDias(k, -((diaSemana(k) + 6) % 7));
export const inicioMes = k => k.slice(0, 8) + '01';
export const somaMeses = (k, n) => { const [a, m] = k.split('-').map(Number); return chave(new Date(a, m - 1 + n, 1)); };
export const ultimoDiaDoMes = (a, m) => new Date(a, m, 0).getDate(); // m de 1 a 12
export const diasEntre = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5);
const ymd = k => { const [a, m, d] = k.split('-').map(Number); return [a, m - 1, d]; };
export const listaDias = (de, ate) => { const r = []; for (let d = de; d < ate; d = somaDias(d, 1)) r.push(d); return r; };
export const ehData = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && chave(data(k)) === k;

export const minutoDe = ms => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
export const momento = (k, min) => { const [a, m, d] = k.split('-').map(Number); return +new Date(a, m - 1, d, 0, min); };
export const hm = min => `${p2(Math.floor(min / 60) % 24)}:${p2(Math.floor(min) % 60)}`;
export const deHm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

/** 95 → "1h35"; 45 → "45 min" */
export const duracao = min => {
  const n = Math.round(Math.abs(min));
  return n < 60 ? `${n} min` : `${Math.floor(n / 60)}h${n % 60 ? p2(n % 60) : ''}`;
};
export const comSinal = min => (Math.round(min) === 0 ? '0 min' : (min > 0 ? '+' : '−') + duracao(min));
export const relogio = ms => {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600);
  return (h ? h + ':' : '') + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60);
};

export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeDia = (k, hoje) => {
  const n = diasEntre(hoje, k);
  if (n === 0) return 'hoje'; if (n === 1) return 'amanhã'; if (n === -1) return 'ontem';
  return `${DIAS_CURTOS[diaSemana(k)]}, ${dataCurta(k, hoje)}`;
};
export const dataCurta = (k, hoje) => `${+k.slice(8)} ${MESES[+k.slice(5, 7) - 1].slice(0, 3)}${hoje && hoje.slice(0, 4) !== k.slice(0, 4) ? ' ' + k.slice(0, 4) : ''}`;
export const dataLonga = k => `${DIAS[diaSemana(k)]}, ${+k.slice(8)} de ${MESES[+k.slice(5, 7) - 1]}`;
