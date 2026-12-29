import test from 'node:test'; import assert from 'node:assert/strict';
import { anotar, juntar, itens, por, resumo } from '../../js/nucleo/juncao.js';
import { normalizar } from '../../js/nucleo/estado.js';
import { proximosAvisos } from '../../js/nucleo/avisos.js';
import * as C from '../../js/nucleo/cronometro.js';
import * as T from '../../js/nucleo/tarefas.js';
import { novo, tarefa, bloco, em, HOJE } from './apoio.js';

/** Nuvem e aparelhos de mentira, com o mesmo caminho do app: anotar, receber, juntar, enviar. */
const nuvem = () => ({ itens: new Map(), seq: 0 });
const aparelho = (n, e = novo()) => ({ n, e, sombra: new Map(), seq: 0, inicial: true });
const mexer = (a, h, fn) => { fn(a.e); if (!a.inicial) anotar(a.e, a.sombra, h); };
function sinc(a, h) {
  const novos = new Map([...a.n.itens].filter(([, x]) => x.seq > a.seq).map(([k, x]) => [k, { v: structuredClone(x.v), t: x.t }]));
  const j = juntar(structuredClone(a.e), a.sombra, novos, h, a.inicial); if (j.mudou) a.e = j.e; a.seq = a.n.seq; a.inicial = false;
  const at = itens(a.e); let n = 0; a.n.seq++;
  for (const s of a.sombra.values()) if (s.sujo) { const x = a.n.itens.get(s.k); if (!x || s.t > x.t) a.n.itens.set(s.k, { v: at.has(s.k) ? structuredClone(at.get(s.k)) : null, t: s.t, seq: a.n.seq }); s.sujo = 0; n++; }
  return n;
}
const igual = (a, b) => { const f = e => [...itens(e)].map(([k, v]) => [k, resumo(v)]).sort(); assert.deepEqual(f(a.e), f(b.e)); };
const par = () => { const n = nuvem(), a = aparelho(n), b = aparelho(n); return [a, b]; };
const H = h => em(h);

