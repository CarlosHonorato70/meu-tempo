import test from 'node:test'; import assert from 'node:assert/strict';
import { entender } from '../../js/nucleo/frase.js';
const H = '2026-12-29', casos = {
  'Relatório amanhã 14h 45min #clínica': { titulo: 'Relatório', dia: '2026-12-30', inicio: 840, dur: 45, projeto: 'clínica' },
  'Ligar para o banco': { titulo: 'Ligar para o banco', dia: '', inicio: null, dur: 0 },
  'Enviar segunda via do boleto': { titulo: 'Enviar segunda via do boleto', dia: '' },
  'Estudar 2h sexta': { titulo: 'Estudar', dur: 120, inicio: null, dia: '2027-01-01' },
  'Reunião às 3h da tarde por 1h30': { titulo: 'Reunião', inicio: 900, dur: 90, dia: H },
  'Reunião terça-feira das 14h às 15h30': { titulo: 'Reunião', dia: '2027-01-05', inicio: 840, dur: 90 },
  'Aula 9h': { titulo: 'Aula', inicio: 540, dia: '2026-12-30' },
  'Aula 16:30 1h': { titulo: 'Aula', inicio: 990, dur: 60, dia: H },
  'Declaração até 15/01 !alta': { titulo: 'Declaração', prazo: '2027-01-15', prio: 1, dia: '' },
  'Supervisão toda segunda 10h 50min': { titulo: 'Supervisão', inicio: 600, dur: 50, dia: '' },
  'Pagar aluguel todo dia 5': { titulo: 'Pagar aluguel' },
  'Comprar 3 pastas': { titulo: 'Comprar 3 pastas', inicio: null, dur: 0 },
  'Ler dia 31 1h30min': { titulo: 'Ler', dia: '2026-12-31', dur: 90 },
  'Consulta 31/02': { titulo: 'Consulta 31/02', dia: '' },
  'Dentista depois de amanhã às 8': { titulo: 'Dentista', dia: '2026-12-31', inicio: 480 },
  'amanhã': { titulo: 'amanhã', dia: '2026-12-30' },
  'Escrever amanhãzinha': { titulo: 'Escrever amanhãzinha', dia: '' },
  'Laudo #plano_de_saúde 30 minutos': { titulo: 'Laudo', projeto: 'plano de saúde', dur: 30 },
  'Preparar aula meio-dia': { titulo: 'Preparar aula', inicio: 720, dia: H },
};
for (const [t, q] of Object.entries(casos)) test(t, () => { const f = entender(t, H, 600); for (const k in q) assert.deepEqual(f[k], q[k], `${k} em "${t}" → ${JSON.stringify(f)}`); });
test('repetições', () => {
  const r = s => entender(s, H).repetir; assert.deepEqual(r('X toda segunda e quarta').dias, [1, 3]); assert.deepEqual(r('X todas as terças').dias, [2]);
  assert.deepEqual(r('X dias úteis').dias, [1, 2, 3, 4, 5]); assert.equal(r('X todo dia 5').diaMes, 5); assert.equal(r('X todo dia 8h').unidade, 'dia'); assert.equal(entender('X todo dia 8h', H).inicio, 480);
  assert.equal(r('X a cada 3 dias').cada, 3); assert.equal(r('X todo mês').unidade, 'mes'); assert.equal(r('Ver tudo'), null);
});
test('trecho recusado volta para o título', () => { const f = entender('Ler sexta 45min', H, 0, ['dia']); assert.equal(f.titulo, 'Ler sexta'); assert.equal(f.dia, ''); assert.equal(f.dur, 45); });
