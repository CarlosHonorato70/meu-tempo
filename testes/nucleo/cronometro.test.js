import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../../js/nucleo/cronometro.js';
import { real, reaisDoDia, resumo } from '../../js/nucleo/relatorio.js';
import { concluir } from '../../js/nucleo/tarefas.js';
import { novo, tarefa, em, HOJE } from './apoio.js';
const M = 60000, AM = '2026-12-30';

test('livre: pausa não conta; fechar o app não muda nada', () => {
  let e = novo(); const t = tarefa(e, 'A');
  C.iniciar(e, t.id, 'livre', em('09:00')); C.pausar(e, em('09:20:30'));
  assert.equal(C.decorrido(e.ativo, em('11:00')), 20.5 * M);
  C.continuar(e, em('10:00')); e = JSON.parse(JSON.stringify(e)); // fechou e reabriu
  assert.equal(C.decorrido(e.ativo, em('10:10')), 30.5 * M);
  assert.equal(real(e, HOJE, AM, em('10:10')), 30.5);
  C.parar(e, em('10:10')); assert.equal(e.registros.length, 2); assert.equal(e.ativo, null);
  assert.equal(real(e, HOJE, AM, em('12:00')), 30.5);
});
test('pomodoro: com o app fechado, para no alvo exato e oferece somar o resto', () => {
  const e = novo(), t = tarefa(e, 'A'); C.iniciar(e, t.id, 'pomodoro', em('09:00'));
  assert.equal(C.conferir(e, em('09:24:59')), null);
  assert.equal(real(e, HOJE, AM, em('10:00')), 25, 'antes de conferir, o trecho já é limitado');
  assert.equal(C.conferir(e, em('10:00')), 'foco'); assert.equal(C.conferir(e, em('10:01')), null);
  assert.equal(e.registros[0].fim, em('09:25')); assert.equal(e.ativo.fimEm, em('09:25'));
  C.somarExtra(e, em('10:00')); assert.equal(real(e, HOJE, AM, em('10:05')), 65);
  assert.equal(C.decorrido(e.ativo, em('10:05')), 65 * M);
});
test('pomodoro: ciclo completo com pausa longa no quarto', () => {
  const e = novo(), t = tarefa(e, 'A'); let h = em('09:00'); C.iniciar(e, t.id, 'pomodoro', h); const alvos = [];
  for (let i = 0; i < 4; i++) {
    h += 25 * M; assert.equal(C.conferir(e, h), 'foco'); C.fazerPausa(e, h); alvos.push(e.ativo.alvo / M);
    h += e.ativo.alvo; assert.equal(C.conferir(e, h), 'pausa'); C.voltarAoFoco(e, h);
  }
  assert.deepEqual(alvos, [5, 5, 5, 15]); assert.equal(e.registros.length, 4); assert.equal(real(e, HOJE, AM, h), 100);
});
test('regressiva: pausar e continuar preserva o alvo', () => {
  const e = novo(), t = tarefa(e, 'A'); e.ajustes.regressiva = 10; C.iniciar(e, t.id, 'regressiva', em('09:00'));
  C.pausar(e, em('09:04')); C.continuar(e, em('10:00')); assert.equal(C.restante(e.ativo, em('10:01')), 5 * M);
  assert.equal(C.conferir(e, em('12:00')), 'foco'); assert.equal(e.ativo.fimEm, em('10:06')); assert.equal(real(e, HOJE, AM, em('12:00')), 10);
});
test('parar atrasado em modo com alvo não grava além do alvo', () => {
  const e = novo(), t = tarefa(e, 'A'); C.iniciar(e, t.id, 'pomodoro', em('09:00')); C.parar(e, em('15:00')); assert.equal(real(e, HOJE, AM, em('15:00')), 25);
});
test('trocar de tarefa e concluir fecham o trecho', () => {
  const e = novo(), a = tarefa(e, 'A'), b = tarefa(e, 'B'); C.iniciar(e, a.id, 'livre', em('09:00')); C.iniciar(e, b.id, 'livre', em('09:10'));
  concluir(e, b.id, em('09:30')); assert.equal(e.ativo, null); assert.equal(real(e, HOJE, AM, em('10:00'), a.id), 10); assert.equal(real(e, HOJE, AM, em('10:00'), b.id), 20);
});
test('meia-noite: cada dia fica com a sua parte, mesmo correndo', () => {
  const e = novo(), t = tarefa(e, 'A'); C.iniciar(e, t.id, 'livre', em('23:40')); const agora = em('00:25', AM);
  assert.equal(real(e, HOJE, AM, agora), 20); assert.equal(real(e, AM, '2026-12-31', agora), 25);
  assert.deepEqual(reaisDoDia(e, HOJE, agora).map(x => [x.ini, x.fim]), [[1420, 1440]]);
  assert.deepEqual(resumo(e, HOJE, '2026-12-31', agora).dias.map(d => d.real), [20, 25]);
});
test('relógio do aparelho atrasado não gera tempo negativo', () => {
  const e = novo(), t = tarefa(e, 'A'); C.iniciar(e, t.id, 'livre', em('09:00'));
  assert.equal(C.decorrido(e.ativo, em('08:00')), 0); C.parar(e, em('08:00')); assert.equal(e.registros.length, 0);
});
test('esquecido: pede o horário e encerra nele', () => {
  const e = novo(), t = tarefa(e, 'A'); C.iniciar(e, t.id, 'livre', em('09:00'));
  assert.equal(C.pareceEsquecido(e.ativo, em('11:59')), false); assert.equal(C.pareceEsquecido(e.ativo, em('12:01')), true);
  C.encerrarEm(e, em('09:50')); assert.equal(real(e, HOJE, AM, em('13:00')), 50);
});