test('o que nasce em um aparelho aparece no outro, e parado não gera tráfego', () => {
  const [a, b] = par(); T.criarDaFrase(a.e, { titulo: 'Laudo', projeto: 'Clínica', dur: 45 }, H('09:00'));
  sinc(a, H('09:00')); sinc(b, H('09:01')); igual(a, b); assert.equal(b.e.projetos[0].nome, 'Clínica'); assert.equal(b.e.tarefas[0].projeto, b.e.projetos[0].id);
  assert.equal(sinc(b, H('09:02')), 0); assert.equal(sinc(a, H('09:02')), 0); assert.equal(sinc(b, H('09:03')), 0);
});
test('sem internet nos dois: tarefas diferentes somam; na mesma tarefa vale a mudança mais recente, não quem conectou por último', () => {
  const [a, b] = par(), t = tarefa(a.e, 'Original'); sinc(a, H('09:00')); sinc(b, H('09:00'));
  mexer(a, H('10:00'), e => { T.editar(e, t.id, { titulo: 'Antiga' }); tarefa(e, 'Só no A'); });
  mexer(b, H('11:00'), e => { T.editar(e, t.id, { titulo: 'Recente' }); tarefa(e, 'Só no B'); });
  sinc(b, H('12:00')); sinc(a, H('13:00')); sinc(b, H('13:01')); igual(a, b);
  assert.deepEqual(a.e.tarefas.map(x => x.titulo).sort(), ['Recente', 'Só no A', 'Só no B']);
});
test('excluir vale nos outros; editar depois de excluir traz de volta', () => {
  const [a, b] = par(), t = tarefa(a.e, 'A'), k = bloco(a.e, t, HOJE, '14:00', 30), k2 = bloco(a.e, t, HOJE, '16:00', 30); sinc(a, H('09:00')); sinc(b, H('09:00'));
  mexer(a, H('10:00'), e => { T.tirarBloco(e, k.id); T.tirarBloco(e, k2.id); }); mexer(b, H('10:30'), e => T.moverBloco(e, k2.id, { inicio: 600 }));
  sinc(a, H('11:00')); sinc(b, H('11:01')); sinc(a, H('11:02')); igual(a, b); assert.deepEqual(a.e.blocos.map(x => [x.id, x.inicio]), [[k2.id, 600]]);
});
test('primeira ligação com dados dos dois lados: junta tudo, a nuvem vence no que é igual e projetos de mesmo nome viram um', () => {
  const [a, b] = par(); T.criarDaFrase(a.e, { titulo: 'Da nuvem', projeto: 'Clínica', dur: 30 }, 1); a.e.tarefas.push({ ...a.e.tarefas[0], id: 'mesma', titulo: 'Versão da nuvem' }); a.e.ajustes.capacidade = 300; a.e = normalizar(a.e);
  T.criarDaFrase(b.e, { titulo: 'Daqui', projeto: 'clinica', dur: 30 }, 1); b.e.tarefas.push({ ...b.e.tarefas[0], id: 'mesma', titulo: 'Versão velha', projeto: '' }); b.e = normalizar(b.e);
  sinc(a, H('09:00')); sinc(b, H('10:00')); sinc(a, H('10:01')); igual(a, b);
  assert.equal(a.e.projetos.length, 1); assert.deepEqual(a.e.tarefas.map(t => t.titulo).sort(), ['Da nuvem', 'Daqui', 'Versão da nuvem']); assert.equal(b.e.ajustes.capacidade, 300);
  assert.ok(a.e.tarefas.every(t => t.projeto === a.e.projetos[0].id));
});
test('o mesmo fato nos dois aparelhos não duplica: foco que termina e tarefa repetida concluída', () => {
  const [a, b] = par(), t = tarefa(a.e, 'Diária', { repetir: { unidade: 'dia', cada: 1, hora: 540 }, dia: HOJE }); C.iniciar(a.e, t.id, 'pomodoro', H('09:00')); sinc(a, H('09:00')); sinc(b, H('09:01'));
  mexer(a, H('09:25'), e => C.conferir(e, H('09:25'))); mexer(b, H('09:40'), e => C.conferir(e, H('09:40')));
  mexer(a, H('10:00'), e => T.concluir(e, t.id, H('10:00'))); mexer(b, H('10:05'), e => T.concluir(e, t.id, H('10:05')));
  sinc(a, H('11:00')); sinc(b, H('11:01')); sinc(a, H('11:02')); igual(a, b);
  assert.equal(a.e.registros.length, 1); assert.equal(a.e.conclusoes.length, 1); assert.equal(a.e.blocos.length, 1); assert.equal(a.e.tarefas[0].dia, '2026-12-30');
  // Refazer o mesmo fato no mesmo aparelho continua possível.
  T.concluir(a.e, t.id, H('12:00')); T.editar(a.e, t.id, { dia: '2026-12-30' }); T.concluir(a.e, t.id, H('12:01')); assert.equal(new Set(a.e.conclusoes.map(c => c.id)).size, a.e.conclusoes.length);
});
test('dois cronômetros sem contato: um segue e o tempo do outro não se perde nem se sobrepõe', () => {
  for (const primeiro of [0, 1]) {
    const [a, b] = par(), t = tarefa(a.e, 'A'), u = tarefa(a.e, 'B'); sinc(a, H('08:00')); sinc(b, H('08:00'));
    mexer(a, H('09:00'), e => C.iniciar(e, t.id, 'livre', H('09:00'))); mexer(b, H('10:00'), e => C.iniciar(e, u.id, 'livre', H('10:00')));
    const o = primeiro ? [b, a] : [a, b]; sinc(o[0], H('11:00')); sinc(o[1], H('11:01')); sinc(o[0], H('11:02')); sinc(o[1], H('11:03')); igual(a, b);
    assert.equal(a.e.ativo.tarefa, u.id); assert.deepEqual(a.e.registros.map(r => [r.tarefa, r.inicio, r.fim]), [[t.id, H('09:00'), H('10:00')]]);
  }
});
test('parar em outro aparelho para aqui, sem registro repetido', () => {
  const [a, b] = par(), t = tarefa(a.e, 'A'); C.iniciar(a.e, t.id, 'livre', H('09:00')); sinc(a, H('09:00')); sinc(b, H('09:01'));
  mexer(b, H('09:30'), e => C.parar(e, H('09:30'))); sinc(b, H('09:30')); sinc(a, H('09:31')); igual(a, b); assert.equal(a.e.ativo, null); assert.equal(a.e.registros.length, 1);
});
test('preferências do aparelho não viajam; desfazer reaplica só o que é daqui', () => {
  const [a, b] = par(); a.e.ajustes.tema = 'escuro'; a.e.ajustes.som = false; a.e.ajustes.foco = 50; sinc(a, 1e12); sinc(b, 1e12); assert.equal(b.e.ajustes.tema, 'auto'); assert.equal(b.e.ajustes.som, true); assert.equal(b.e.ajustes.foco, 50);
  const antes = novo(), t = tarefa(antes, 'x'); por(antes, [['tarefas:novo', { ...t, id: 'novo' }], ['dias:' + HOJE, { planejadoEm: 1, fechadoEm: 0, nota: 'oi' }], ['ajustes:tema', 'claro']]); assert.equal(antes.tarefas.length, 2); assert.equal(antes.dias[HOJE].nota, 'oi'); assert.equal(antes.ajustes.tema, 'auto');
});
test('sorteio: três aparelhos com edições, exclusões e conexões ao acaso terminam iguais', () => {
  let s = 7; const r = n => (s = (s * 1103515245 + 12345) % 2147483648) % n;
  for (let v = 0; v < 40; v++) {
    const n = nuvem(), l = [aparelho(n), aparelho(n), aparelho(n)]; let h = H('08:00');
    for (let i = 0; i < 120; i++) {
      const a = l[r(3)]; h += 1000 * (1 + r(60)); const ts = a.e.tarefas, t = ts[r(ts.length || 1)];
      mexer(a, h, e => { const q = r(9);
        if (q < 2 || !t) T.criarDaFrase(e, { titulo: 'T' + i, projeto: r(2) ? 'P' + r(3) : '', dur: 30 }, h); else if (q === 2) T.editar(e, t.id, { titulo: 'E' + i }); else if (q === 3) T.planejar(e, t.id, HOJE, r(1300), 30); else if (q === 4 && e.blocos.length) T.tirarBloco(e, e.blocos[r(e.blocos.length)].id);
        else if (q === 5) T.excluir(e, t.id, h); else if (q === 6) C.iniciar(e, t.id, 'livre', h); else if (q === 7) C.parar(e, h); else T.concluir(e, t.id, h); });
      if (!r(4)) sinc(l[r(3)], h);
    }
    for (let i = 0; i < 3; i++) l.forEach(a => sinc(a, h += 1000)); igual(l[0], l[1]); igual(l[1], l[2]); normalizar(l[0].e);
  }
});
test('lembretes: blocos com antecedência e fim do foco; nada de passado, feito ou pausado', () => {
  const e = novo(), t = tarefa(e, 'A'), f = tarefa(e, 'Feita'); bloco(e, t, HOJE, '10:00', 30); bloco(e, t, HOJE, '08:00', 30); bloco(e, f, HOJE, '11:00', 30); T.concluir(e, f.id, H('08:30')); bloco(e, t, '2027-03-01', '10:00', 30);
  C.iniciar(e, t.id, 'pomodoro', H('09:00')); assert.deepEqual(proximosAvisos(e, H('09:10')).map(a => [a.tipo, a.quando]), [['foco', H('09:25')], ['bloco', H('09:55')]]);
  C.pausar(e, H('09:11')); e.ajustes.avisoAntes = 0; assert.deepEqual(proximosAvisos(e, H('09:12')).map(a => a.quando), [H('10:00')]); e.ajustes.avisarBlocos = false; assert.equal(proximosAvisos(e, H('09:12')).length, 0);
});
