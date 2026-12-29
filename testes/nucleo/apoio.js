import { novoEstado } from '../../js/nucleo/estado.js';
import { criar, planejar } from '../../js/nucleo/tarefas.js';
import { momento } from '../../js/nucleo/datas.js';
export const HOJE = '2026-12-29'; // terça-feira
export const em = (h, dia = HOJE) => { const [a, b, c = 0] = h.split(':').map(Number); return momento(dia, a * 60 + b) + c * 1000; };
export const novo = () => novoEstado();
export const tarefa = (e, titulo, o = {}) => criar(e, { titulo, ...o }, em('08:00'));
export const bloco = (e, t, dia, h, dur) => planejar(e, t.id, dia, em(h, dia) / 60000 - momento(dia, 0) / 60000, dur);
export const V1 = () => ({
  v: 1, capacity: 360, pomo: true, backup: 123, timer: { taskId: 'a', start: em('09:00') },
  tasks: [
    { id: 'a', title: 'Relatório "X" <b>', project: 'Clínica', prio: 1, due: '2026-12-30', est: 45, done: false },
    { id: 'b', title: 'Pagar conta', project: '', prio: 2, due: '', est: 30, done: true },
    { id: 'c', title: 'Apagada', project: 'Casa', prio: 3, due: '', est: 30, done: false, deleted: true },
  ],
  blocks: [{ id: 'k1', taskId: 'a', date: HOJE, start: 540, dur: 45 }, { id: 'k2', taskId: 'b', date: '2026-12-28', start: 600, dur: 30 }],
  logs: [{ id: 'l1', taskId: 'b', start: em('10:00', '2026-12-28'), end: em('10:41:07', '2026-12-28') }, { id: 'l2', taskId: 'c', start: em('23:30', '2026-12-28'), end: em('00:30') }],
});
