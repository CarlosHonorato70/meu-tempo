// Monta a lista de arquivos do sw.js e a versão, a partir do conteúdo. Rode: npm run versao
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const raiz = new URL('../', import.meta.url), ler = f => readFileSync(new URL(f, raiz));
const pasta = d => readdirSync(new URL(d, raiz), { withFileTypes: true }).flatMap(x => (x.isDirectory() ? pasta(d + x.name + '/') : [d + x.name]));
export const arquivos = () => ['index.html', 'manifest.webmanifest', 'icon.svg', 'CREDITOS.md', ...pasta('css/'), ...pasta('fontes/').filter(f => f.endsWith('.woff2')), ...pasta('icones/'), ...pasta('js/')].sort();
export function versao() {
  const h = createHash('sha256');
  for (const f of arquivos()) { const b = ler(f); h.update(f).update(/\.(png|woff2)$/.test(f) ? b : b.toString('utf8').replace(/\r\n/g, '\n')); }
  return h.digest('hex').slice(0, 12);
}
export const cabecalho = () => `const VERSAO = '${versao()}';\nconst ARQUIVOS = ${JSON.stringify(['./', ...arquivos().map(f => './' + f)])};`;
export const atual = () => ler('sw.js').toString('utf8').replace(/\r\n/g, '\n');
if (process.argv[1]?.endsWith('versao.js')) {
  writeFileSync(new URL('sw.js', raiz), atual().replace(/const VERSAO = .*\nconst ARQUIVOS = .*;/, cabecalho())); console.log('sw.js:', versao());
}
