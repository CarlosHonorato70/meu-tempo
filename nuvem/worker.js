// Servidor da sincronia do Meu Tempo: uma conta só, a do dono. Guarda itens cifrados e dispara lembretes.
const enc = new TextEncoder();
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha = async x => b64(await crypto.subtle.digest('SHA-256', typeof x === 'string' ? enc.encode(x) : x));
const aleatorio = n => b64(crypto.getRandomValues(new Uint8Array(n)));
const DIA = 864e5, SESSAO = 180 * DIA;

class Erro extends Error { constructor(status, texto) { super(texto); this.status = status; } }
const exigir = (ok, status, texto) => { if (!ok) throw new Erro(status, texto); };
const ehTexto = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

async function mac(env, texto) {
  const k = await crypto.subtle.importKey('raw', enc.encode(env.SEGREDO), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', k, enc.encode(texto)));
}
/** Compara sem revelar, pelo tempo, onde os textos diferem. */
async function iguais(a, b) { const x = await sha('i' + a), y = await sha('i' + b); let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return d === 0; }

// Desafio assinado, sem gravar nada antes de a pessoa provar quem é.
async function novoDesafio(env, agora) { const c = `${aleatorio(16)}.${agora + 3e5}`; return b64(enc.encode(`${c}.${await mac(env, 'desafio' + c)}`)); }
async function conferirDesafio(env, desafio, agora) {
  let n, ate, m; try { [n, ate, m] = new TextDecoder().decode(deB64(desafio)).split('.'); } catch { throw new Erro(400, 'Pedido inválido.'); }
  exigir(m && await iguais(m, await mac(env, `desafio${n}.${ate}`)) && +ate > agora, 400, 'O pedido expirou. Tente de novo.');
  const r = await env.DB.prepare('INSERT OR IGNORE INTO usados (nonce, ate) VALUES (?, ?)').bind(n, +ate).run();
  exigir(r.meta.changes === 1, 400, 'Este pedido já foi usado. Tente de novo.');
}
async function conferirCliente(env, cliente, tipo, agora) {
  let c; try { c = JSON.parse(new TextDecoder().decode(deB64(cliente))); } catch { throw new Erro(400, 'Pedido inválido.'); }
  exigir(c.type === tipo && c.origin === env.ORIGEM && !c.crossOrigin, 400, 'Origem não autorizada.');
  await conferirDesafio(env, c.challenge, agora);
}
async function conferirAutenticador(env, dados) {
  const d = deB64(dados); exigir(d.length >= 37 && b64(d.slice(0, 32)) === await sha(new URL(env.ORIGEM).hostname), 400, 'Chave de outro site.');
  exigir((d[32] & 5) === 5, 400, 'O aparelho não confirmou sua identidade.'); return d;
}
/** Assinatura ES256 vem em DER; o WebCrypto quer r||s com 64 bytes. */
function deDer(s) {
  const le = i => { exigir(s[i] === 2, 400, 'Assinatura inválida.'); const n = s[i + 1]; let v = s.slice(i + 2, i + 2 + n); while (v.length > 32) { exigir(v[0] === 0, 400, 'Assinatura inválida.'); v = v.slice(1); } const r = new Uint8Array(32); r.set(v, 32 - v.length); return [r, i + 2 + n]; };
  const [r, i] = le(2), [q] = le(i), f = new Uint8Array(64); f.set(r); f.set(q, 32); return f;
}
const ALGS = { '-7': [{ name: 'ECDSA', namedCurve: 'P-256' }, { name: 'ECDSA', hash: 'SHA-256' }], '-257': [{ name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, 'RSASSA-PKCS1-v1_5'] };

async function abrirSessao(env, chave, nome, agora) {
  const token = aleatorio(32), id = aleatorio(9);
  await env.DB.prepare('INSERT INTO sessoes (hash, id, chave, nome, criada, vista) VALUES (?, ?, ?, ?, ?, ?)').bind(await sha(token), id, chave, nome, agora, agora).run();
  return { token, aparelho: id };
}
async function criarChave(env, c, agora) {
  exigir(ehTexto(c.id, 1500) && ehTexto(c.publica, 2000) && ALGS[c.alg] && (c.embrulho == null || ehTexto(c.embrulho, 500)) && ehTexto(c.nome, 60), 400, 'Pedido inválido.');
  await conferirCliente(env, c.cliente, 'webauthn.create', agora); await conferirAutenticador(env, c.autenticador);
  try { await crypto.subtle.importKey('spki', deB64(c.publica), ALGS[c.alg][0], false, ['verify']); } catch { throw new Erro(400, 'Chave não suportada.'); }
  return env.DB.prepare('INSERT INTO chaves (id, publica, alg, embrulho, criada) VALUES (?, ?, ?, ?, ?)').bind(c.id, c.publica, c.alg, c.embrulho ?? null, agora);
}

const existe = async env => !!(await env.DB.prepare('SELECT 1 FROM chaves UNION ALL SELECT 1 FROM sessoes LIMIT 1').first());
/** Aparelho sem PIN, digital ou rosto entra sem chave de acesso: a prova é o código que ele acabou de usar. */
async function prepararEntrada(env, c, agora) {
  if (!c.semChave) { const g = await criarChave(env, c, agora); return () => g.run(); }
  exigir(ehTexto(c.nome, 60), 400, 'Pedido inválido.'); c.id = ''; return async () => {};
}
const apagarTudo = env => env.DB.batch(['itens', 'chaves', 'sessoes', 'convites', 'avisos'].map(t => env.DB.prepare('DELETE FROM ' + t)));
async function conferirCodigo(env, codigo) {
  exigir((env.CODIGO_DE_ENTRADA || '').trim().length >= 12, 503, 'O servidor ainda não tem um código de entrada.');
  exigir(ehTexto(codigo, 200) && await iguais(codigo.trim(), env.CODIGO_DE_ENTRADA.trim()), 403, 'O código de entrada não confere.');
}
async function podeComecar(env, codigo) {
  await conferirCodigo(env, codigo); exigir(!await existe(env), 409, 'A sincronia já foi iniciada em outro aparelho.');
}

const publicas = {
  'GET /situacao': async env => ({ existe: await existe(env), push: env.VAPID_PUBLICA || '' }),
  'POST /desafio': async (env, c, agora) => {
    // Confere o código antes, para não deixar uma chave de acesso perdida no aparelho.
    if (c.codigo != null) await podeComecar(env, c.codigo);
    return { desafio: await novoDesafio(env, agora) };
  },
  // Só o dono começa uma conta, e só uma vez.
  'POST /comecar': async (env, c, agora) => {
    await podeComecar(env, c.codigo);
    await (await prepararEntrada(env, c, agora))(); return abrirSessao(env, c.id, c.nome, agora);
  },
  // Perdeu todos os aparelhos: com o código de entrada dá para apagar a cópia (nunca para ler) e recomeçar.
  'POST /recomecar': async (env, c) => { await conferirCodigo(env, c.codigo); await apagarTudo(env); return {}; },
  'POST /entrar': async (env, c, agora) => {
    exigir(ehTexto(c.id, 1500) && ehTexto(c.assinatura, 2000) && ehTexto(c.nome, 60), 400, 'Pedido inválido.');
    const k = await env.DB.prepare('SELECT * FROM chaves WHERE id = ?').bind(c.id).first(); exigir(k, 403, 'Esta chave não está ligada ao Meu Tempo.');
    await conferirCliente(env, c.cliente, 'webauthn.get', agora); const d = await conferirAutenticador(env, c.autenticador);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', deB64(c.cliente))), msg = new Uint8Array(d.length + 32); msg.set(d); msg.set(h, d.length);
    const [imp, ver] = ALGS[k.alg], pub = await crypto.subtle.importKey('spki', deB64(k.publica), imp, false, ['verify']), s = deB64(c.assinatura);
    exigir(await crypto.subtle.verify(ver, pub, k.alg === -7 ? deDer(s) : s, msg), 403, 'A chave não confere.');
    return { ...await abrirSessao(env, k.id, c.nome, agora), embrulho: k.embrulho };
  },
  // Convite: vale 10 minutos e uma única vez. O servidor não consegue abrir o conteúdo.
  'POST /convite/abrir': async (env, c, agora) => {
    exigir(ehTexto(c.hash, 60), 400, 'Pedido inválido.');
    const r = await env.DB.prepare('DELETE FROM convites WHERE hash = ? AND ate > ? RETURNING v').bind(c.hash, agora).first(); exigir(r, 404, 'Código errado, vencido ou já usado. Gere outro no primeiro aparelho.');
    const passe = `${agora + 6e5}.${aleatorio(16)}`; return { v: r.v, passe: `${passe}.${await mac(env, 'passe' + passe)}` };
  },
  'POST /convite/entrar': async (env, c, agora) => {
    const [ate, n, m] = String(c.passe).split('.'); exigir(m && await iguais(m, await mac(env, `passe${ate}.${n}`)) && +ate > agora, 403, 'O convite venceu. Gere outro código.');
    const gravar = await prepararEntrada(env, c, agora);
    const r = await env.DB.prepare('INSERT OR IGNORE INTO usados (nonce, ate) VALUES (?, ?)').bind(n, +ate).run(); exigir(r.meta.changes === 1, 403, 'Este convite já foi usado.');
    await gravar(); return abrirSessao(env, c.id, c.nome, agora);
  },
};

const MAX = 150, PAGINA = 300;
const privadas = {
  'POST /enviar': async (env, c, agora) => {
    exigir(Array.isArray(c.itens) && c.itens.length > 0 && c.itens.length <= MAX && c.itens.every(i => Array.isArray(i) && ehTexto(i[0], 60) && Number.isSafeInteger(i[1]) && i[1] > 0 && ehTexto(i[2], 4e5)), 400, 'Pedido inválido.');
    // Relógio adiantado não pode "vencer" para sempre.
    const itens = JSON.stringify(c.itens.map(i => [i[0], Math.min(i[1], agora + 6e4), i[2]]));
    await env.DB.batch([
      env.DB.prepare('UPDATE geral SET seq = seq + 1 WHERE id = 1'),
      env.DB.prepare(`INSERT INTO itens (k, seq, t, v) SELECT json_extract(value, '$[0]'), (SELECT seq FROM geral WHERE id = 1), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?) WHERE true
        ON CONFLICT (k) DO UPDATE SET seq = excluded.seq, t = excluded.t, v = excluded.v WHERE excluded.t > itens.t`).bind(itens),
    ]);
    return { agora };
  },
  'POST /receber': async (env, c, agora) => {
    exigir(Number.isSafeInteger(c.seq) && typeof c.k === 'string' && c.k.length <= 60, 400, 'Pedido inválido.');
    const r = (await env.DB.prepare('SELECT k, seq, t, v FROM itens WHERE (seq, k) > (?, ?) ORDER BY seq, k LIMIT ?').bind(c.seq, c.k, PAGINA).all()).results, u = r.at(-1);
    return { agora, itens: r.map(i => [i.k, i.t, i.v]), seq: u ? u.seq : c.seq, k: u ? u.k : c.k, mais: r.length === PAGINA, avisa: !!(await env.DB.prepare('SELECT 1 FROM sessoes WHERE endereco IS NOT NULL LIMIT 1').first()) };
  },
  'POST /convite': async (env, c, agora) => {
    exigir(ehTexto(c.hash, 60) && ehTexto(c.v, 500), 400, 'Pedido inválido.');
    await env.DB.batch([env.DB.prepare('DELETE FROM convites'), env.DB.prepare('INSERT INTO convites (hash, v, ate) VALUES (?, ?, ?)').bind(c.hash, c.v, agora + 6e5)]); return {};
  },
  'GET /aparelhos': async (env, c, agora, s) => ({ aparelhos: (await env.DB.prepare('SELECT s.id, s.nome, s.criada, s.vista, s.endereco IS NOT NULL AS avisa, c.embrulho IS NOT NULL AS guarda FROM sessoes s LEFT JOIN chaves c ON c.id = s.chave ORDER BY s.criada').all()).results.map(a => ({ ...a, avisa: !!a.avisa, guarda: !!a.guarda, este: a.id === s.id })) }),
  'POST /aparelho/remover': async (env, c) => {
    exigir(ehTexto(c.id, 40), 400, 'Pedido inválido.');
    const a = await env.DB.prepare('DELETE FROM sessoes WHERE id = ? RETURNING chave').bind(c.id).first();
    // "sair" mantém a chave de acesso; "remover" também a invalida, se nenhum outro aparelho a usa.
    if (a && c.invalidar) await env.DB.prepare('DELETE FROM chaves WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM sessoes WHERE chave = ?1)').bind(a.chave).run();
    return {};
  },
  'POST /inscrever': async (env, c, agora, s) => {
    if (c.endereco != null) { let u; try { u = new URL(c.endereco); } catch { /* cai no erro abaixo */ } exigir(u && u.protocol === 'https:' && c.endereco.length < 1000 && servico(u.hostname), 400, 'Serviço de avisos não reconhecido.'); }
    await env.DB.prepare('UPDATE sessoes SET endereco = ? WHERE hash = ?').bind(c.endereco ?? null, s.hash).run(); return {};
  },
  'POST /avisos': async (env, c, agora) => {
    exigir(Array.isArray(c.quando) && c.quando.length <= 300 && c.quando.every(Number.isSafeInteger), 400, 'Pedido inválido.');
    await env.DB.batch([env.DB.prepare('DELETE FROM avisos WHERE quando > ?').bind(agora), env.DB.prepare('INSERT OR IGNORE INTO avisos (quando) SELECT value FROM json_each(?1) WHERE value > ?2').bind(JSON.stringify(c.quando), agora)]); return {};
  },
  'POST /apagar-tudo': async env => { await apagarTudo(env); return {}; },
};
// Só os serviços de avisos dos navegadores: o servidor não pode ser usado para chamar outros endereços.
export const servico = h => h === 'fcm.googleapis.com' || ['.push.apple.com', '.push.services.mozilla.com', '.notify.windows.com'].some(f => h.endsWith(f));

async function sessaoDe(env, req, agora) {
  const t = (req.headers.get('Authorization') || '').replace(/^Bearer /, ''); exigir(ehTexto(t, 100), 401, 'Entre de novo para sincronizar.');
  const s = await env.DB.prepare('SELECT * FROM sessoes WHERE hash = ?').bind(await sha(t)).first();
  exigir(s && agora - s.vista < SESSAO, 401, 'Entre de novo para sincronizar.');
  if (agora - s.vista > 36e5) await env.DB.prepare('UPDATE sessoes SET vista = ? WHERE hash = ?').bind(agora, s.hash).run();
  return s;
}

/** Aviso sem conteúdo: nem o serviço de avisos do navegador fica sabendo do que se trata. */
async function assinarVapid(env, origem, agora) {
  const p = o => b64(enc.encode(JSON.stringify(o))), corpo = `${p({ typ: 'JWT', alg: 'ES256' })}.${p({ aud: origem, exp: Math.floor(agora / 1000) + 43200, sub: env.ORIGEM + '/meu-tempo/' })}`;
  const k = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVADA), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${corpo}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(corpo)))}, k=${env.VAPID_PUBLICA}`;
}
export async function dispararAvisos(env, agora, buscar = fetch) {
  const v = (await env.DB.prepare('DELETE FROM avisos WHERE quando <= ? RETURNING quando').bind(agora).all()).results;
  // Atraso maior que 10 minutos já não ajuda: descarta.
  if (!v.some(a => agora - a.quando < 6e5)) return 0;
  const l = (await env.DB.prepare('SELECT hash, endereco FROM sessoes WHERE endereco IS NOT NULL AND vista > ?').bind(agora - SESSAO).all()).results, assinaturas = {};
  await Promise.all(l.map(async s => {
    const o = new URL(s.endereco).origin, r = await buscar(s.endereco, { method: 'POST', headers: { Authorization: await (assinaturas[o] ??= assinarVapid(env, o, agora)), TTL: '600', Urgency: 'high' } }).catch(() => null);
    if (r && (r.status === 404 || r.status === 410)) await env.DB.prepare('UPDATE sessoes SET endereco = NULL WHERE hash = ?').bind(s.hash).run();
  }));
  return l.length;
}

export default {
  async fetch(req, env) {
    const cab = { 'Access-Control-Allow-Origin': env.ORIGEM, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    const dar = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cab, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab });
    try {
      exigir(req.headers.get('Origin') === env.ORIGEM, 403, 'Origem não autorizada.');
      const rota = `${req.method} ${new URL(req.url).pathname}`, agora = Date.now(), f = Object.hasOwn(publicas, rota) ? publicas[rota] : null, g = Object.hasOwn(privadas, rota) ? privadas[rota] : null; exigir(f || g, 404, 'Não encontrado.');
      const s = g && await sessaoDe(env, req, agora); let c = {};
      if (req.method === 'POST') { const t = await req.text(); exigir(t.length < (g ? 1.5e6 : 2e4), 413, 'Pedido grande demais.'); try { c = JSON.parse(t || '{}'); } catch { throw new Erro(400, 'Pedido inválido.'); } exigir(c && typeof c === 'object', 400, 'Pedido inválido.'); }
      return dar(await (f || g)(env, c, agora, s));
    } catch (e) {
      if (e instanceof Erro) return dar({ erro: e.message }, e.status);
      console.error(e.message); return dar({ erro: 'O servidor falhou. Seus dados continuam no aparelho.' }, 500);
    }
  },
  async scheduled(ev, env) {
    const agora = Date.now(); await dispararAvisos(env, agora);
    // O relógio do servidor passa uma vez por minuto; espera aqui o segundo certo dos próximos avisos.
    for (const a of (await env.DB.prepare('SELECT quando FROM avisos WHERE quando <= ? ORDER BY quando').bind(agora + 6e4).all()).results) {
      await new Promise(ok => setTimeout(ok, Math.max(0, a.quando - Date.now()) + 50)); await dispararAvisos(env, Date.now());
    }
    if (new Date(agora).getUTCMinutes() === 0) await env.DB.batch(['usados', 'convites'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE ate < ?`).bind(agora)));
  },
};
