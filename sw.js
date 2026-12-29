// Guarda o app para funcionar sem internet. Não toca nos dados nem nos arquivos de outros apps.
const VERSAO = '543f46462477';
const ARQUIVOS = ["./","./CREDITOS.md","./css/agenda.css","./css/base.css","./css/telas.css","./fontes/atkinson-next.woff2","./icon.svg","./icones/apple-180.png","./icones/icone-192.png","./icones/icone-512.png","./icones/mascara-512.png","./index.html","./js/app/acoes.js","./js/app/aparelho.js","./js/app/arrastar.js","./js/app/atalhos.js","./js/app/chave.js","./js/app/cifra.js","./js/app/copias.js","./js/app/loja.js","./js/app/nav.js","./js/app/nuvem-banco.js","./js/app/nuvem-endereco.js","./js/app/nuvem.js","./js/externo/preact-htm.js","./js/nucleo/avisos.js","./js/nucleo/backup.js","./js/nucleo/blocos.js","./js/nucleo/cronometro.js","./js/nucleo/csv.js","./js/nucleo/datas.js","./js/nucleo/dia.js","./js/nucleo/estado.js","./js/nucleo/frase.js","./js/nucleo/juncao.js","./js/nucleo/migracao.js","./js/nucleo/relatorio.js","./js/nucleo/repeticao.js","./js/nucleo/tarefas.js","./js/principal.js","./js/telas/agenda.js","./js/telas/ajustes.js","./js/telas/cartao.js","./js/telas/foco.js","./js/telas/folhas.js","./js/telas/hoje.js","./js/telas/nuvem.js","./js/telas/relatorios.js","./js/telas/ritual.js","./js/telas/semana.js","./js/telas/tarefas.js","./js/telas/ui.js","./js/tema.js","./manifest.webmanifest"];
const CAIXA = 'meu-tempo-2-' + VERSAO;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CAIXA);
  await c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })));
  // Vindo do app antigo, assume logo. Entre versões novas, espera a pessoa tocar em "Atualizar".
  if (await caches.has('meu-tempo-v1')) await self.skipWaiting();
})()));
self.addEventListener('message', e => { if (e.data === 'usar') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('meu-tempo-') && k !== CAIXA) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CAIXA), achado = await c.match(e.request.mode === 'navigate' && !/\.\w+$/.test(u.pathname) ? './' : e.request, { ignoreSearch: true });
    return achado || fetch(e.request);
  })());
});

// Lembrete com o app fechado. O aviso chega vazio; o texto sai do que este aparelho já sabe.
const lembretes = () => new Promise(ok => {
  const p = indexedDB.open('meutempo-nuvem', 1);
  p.onupgradeneeded = () => { p.result.createObjectStore('sombra', { keyPath: 'k' }); p.result.createObjectStore('geral'); };
  p.onerror = () => ok(null);
  p.onsuccess = () => { try { const r = p.result.transaction('geral').objectStore('geral').get('lembretes'); r.onsuccess = () => { p.result.close(); ok(r.result); }; r.onerror = () => ok(null); } catch { ok(null); } };
});
self.addEventListener('push', e => e.waitUntil((async () => {
  const d = await lembretes(), agora = Date.now(), a = (d?.lista || []).filter(x => x.quando < agora + 6e4 && x.quando > agora - 9e5).sort((x, y) => Math.abs(x.quando - agora) - Math.abs(y.quando - agora))[0];
  const titulo = !a ? 'Meu Tempo' : a.tipo === 'foco' ? 'Tempo de foco cumprido' : a.tipo === 'pausa' ? 'A pausa acabou' : a.antes ? `Um bloco começa em ${a.antes} min` : 'Hora de começar um bloco';
  await self.registration.showNotification(titulo, { body: a && d.nomes ? a.nome : 'Toque para abrir o Meu Tempo.', icon: 'icones/icone-192.png', tag: 'meu-tempo-' + (a ? a.quando : 'geral'), lang: 'pt-BR' });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => {
  const j = (await self.clients.matchAll({ type: 'window' })).find(c => c.url.startsWith(self.registration.scope));
  return j ? j.focus() : self.clients.openWindow('./');
})()); });
