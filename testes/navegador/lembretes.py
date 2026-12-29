"""Lembrete: texto do aviso no service worker, relógio do servidor, e fim de foco que não atropela o outro aparelho."""
from playwright.sync_api import sync_playwright
from apoio_nuvem import *
import threading, http.server
n = Nuvem()
try:
  with sync_playwright() as pw:
    nav = pw.chromium.launch(channel='chromium'); a = aparelho(nav, n, 'android', exemplo(), service_workers='allow', permissions=['notifications']); a.evaluate("navigator.serviceWorker.ready.then(() => 1)"); a.reload(); a.wait_for_selector('main')
    # O Chromium de teste não tem serviço de avisos: o endereço é de mentira, o resto é o caminho real.
    a.evaluate("PushManager.prototype.subscribe = async o => { window.pedido = [o.userVisibleOnly, new Uint8Array(o.applicationServerKey).length]; return { endpoint: 'https://fcm.googleapis.com/fcm/send/teste', options: o } }; 1")
    comecar(a); assert n.sql('SELECT COUNT(*) FROM avisos') == [(0,)], 'sem lembrete ligado, nenhum horário sai'
    a.get_by_label('Avisar neste aparelho').click(); expect(a.get_by_label('Avisar neste aparelho')).to_be_checked(timeout=8000); assert a.evaluate('pedido') == [True, 65]; emdia(a); assert n.sql('SELECT endereco FROM sessoes')[0][0].startswith('https://fcm'); antes = n.sql('SELECT quando FROM avisos'); assert antes
    # foco com fim em segundos: o relógio do servidor tira o aviso da fila na hora
    e = estado(a); ini = int(time.time() * 1000); e['ativo'] = dict(tarefa='t5', modo='pomodoro', fase='foco', rodando=ini - 25 * 60000 + 9000, acumulado=0, alvo=25 * 60000, ciclo=1, acabou='foco', fimEm=0); e['rev'] += 1
    a.evaluate("t => { localStorage.setItem('meutempo-v2', t); dispatchEvent(new StorageEvent('storage', { key: 'meutempo-v2' })) }", json.dumps(e)); a.wait_for_timeout(500); agora(a); alvo = ini + 9000; assert (alvo,) in [(q,) for q, in n.sql('SELECT quando FROM avisos')] or any(abs(q - alvo) < 5 for q, in n.sql('SELECT quando FROM avisos')), n.sql('SELECT quando FROM avisos')
    t = threading.Thread(target=lambda: urllib.request.urlopen(n.url + '/__scheduled?cron=*+*+*+*+*', timeout=40).read()); t.start(); a.wait_for_timeout(max(0, alvo - time.time() * 1000 - 1500)); assert any(abs(q - alvo) < 5 for q, in n.sql('SELECT quando FROM avisos')), 'cedo demais'; a.wait_for_timeout(3500); assert not any(abs(q - alvo) < 5 for q, in n.sql('SELECT quando FROM avisos')), 'não saiu na hora'
    # o que aparece na tela, com e sem o nome
    c = a.cdp; regs = []; c.on('ServiceWorker.workerRegistrationUpdated', lambda ev: regs.extend(ev['registrations'])); c.send('ServiceWorker.enable'); a.wait_for_timeout(300); rid = regs[-1]['registrationId']; origem = n.app.replace('/meu-tempo/', '')
    def empurrar(): c.send('ServiceWorker.deliverPushMessage', dict(origin=origem, registrationId=rid, data='')); a.wait_for_timeout(500); return a.evaluate("navigator.serviceWorker.ready.then(r => r.getNotifications()).then(l => l.map(x => { const r = [x.title, x.body]; x.close(); return r }))")
    por_lista = lambda l, nomes: a.evaluate("([l, nomes]) => new Promise(ok => { const p = indexedDB.open('meutempo-nuvem', 1); p.onsuccess = () => { const t = p.result.transaction('geral', 'readwrite'); t.objectStore('geral').put({ lista: l, nomes }, 'lembretes'); t.oncomplete = () => { p.result.close(); ok() } } })", [l, nomes])
    m = lambda s: int(time.time() * 1000) + s * 1000
    por_lista([dict(quando=m(-2), tipo='bloco', nome='Relatório X', antes=5)], False); assert empurrar() == [['Um bloco começa em 5 min', 'Toque para abrir o Meu Tempo.']]
    por_lista([dict(quando=m(-2), tipo='foco', nome='Relatório X', antes=0)], True); assert empurrar() == [['Tempo de foco cumprido', 'Relatório X']]
    por_lista([dict(quando=m(9000), tipo='foco', nome='Relatório X', antes=0)], True); assert empurrar() == [['Meu Tempo', 'Toque para abrir o Meu Tempo.']]
    a.get_by_label('Avisar neste aparelho').click(); expect(a.get_by_label('Avisar neste aparelho')).not_to_be_checked(); assert n.sql('SELECT endereco FROM sessoes') == [(None,)]
    # parado no celular às X; o computador acorda depois do fim previsto e não inventa tempo
    b = aparelho(nav, n, 'computador'); convidar(a, b); f = lambda p, at, regs: (lambda e: (e.update(ativo=at, rev=e['rev'] + 1), e['registros'].extend(regs), p.evaluate("t => { localStorage.setItem('meutempo-v2', t); dispatchEvent(new StorageEvent('storage', { key: 'meutempo-v2' })) }", json.dumps(e))))(estado(p))
    ini = int(time.time() * 1000) - 25 * 60000 + 12000; at = dict(tarefa='t1', modo='pomodoro', fase='foco', rodando=ini, acumulado=0, alvo=25 * 60000, ciclo=1, acabou='foco', fimEm=0); f(a, at, []); a.wait_for_timeout(500); agora(a); agora(b); assert estado(b)['ativo']['rodando'] == ini
    b.evaluate("Object.defineProperty(document, 'hidden', { get: () => true, configurable: true })"); a.locator('.barra-foco').get_by_role('button', name='Parar').click(); agora(a); fim = [r for r in estado(a)['registros'] if r['inicio'] == ini]; assert len(fim) == 1 and fim[0]['fim'] < ini + 25 * 60000, fim
    b.wait_for_timeout(max(0, ini + 25 * 60000 - time.time() * 1000 + 3000)); assert estado(b)['ativo'] is None, estado(b)['ativo']; assert [r for r in estado(b)['registros'] if r['inicio'] == ini] == fim; agora(a); assert [r for r in estado(a)['registros'] if r['inicio'] == ini] == fim
    ruins = [e for p in (a, b) for e in p.erros if 'Failed to load resource' not in e]; assert not ruins, ruins
    nav.close(); print('lembretes OK')
finally: n.fechar()
