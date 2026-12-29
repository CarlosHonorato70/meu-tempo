// Regra (inspirada no comportamento descrito pelo tududi): a tarefa que se repete é uma só.
// Ao concluir, ela anda para a próxima data; atrasadas não se acumulam.
import { somaDias, inicioSemana, diaSemana, ultimoDiaDoMes, DIAS } from './datas.js';

const ordem = d => (d + 6) % 7; // segunda = 0

/** Próxima data da regra, estritamente depois de `dia`. */
export function passo(r, dia) {
  if (r.unidade === 'dia') return somaDias(dia, r.cada);
  if (r.unidade === 'semana') {
    const dias = (r.dias.length ? r.dias : [diaSemana(dia)]).map(ordem).sort((a, b) => a - b), seg = inicioSemana(dia);
    const nesta = dias.find(d => d > ordem(diaSemana(dia)));
    return nesta != null ? somaDias(seg, nesta) : somaDias(seg, 7 * r.cada + dias[0]);
  }
  const [a, m, d] = dia.split('-').map(Number);
  const noMes = n => { const y = a + Math.floor((m - 1 + n) / 12), k = ((m - 1 + n) % 12) + 1; return `${y}-${String(k).padStart(2, '0')}-${String(Math.min(r.diaMes, ultimoDiaDoMes(y, k))).padStart(2, '0')}`; };
  return noMes(0) > dia && d < r.diaMes ? noMes(0) : noMes(r.cada);
}

/** Próxima ocorrência depois de `dia` e depois de `minimo`; '' quando a repetição terminou. */
export function proxima(r, dia, minimo = dia) {
  let d = r.base === 'conclusao' && r.unidade === 'dia' && minimo > dia ? minimo : dia;
  do d = passo(r, d); while (d <= minimo);
  return r.fim && d > r.fim ? '' : d;
}

/** Primeira data válida a partir de `dia` (inclusive). */
export function primeira(r, dia) {
  if (r.unidade === 'dia') return dia;
  if (r.unidade === 'semana') return !r.dias.length || r.dias.includes(diaSemana(dia)) ? dia : passo({ ...r, cada: 1 }, dia);
  const [a, m] = dia.split('-').map(Number), alvo = Math.min(r.diaMes, ultimoDiaDoMes(a, m));
  return +dia.slice(8) === alvo ? dia : passo({ ...r, cada: 1 }, dia);
}

/** Datas futuras previstas (depois da atual) dentro de [de, ate). */
export function previstas(t, de, ate) {
  const res = []; if (!t.repetir || !t.dia || t.feitaEm || t.excluida) return res;
  for (let d = proxima(t.repetir, t.dia), n = 0; d && d < ate && n < 4000; d = proxima(t.repetir, d), n++) if (d >= de) res.push(d);
  return res;
}

export function descrever(r) {
  if (!r) return 'Não se repete';
  const u = { dia: ['dia', 'dias'], semana: ['semana', 'semanas'], mes: ['mês', 'meses'] }[r.unidade];
  let s = r.cada === 1 ? { dia: 'Todo dia', semana: 'Toda semana', mes: 'Todo mês' }[r.unidade] : `A cada ${r.cada} ${u[1]}`;
  if (r.unidade === 'semana' && r.dias.length) {
    const l = [...r.dias].sort((a, b) => ordem(a) - ordem(b));
    s = l.join() === '1,2,3,4,5' && r.cada === 1 ? 'Dias úteis' : `${s}: ${l.map(d => DIAS[d]).join(', ')}`;
  }
  if (r.unidade === 'mes') s += r.diaMes === 31 ? ', no último dia' : `, dia ${r.diaMes}`;
  return s;
}
