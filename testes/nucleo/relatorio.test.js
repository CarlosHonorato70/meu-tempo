import test from 'node:test'; import assert from 'node:assert/strict';
import { resumo, errosDeEstimativa, comparados } from '../../js/nucleo/relatorio.js';
import { csvRegistros, csvResumo } from '../../js/nucleo/csv.js';
import * as T from '../../js/nucleo/tarefas.js';
import { novo, tarefa, bloco, em, HOJE } from './apoio.js';
const AM = '2026-12-30';
const reg = (e, t, a, b, d = HOJE, d2 = d) => e.registros.push({ id: String(e.registros.length), tarefa: t.id, inicio: em(a, d), fim: em(b, d2) });

test('resumo por dia, projeto e tarefa fecha com os totais', () => {
  const e = novo(), p = T.projetoPorNome(e, 'Clínica'), a = tarefa(e, 'A', { projeto: p }), b = tarefa(e, 'B'); bloco(e, a, HOJE, '09:00', 60); bloco(e, b, AM, '09:00', 30); reg(e, a, '09:00', '10:15'); reg(e, b, '23:50', '00:10', HOJE, AM);
  const r = resumo(e, HOJE, '2026-12-31', em('12:00', AM)); assert.equal(r.planejado, 90); assert.equal(r.real, 95);
  assert.deepEqual(r.projetos.map(x => [x.nome, x.planejado, x.real]), [['Clínica', 60, 75], ['Sem projeto', 30, 20]]); assert.deepEqual(r.dias.map(d => d.real), [85, 10]);
});
test('erro de estimativa por projeto e por tamanho, com repetidas separadas', () => {
  const e = novo(), p = T.projetoPorNome(e, 'Laudos'), a = tarefa(e, 'A', { projeto: p, est: 30 }), b = tarefa(e, 'B', { est: 60 }), c = tarefa(e, 'C', { est: 15, repetir: { unidade: 'dia', cada: 1 } }); reg(e, a, '09:00', '10:00'); reg(e, b, '10:00', '11:00'); reg(e, c, '08:00', '08:15'); T.concluir(e, c.id, em('08:15')); reg(e, c, '08:00', '08:30', AM); T.concluir(e, c.id, em('08:30', AM)); T.concluir(e, a.id, em('10:00')); T.concluir(e, b.id, em('11:00'));
  const x = errosDeEstimativa(e, HOJE, '2026-12-31', 'projeto'); assert.equal(x[0].nome, 'Laudos'); assert.equal(x[0].desvio, 1);
  const y = errosDeEstimativa(e, HOJE, '2026-12-31', 'tamanho'); assert.deepEqual(y.find(k => k.nome === 'Até 15 min'), { nome: 'Até 15 min', n: 2, est: 30, real: 45, erro: 15, desvio: 0.5, erroMedio: 7.5, erroRel: 0.5 });
});
test('planilha: separa a meia-noite, usa vírgula e neutraliza fórmulas', () => {
  const e = novo(), a = tarefa(e, '=1+1;"x"'); reg(e, a, '23:59', '00:00:30', HOJE, AM); const c = csvRegistros(e, HOJE, '2026-12-31'); const l = c.split('\r\n');
  assert.equal(l.length, 3); assert.equal(l[1], '"29/12/2026";"23:59";"24:00";"1";"\'=1+1;""x""";""'); assert.ok(l[2].includes('"0,5"')); bloco(e, a, HOJE, '09:00', 60); assert.ok(csvResumo(e, HOJE, AM, em('12:00', AM)).includes('"29/12/2026";"60";"1";"-59"'));
});
test('real comparado ao plano: só no último trecho, e "a menos" só depois que o horário acaba', () => {
  const e = novo(), t = tarefa(e, 'A'), u = tarefa(e, 'Sem plano'); bloco(e, t, HOJE, '09:00', 60);
  reg(e, t, '09:00', '09:20'); reg(e, t, '11:00', '11:20'); reg(e, u, '10:00', '10:30');
  const difs = h => comparados(e, HOJE, em(h)).map(x => [x.noPlano, x.dif]);
  assert.deepEqual(difs('12:00'), [[true, null], [false, null], [false, -20]]);
  e.blocos[0].inicio = 780; assert.deepEqual(difs('12:00'), [[false, null], [false, null], [false, null]], 'ainda há horário pela frente');
  e.registros[1].fim = em('12:00'); assert.deepEqual(difs('12:30').at(-1), [false, 20]);
  T.concluir(e, t.id, em('12:30')); e.registros[1].fim = em('11:20'); assert.equal(comparados(e, HOJE, em('12:31')).at(-1).dif, -20, 'concluída antes do horário');
});
