import test from 'node:test'; import assert from 'node:assert/strict';
import { migrarV1, juntar, ehV1 } from '../../js/nucleo/migracao.js';
import { deBackup, paraBackup } from '../../js/nucleo/backup.js';
import { normalizar, novoEstado } from '../../js/nucleo/estado.js';
import { real } from '../../js/nucleo/relatorio.js';
import { V1, HOJE, em, novo, tarefa, bloco } from './apoio.js';

test('passagem: nada se perde e a entrada não muda', () => {
  const v = V1(), antes = JSON.stringify(v), e = migrarV1(v, em('10:00'));
  assert.equal(JSON.stringify(v), antes);
  assert.deepEqual([e.tarefas.length, e.blocos.length, e.registros.length], [3, 2, 2]);
  assert.deepEqual(e.projetos.map(p => p.nome), ['Clínica', 'Casa']);
  assert.equal(e.tarefas[0].titulo, 'Relatório "X" <b>'); assert.equal(e.tarefas[0].prazo, '2026-12-30');
  assert.equal(e.tarefas[1].feitaEm, em('10:41:07', '2026-12-28')); assert.ok(e.tarefas[2].excluida);
  assert.equal(e.ajustes.capacidade, 360); assert.equal(e.ajustes.lembretePausa, 25);
  assert.equal(e.ativo.rodando, em('09:00')); assert.equal(e.registros[0].fim, em('10:41:07', '2026-12-28'));
});
test('passagem: aceita estado vazio e item órfão', () => {
  assert.equal(migrarV1({ v: 1, tasks: [], blocks: [], logs: [] }).tarefas.length, 0);
  const v = V1(); v.logs.push({ id: 'z', taskId: 'sumiu', start: 1, end: 5000 });
  assert.equal(migrarV1(v).registros.length, 3);
});
test('passagem: dado estragado gera erro em vez de perda silenciosa', () => {
  const v = V1(); v.logs[0].end = 'x'; assert.throws(() => migrarV1(v));
  const w = V1(); w.blocks[0].date = 'ontem'; assert.throws(() => migrarV1(w));
  const z = V1(); z.blocks[0].dur = 5000; assert.throws(() => migrarV1(z));
  assert.equal(ehV1({ v: 1, tasks: [] }), false);
});
test('juntar: acrescenta só o que é novo', () => {
  const e = migrarV1(V1()), v = V1(); v.tasks.push({ id: 'd', title: 'Nova', project: 'Clínica', prio: 2, due: '', est: 20, done: false });
  assert.equal(juntar(e, migrarV1(v)), 1); assert.equal(e.projetos.length, 2);
  assert.equal(e.tarefas.at(-1).projeto, e.projetos[0].id); assert.equal(juntar(e, migrarV1(v)), 0);
});
test('backup: vai e volta idêntico; aceita o formato antigo', () => {
  const e = novo(), t = tarefa(e, 'A', { repetir: { unidade: 'mes', cada: 1, diaMes: 31 } }); bloco(e, t, HOJE, '10:00', 30);
  t.subs.push({ id: 's', titulo: 'passo', feita: true }); e.dias[HOJE] = { planejadoEm: 1, fechadoEm: 2, nota: 'ok' };
  assert.deepEqual(deBackup(paraBackup(e)), JSON.parse(JSON.stringify(e)));
  assert.equal(deBackup('\ufeff' + JSON.stringify(V1())).tarefas.length, 3);
});
test('backup: recusa arquivo alheio, quebrado ou de versão futura', () => {
  for (const x of ['', '{', '[]', '{"v":2}', 'null', '{"v":9,"app":"meu-tempo"}']) assert.throws(() => deBackup(x));
  const e = novoEstado(); e.registros = [{ id: 'a', tarefa: 'b', inicio: 5, fim: 1 }]; assert.throws(() => normalizar(e));
});
test('registro da migração que cruza a meia-noite divide certo', () => {
  const v = V1(); v.timer = null; const e = migrarV1(v);
  assert.equal(real(e, HOJE, '2026-12-30', em('12:00')), 30);
  assert.equal(Math.round(real(e, '2026-12-28', HOJE, em('12:00')) * 60), 30 * 60 + 41 * 60 + 7);
});
