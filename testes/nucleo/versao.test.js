import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { cabecalho, atual, arquivos } from '../../ferramentas/versao.js';
import { ENDERECO } from '../../js/app/nuvem-endereco.js';
const ler = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
test('sw.js está em dia com os arquivos (rode: npm run versao)', () => assert.ok(atual().includes(cabecalho())));
test('nada apaga em massa os dados do navegador nem chama endereços de fora', () => {
  for (const f of ['sw.js', 'index.html', ...arquivos().filter(x => x.endsWith('.js') && !x.includes('externo'))]) { const t = ler(f); assert.ok(!/localStorage\.clear|sessionStorage\.clear|deleteDatabase/.test(t), f); const fora = [...t.matchAll(/https?:\/\/(?!www\.w3\.org)[^\s'";]*/g)].map(m => m[0]); assert.deepEqual(fora, ENDERECO && ['index.html', 'js/app/nuvem-endereco.js'].includes(f) ? [ENDERECO] : [], f); }
  assert.ok(!ENDERECO || /connect-src 'self' /.test(ler('index.html')));
});
