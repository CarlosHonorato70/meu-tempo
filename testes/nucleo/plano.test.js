import test from 'node:test'; import assert from 'node:assert/strict';
import { passo, proxima, previstas, primeira, descrever } from '../../js/nucleo/repeticao.js';
import { colunas, conflitos, gruposDeConflito, livres, sugerir, limitar } from '../../js/nucleo/blocos.js';
import { sobras, levar, carga, pendentes, blocoFeito, feitasNoDia } from '../../js/nucleo/dia.js';
import * as T from '../../js/nucleo/tarefas.js';
import { diasEntre, somaDias, inicioSemana, ehData } from '../../js/nucleo/datas.js';
import { novo, tarefa, bloco, em, HOJE } from './apoio.js';
const r = o => ({ unidade: 'dia', cada: 1, dias: [], diaMes: 1, hora: null, base: 'plano', fim: '', ...o });

test('datas: virada de ano, bissexto e semana começando na segunda', () => {
  assert.equal(somaDias('2026-12-31', 1), '2027-01-01'); assert.equal(somaDias('2028-02-28', 1), '2028-02-29');
  assert.equal(inicioSemana('2027-01-03'), '2026-12-28'); assert.equal(diasEntre('2018-11-03', '2018-11-05'), 2); assert.equal(ehData('2026-02-30'), false);
});
test('repetição: dia, semana e mês', () => {
  assert.equal(passo(r({ cada: 3 }), HOJE), '2027-01-01');
  const s = r({ unidade: 'semana', dias: [1, 3] }); assert.equal(passo(s, '2026-12-28'), '2026-12-30'); assert.equal(passo(s, '2026-12-30'), '2027-01-04');
  assert.equal(passo({ ...s, cada: 2 }, '2026-12-30'), '2027-01-11'); assert.equal(passo(r({ unidade: 'semana', dias: [0, 1] }), '2027-01-03'), '2027-01-04');
  const m = r({ unidade: 'mes', diaMes: 31 }); let d = '2027-01-31'; const l = []; for (let i = 0; i < 3; i++) l.push(d = passo(m, d));
  assert.deepEqual(l, ['2027-02-28', '2027-03-31', '2027-04-30'], 'fevereiro não puxa os meses seguintes');
  assert.equal(passo(r({ unidade: 'mes', diaMes: 15, cada: 2 }), '2026-12-15'), '2027-02-15');
  assert.equal(primeira(r({ unidade: 'semana', dias: [5] }), HOJE), '2027-01-01'); assert.equal(primeira(r({ unidade: 'mes', diaMes: 10 }), HOJE), '2027-01-10');
});
test('repetição: atrasada não acumula, respeita o fim', () => {
  assert.equal(proxima(r(), '2026-12-20', HOJE), '2026-12-30'); assert.equal(proxima(r({ cada: 7 }), '2026-12-20', HOJE), '2027-01-03');
  assert.equal(proxima(r({ cada: 7, base: 'conclusao' }), '2026-12-20', HOJE), '2027-01-05'); assert.equal(proxima(r({ fim: HOJE }), HOJE), '');
  assert.equal(descrever(r({ unidade: 'semana', dias: [1, 2, 3, 4, 5] })), 'Dias úteis');
});
test('concluir repetida: anda, zera subtarefas, leva o horário e pode reabrir', () => {
  const e = novo(), t = T.criar(e, { titulo: 'Supervisão', inicio: 600, est: 50, repetir: r({ unidade: 'semana', dias: [2] }) }, em('08:00'));
  t.subs.push({ id: 's', titulo: 'x', feita: true }); assert.equal(t.dia, HOJE); assert.equal(e.blocos.length, 1);
  assert.deepEqual(previstas(t, HOJE, '2027-01-20'), ['2027-01-05', '2027-01-12', '2027-01-19']);
  T.concluir(e, t.id, em('11:00'));
  assert.equal(t.dia, '2027-01-05'); assert.equal(t.feitaEm, 0); assert.equal(t.subs[0].feita, false);
  assert.deepEqual(e.blocos.map(b => [b.dia, b.inicio, b.auto]), [[HOJE, 600, false], ['2027-01-05', 600, true]]);
  assert.equal(blocoFeito(e, e.blocos[0]), true); assert.equal(blocoFeito(e, e.blocos[1]), false); assert.equal(feitasNoDia(e, HOJE).length, 1);
  T.reabrir(e, t.id, HOJE); assert.equal(t.dia, HOJE); assert.equal(e.blocos.length, 1); assert.equal(blocoFeito(e, e.blocos[0]), false);
});
test('pular ocorrência não conta como feita', () => {
  const e = novo(), t = T.criar(e, { titulo: 'A', dia: '2026-12-25', repetir: r() }, em('08:00')); T.pular(e, t.id, em('09:00'));
  assert.equal(t.dia, HOJE); assert.equal(feitasNoDia(e, HOJE).length, 0); T.pular(e, t.id, em('09:00')); assert.equal(t.dia, '2026-12-30');
});
test('tarefas por dia: ordem do horário, atraso e repetida que já cumpriu a vez', () => {
  const e = novo(), t = (n, o) => tarefa(e, n, o), ONTEM = '2026-12-28', AMANHA = '2026-12-30';
  const tarde = t('Tarde'), cedo = t('Cedo'); bloco(e, tarde, HOJE, '17:00', 30); bloco(e, cedo, HOJE, '09:00', 30);
  t('Hoje sem hora', { dia: HOJE }); t('Vence hoje', { prazo: HOJE }); t('Solta'); t('Vence sexta', { prazo: '2027-01-01' }); t('Amanhã', { dia: AMANHA });
  t('Prazo vencido', { prazo: '2026-12-27' }); t('Ficou de ontem', { dia: ONTEM });
  const levada = t('Levada'); bloco(e, levada, HOJE, '08:00', 30).resolvido = true; levada.dia = AMANHA;
  const rep = t('Repete', { repetir: { unidade: 'dia', cada: 1 }, dia: HOJE }); bloco(e, rep, HOJE, '07:00', 30); T.concluir(e, rep.id, em('07:30'));
  const g = Object.fromEntries(T.gruposPorDia(e, T.filtrar(e, {}, HOJE), HOJE).map(x => [x.k, x.tarefas.map(y => y.titulo)]));
  assert.deepEqual(g.atrasadas, ['Prazo vencido', 'Ficou de ontem']); assert.deepEqual(g.hoje.slice(0, 2), ['Cedo', 'Tarde']); assert.deepEqual(g.hoje.slice(2).sort(), ['Hoje sem hora', 'Vence hoje']);
  assert.deepEqual(g.proximos.slice(0, 3).sort(), ['Amanhã', 'Levada', 'Repete']); assert.equal(g.proximos[3], 'Vence sexta'); assert.deepEqual(g.semDia, ['Solta']);
  assert.deepEqual(T.filtrar(e, { lista: 'atrasadas' }, HOJE).map(x => x.titulo).sort(), [...g.atrasadas].sort(), 'a aba e a parte da lista contam o mesmo');
});
test('conflitos por trecho do dia: cadeia fica junta, encostar não conta', () => {
  const b = (id, inicio, dur) => ({ id, inicio, dur }), l = [b('e', 600, 30), b('a', 0, 60), b('b', 50, 60), b('c', 100, 60), b('d', 160, 60), b('f', 610, 5), b('g', 620, 30)];
  assert.deepEqual(gruposDeConflito(l).map(g => g.map(x => x.id)), [['a', 'b', 'c'], ['e', 'f', 'g']]);
  assert.deepEqual(gruposDeConflito(l).flat().map(x => x.id).sort(), [...conflitos(l)].sort()); assert.deepEqual(gruposDeConflito([]), []);
});
test('sobreposição: colunas e conflitos; encostar não é conflito', () => {
  const c = colunas([{ ini: 0, fim: 60, n: 'a' }, { ini: 30, fim: 90, n: 'b' }, { ini: 60, fim: 120, n: 'c' }, { ini: 120, fim: 150, n: 'd' }]);
  assert.deepEqual(c.map(x => [x.item.n, x.col, x.cols]), [['a', 0, 2], ['b', 1, 2], ['c', 0, 2], ['d', 0, 1]]);
  const b = (id, inicio, dur) => ({ id, inicio, dur });
  assert.equal(conflitos([b('a', 0, 60), b('b', 60, 30)]).size, 0); assert.deepEqual([...conflitos([b('a', 0, 120), b('b', 10, 5), b('c', 100, 60)])].sort(), ['a', 'b', 'c']);
  assert.deepEqual(limitar(1430, 60), { inicio: 1380, dur: 60 }); assert.deepEqual(limitar(-20, 1), { inicio: 0, dur: 5 });
});
test('sugestão: respeita almoço, ocupados e agora; não altera o estado', () => {
  const e = novo(), a = tarefa(e, 'A', { est: 60 }), b = tarefa(e, 'B', { est: 90, prio: 1 }), c = tarefa(e, 'C', { est: 400 }); bloco(e, tarefa(e, 'X'), HOJE, '10:00', 60);
  assert.deepEqual(livres(e, HOJE), [{ ini: 480, fim: 600 }, { ini: 660, fim: 720 }, { ini: 780, fim: 1080 }]);
  const antes = JSON.stringify(e), s = sugerir(e, HOJE, [a.id, b.id, c.id], 487); assert.equal(JSON.stringify(e), antes);
  assert.deepEqual(s.blocos.map(x => [x.tarefa, x.inicio, x.dur]), [[b.id, 490, 90], [a.id, 660, 60]]); assert.deepEqual(s.semLugar, [c.id]);
  assert.deepEqual(livres(e, HOJE, 1200), []);
});
test('sobras: levar mantém o histórico e não repete a pergunta', () => {
  const e = novo(), a = tarefa(e, 'A', { est: 60 }), b = tarefa(e, 'B', { dia: '2026-12-28' }), c = tarefa(e, 'C'); bloco(e, a, '2026-12-28', '09:00', 60); bloco(e, c, '2026-12-28', '10:00', 30); T.concluir(e, c.id, em('10:30', '2026-12-28'));
  assert.deepEqual(sobras(e, HOJE).map(s => s.tarefa.titulo), ['A', 'B']); assert.equal(pendentes(e, '2026-12-28').length, 2);
  levar(e, a.id, '2026-12-28', HOJE); levar(e, b.id, '2026-12-28', ''); assert.equal(sobras(e, HOJE).length, 0); assert.equal(e.blocos.length, 2);
  assert.deepEqual(carga(e, HOJE), { blocos: 0, soltas: 60, total: 60, limite: 480, passou: 0 });
  levar(e, a.id, HOJE, ''); assert.equal(sobras(e, '2027-01-02').length, 0);
});
test('mover bloco leva a tarefa junto; excluir guarda o passado', () => {
  const e = novo(), t = tarefa(e, 'A'); const b = bloco(e, t, HOJE, '09:00', 30); T.moverBloco(e, b.id, { dia: '2026-12-31', inicio: 1430, dur: 45 });
  assert.equal(t.dia, '2026-12-31'); assert.deepEqual([b.inicio, b.dur], [1395, 45]); bloco(e, t, '2026-12-01', '09:00', 30); T.excluir(e, t.id, em('09:00')); assert.deepEqual(e.blocos.map(x => x.dia), ['2026-12-01']);
});
test('filtros e projetos ignoram acentos', () => {
  const e = novo(), p = T.projetoPorNome(e, 'Clínica'); assert.equal(T.projetoPorNome(e, 'clinica'), p); tarefa(e, 'Sessão', { projeto: p }); tarefa(e, 'Solta');
  assert.equal(T.filtrar(e, { texto: 'SESSAO' }, HOJE).length, 1); assert.equal(T.filtrar(e, { texto: 'clinica' }, HOJE).length, 1); assert.deepEqual(T.filtrar(e, { lista: 'caixa' }, HOJE).map(t => t.titulo), ['Solta']);
});
