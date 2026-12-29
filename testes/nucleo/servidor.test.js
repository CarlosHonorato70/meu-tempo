// O servidor de verdade, com um banco SQLite em memória no lugar do D1 e uma chave de acesso de mentira.
import test from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs';
import W, { b64, dispararAvisos, servico } from '../../nuvem/worker.js';
import * as X from '../../js/app/cifra.js';
const ORIGEM = 'https://exemplo.github.io', enc = new TextEncoder(), sha = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b)), ES = { name: 'ECDSA', namedCurve: 'P-256' };
function d1() {
  const db = new DatabaseSync(':memory:'); db.exec(readFileSync(new URL('../../nuvem/esquema.sql', import.meta.url), 'utf8'));
  const p = (sql, v = []) => ({ bind: (...x) => p(sql, x), rodar: () => { const s = db.prepare(sql); if (/^\s*SELECT|RETURNING/.test(sql)) return { results: s.all(...v), meta: {} }; return { results: [], meta: { changes: Number(s.run(...v).changes) } }; }, async run() { return this.rodar(); }, async all() { return this.rodar(); }, async first() { return this.rodar().results[0] ?? null; } });
  return { db, prepare: s => p(s), async batch(l) { db.exec('BEGIN'); try { const r = l.map(x => x.rodar()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
async function montar() {
  const v = await crypto.subtle.generateKey(ES, true, ['sign', 'verify']), env = { DB: d1(), ORIGEM, SEGREDO: 'segredo-de-teste', CODIGO_DE_ENTRADA: 'codigo-de-teste-123', VAPID_PUBLICA: b64(await crypto.subtle.exportKey('raw', v.publicKey)), VAPID_PRIVADA: JSON.stringify(await crypto.subtle.exportKey('jwk', v.privateKey)) };
  const pedir = async (rota, c, token, origem = ORIGEM) => { const r = await W.fetch(new Request('https://s.dev' + rota, { method: c ? 'POST' : 'GET', headers: { Origin: origem, ...(token && { Authorization: 'Bearer ' + token }) }, body: c ? JSON.stringify(c) : undefined }), env); return { s: r.status, ...await r.json() }; };
  return { env, pedir, vapid: v };
}
const der = r => { const p = x => { let i = 0; while (i < 31 && !x[i]) i++; x = x.slice(i); if (x[0] & 128) x = [0, ...x]; return [2, x.length, ...x]; }, c = [...p([...r.slice(0, 32)]), ...p([...r.slice(32)])]; return new Uint8Array([48, c.length, ...c]); };
async function chave() {
  const k = await crypto.subtle.generateKey(ES, true, ['sign', 'verify']), id = b64(crypto.getRandomValues(new Uint8Array(16)));
  const dados = async (o = {}) => { const d = new Uint8Array(37); d.set(await sha(enc.encode(o.host || 'exemplo.github.io'))); d[32] = o.marcas ?? 0x45; return d; };
  const cliente = (type, challenge, origin = ORIGEM) => enc.encode(JSON.stringify({ type, challenge, origin }));
  return { id, criar: async (d, o = {}) => ({ id, publica: b64(await crypto.subtle.exportKey('spki', k.publicKey)), alg: -7, cliente: b64(cliente(o.tipo || 'webauthn.create', d, o.origem)), autenticador: b64(await dados(o)), embrulho: 'xx', nome: 'Teste' }),
    entrar: async (d, o = {}) => { const a = await dados(o), c = cliente('webauthn.get', d, o.origem), h = await sha(c), m = new Uint8Array(69); m.set(a); m.set(h, 37); return { id, cliente: b64(c), autenticador: b64(a), assinatura: b64(der(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.privateKey, m)))), nome: 'Teste' }; } };
}
const CODIGO = 'codigo-de-teste-123', desafio = async m => (await m.pedir('/desafio', {})).desafio;
async function comConta() { const m = await montar(), k = await chave(), r = await m.pedir('/comecar', { ...await k.criar(await desafio(m)), codigo: CODIGO }); assert.equal(r.s, 200, r.erro); return { ...m, k, t: r.token, id: r.aparelho }; }

test('começar: só com o código, só uma vez, só do endereço oficial', async () => {
  const m = await montar(), k = await chave(); assert.equal((await m.pedir('/desafio', { codigo: 'errado-errado' })).s, 403); assert.equal((await m.pedir('/comecar', { ...await k.criar(await desafio(m)), codigo: 'errado-errado' })).s, 403);
  assert.equal((await m.pedir('/situacao', null, null, 'https://mal.example')).s, 403);
  for (const o of [{ origem: 'https://mal.example' }, { host: 'mal.example' }, { marcas: 0x41 }, { tipo: 'webauthn.get' }]) assert.equal((await m.pedir('/comecar', { ...await k.criar(await desafio(m), o), codigo: CODIGO })).s, 400, JSON.stringify(o));
  assert.equal((await m.pedir('/comecar', { ...await k.criar(await desafio(m)), codigo: CODIGO })).s, 200); assert.equal((await m.pedir('/comecar', { ...await (await chave()).criar(await desafio(m)), codigo: CODIGO })).s, 409);
  m.env.CODIGO_DE_ENTRADA = ''; assert.equal((await (await montar()).pedir('/nada', {})).s, 404); assert.equal((await m.pedir('/__proto__', {})).s, 404);
});
test('entrar: assinatura certa entra; trocada, repetida, vencida ou de outra chave não', async () => {
  const m = await comConta(), p = await m.k.entrar(await desafio(m)), r = await m.pedir('/entrar', p); assert.equal(r.s, 200, r.erro); assert.equal(r.embrulho, 'xx'); assert.equal((await m.pedir('/entrar', p)).s, 400, 'repetido');
  const o = await chave(), falso = { ...await o.entrar(await desafio(m)), id: m.k.id }; assert.equal((await m.pedir('/entrar', falso)).s, 403); assert.equal((await m.pedir('/entrar', await o.entrar(await desafio(m)))).s, 403);
  assert.equal((await m.pedir('/entrar', await m.k.entrar(b64(enc.encode('a.99999999999999.b'))))).s, 400); assert.equal((await m.pedir('/entrar', await m.k.entrar(await desafio(m), { origem: 'https://mal.example' }))).s, 400);
  const d = await desafio(m), agora = Date.now; Date.now = () => agora() + 4e5; try { assert.equal((await m.pedir('/entrar', await m.k.entrar(d))).s, 400, 'vencido'); } finally { Date.now = agora; }
});
test('sem sessão nada é lido nem gravado', async () => {
  const m = await comConta(); for (const r of ['/enviar', '/receber', '/convite', '/aparelho/remover', '/inscrever', '/avisos', '/apagar-tudo']) for (const t of [undefined, 'errado']) assert.equal((await m.pedir(r, { seq: 0, k: '' }, t)).s, 401, r); assert.equal((await m.pedir('/aparelhos')).s, 401);
});
test('itens: o mais recente vence, páginas não perdem nada, relógio adiantado é contido', async () => {
  const m = await comConta(), T = Date.now(), ler = async (c = { seq: 0, k: '' }) => { const l = []; let r; do { r = await m.pedir('/receber', c, m.t); l.push(...r.itens); c = { seq: r.seq, k: r.k }; } while (r.mais); return [l, c]; };
  for (let i = 0; i < 5; i++) assert.equal((await m.pedir('/enviar', { itens: Array.from({ length: 150 }, (_, j) => [`i${i}-${j}`, T, 'v']) }, m.t)).s, 200);
  const [l, c] = await ler(); assert.equal(new Set(l.map(x => x[0])).size, 750); assert.equal((await ler(c))[0].length, 0);
  await m.pedir('/enviar', { itens: [['i0-0', T - 5, 'velho'], ['i0-1', T + 5, 'novo'], ['i0-2', T + 9e9, 'futuro']] }, m.t); const [n] = await ler(c); assert.deepEqual(n.map(x => [x[0], x[2]]), [['i0-1', 'novo'], ['i0-2', 'futuro']]); assert.ok(n[1][1] <= Date.now() + 6e4);
  for (const ruim of [[], [['a', 'x', 'v']], [['a', 1]], [null], Array(151).fill(['a', 1, 'v'])]) assert.equal((await m.pedir('/enviar', { itens: ruim }, m.t)).s, 400);
});
test('convite: abre uma vez, entra uma vez, vence; remover aparelho invalida sessão e chave', async () => {
  const m = await comConta(), mestra = X.novaChave(), cod = X.novoCodigo(), hash = await X.procuraDoCodigo(cod); assert.ok(X.codigoValido(cod)); assert.equal(X.limparCodigo(X.mostrarCodigo(cod).toLowerCase()), cod);
  await m.pedir('/convite', { hash, v: await X.embrulhar(X.bytesDoCodigo(cod), mestra) }, m.t); assert.equal((await m.pedir('/convite/abrir', { hash: 'x' })).s, 404);
  const r = await m.pedir('/convite/abrir', { hash }); assert.deepEqual(await X.desembrulhar(X.bytesDoCodigo(cod), r.v), mestra); assert.equal((await m.pedir('/convite/abrir', { hash })).s, 404); await assert.rejects(X.desembrulhar(X.bytesDoCodigo(X.novoCodigo()), r.v));
  const k2 = await chave(); assert.equal((await m.pedir('/convite/entrar', { ...await k2.criar(await desafio(m)), passe: r.passe + 'x' })).s, 403);
  const s = await m.pedir('/convite/entrar', { ...await k2.criar(await desafio(m)), passe: r.passe }); assert.equal(s.s, 200, s.erro); assert.equal((await m.pedir('/convite/entrar', { ...await (await chave()).criar(await desafio(m)), passe: r.passe })).s, 403, 'passe usado');
  assert.equal((await m.pedir('/aparelhos', null, s.token)).aparelhos.length, 2); await m.pedir('/aparelho/remover', { id: s.aparelho, invalidar: true }, m.t);
  assert.equal((await m.pedir('/receber', { seq: 0, k: '' }, s.token)).s, 401); assert.equal((await m.pedir('/entrar', await k2.entrar(await desafio(m)))).s, 403); assert.equal((await m.pedir('/entrar', await m.k.entrar(await desafio(m)))).s, 200);
  await m.pedir('/convite', { hash, v: 'v' }, m.t); const agora = Date.now; Date.now = () => agora() + 7e5; try { assert.equal((await m.pedir('/convite/abrir', { hash })).s, 404); } finally { Date.now = agora; }
});
test('avisos: na hora, sem conteúdo, assinados; endereço morto é esquecido; só serviços conhecidos', async () => {
  const m = await comConta(), agora = Date.now(); for (const e of ['http://fcm.googleapis.com/a', 'https://mal.example/x', 'https://push.apple.com.mal.example/x', 'nada']) assert.equal((await m.pedir('/inscrever', { endereco: e }, m.t)).s, 400, e);
  assert.ok(servico('web.push.apple.com')); assert.equal((await m.pedir('/inscrever', { endereco: 'https://web.push.apple.com/abc' }, m.t)).s, 200); assert.equal((await m.pedir('/receber', { seq: 0, k: '' }, m.t)).avisa, true);
  await m.pedir('/avisos', { quando: [agora + 6e4, agora + 36e5, agora - 5] }, m.t); const idos = [], b = s => async (u, o) => { idos.push([u, o]); return new Response(null, { status: s }); };
  await dispararAvisos(m.env, agora + 3e4, b(201)); assert.equal(idos.length, 0); await dispararAvisos(m.env, agora + 6e4 + 50, b(201)); await dispararAvisos(m.env, agora + 6e4 + 90, b(201)); assert.equal(idos.length, 1);
  const [u, o] = idos[0]; assert.equal(u, 'https://web.push.apple.com/abc'); assert.equal(o.body, undefined); const [, jwt, k] = o.headers.Authorization.match(/^vapid t=(\S+), k=(\S+)$/), [h, c, a] = jwt.split('.');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, m.vapid.publicKey, X.deB64(a), enc.encode(h + '.' + c))); const corpo = JSON.parse(Buffer.from(c, 'base64url')); assert.equal(corpo.aud, 'https://web.push.apple.com'); assert.ok(corpo.exp * 1000 < agora + 864e5); assert.equal(k, m.env.VAPID_PUBLICA);
  await m.pedir('/avisos', { quando: [agora + 2e5] }, m.t); await dispararAvisos(m.env, agora + 36e5, b(201)); assert.equal(idos.length, 1, 'aviso velho e aviso cancelado não saem');
  await m.pedir('/avisos', { quando: [agora + 1e5] }, m.t); await dispararAvisos(m.env, agora + 1e5, b(410)); assert.equal((await m.pedir('/receber', { seq: 0, k: '' }, m.t)).avisa, false);
});
test('cifra: nome e conteúdo saem ilegíveis e trocados de lugar não abrem; apagar tudo zera e permite recomeçar', async () => {
  const c = await X.cofre(X.novaChave()), [n, v] = await c.fechar('tarefas:abc', { titulo: 'Segredo' }), [n2] = await c.fechar('tarefas:abd', 1); assert.ok(!/abc|Segredo/.test(n + v + atob(v.replace(/-/g, '+').replace(/_/g, '/')))); assert.deepEqual(await c.abrir(n, v), ['tarefas:abc', { titulo: 'Segredo' }]);
  await assert.rejects(c.abrir(n2, v)); await assert.rejects((await X.cofre(X.novaChave())).abrir(n, v)); const m = await comConta(); await m.pedir('/enviar', { itens: [[n, 1, v]] }, m.t); await m.pedir('/apagar-tudo', {}, m.t);
  for (const t of ['itens', 'chaves', 'sessoes', 'convites', 'avisos']) assert.equal(m.env.DB.db.prepare('SELECT COUNT(*) n FROM ' + t).get().n, 0); assert.equal((await m.pedir('/situacao')).existe, false);
});
test('sem chave de acesso: entra com código, não vira porta aberta, e o código de entrada só apaga', async () => {
  const m = await montar(); for (const c of [undefined, 'errado-errado-1']) assert.equal((await m.pedir('/comecar', { semChave: true, nome: 'PC', codigo: c })).s, 403);
  const r = await m.pedir('/comecar', { semChave: true, nome: 'PC', codigo: CODIGO }); assert.equal(r.s, 200, r.erro); assert.equal((await m.pedir('/situacao')).existe, true); assert.equal((await m.pedir('/comecar', { semChave: true, nome: 'X', codigo: CODIGO })).s, 409);
  assert.equal((await m.pedir('/convite/entrar', { semChave: true, nome: 'X', passe: 'a.b.c' })).s, 403); assert.equal((await m.pedir('/entrar', { id: '', cliente: 'x', autenticador: 'x', assinatura: 'x', nome: 'X' })).s, 400);
  await m.pedir('/convite', { hash: 'h', v: 'v' }, r.token); const { passe } = await m.pedir('/convite/abrir', { hash: 'h' }), s = await m.pedir('/convite/entrar', { semChave: true, nome: 'Celular', passe }); assert.equal(s.s, 200, s.erro); assert.equal((await m.pedir('/convite/entrar', { semChave: true, nome: 'X', passe })).s, 403);
  const l = (await m.pedir('/aparelhos', null, r.token)).aparelhos; assert.deepEqual(l.map(a => [a.nome, a.guarda]), [['PC', false], ['Celular', false]]); await m.pedir('/aparelho/remover', { id: s.aparelho, invalidar: true }, r.token); assert.equal((await m.pedir('/receber', { seq: 0, k: '' }, s.token)).s, 401); assert.equal((await m.pedir('/receber', { seq: 0, k: '' }, r.token)).s, 200);
  assert.equal((await m.pedir('/recomecar', { codigo: 'errado-errado-1' })).s, 403); assert.equal((await m.pedir('/situacao')).existe, true); assert.equal((await m.pedir('/recomecar', { codigo: CODIGO })).s, 200); assert.equal((await m.pedir('/situacao')).existe, false); assert.equal((await m.pedir('/receber', { seq: 0, k: '' }, r.token)).s, 401);
});
