"""Troca do app antigo pelo novo com o service worker real, uso sem internet, atualização e só teclado."""
import pathlib, http.server
from playwright.sync_api import sync_playwright, expect
from apoio import *
import servidor
ANTIGO = {'sw.js': "self.addEventListener('install',e=>e.waitUntil(caches.open('meu-tempo-v1').then(c=>c.addAll(['./'])).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{const c=r.clone();e.waitUntil(caches.open('meu-tempo-v1').then(k=>k.put(e.request,c)));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});", '': "<title>antigo</title><p>antigo</p><script>navigator.serviceWorker.register('sw.js')</script>"}
fase = {'v': 'antigo'}; orig = servidor.S.do_GET
def get(self):
    r = self.path.replace('/meu-tempo/', '', 1).split('?')[0]; t = None
    if fase['v'] == 'antigo' and r in ANTIGO: t = ANTIGO[r]
    if fase['v'] == 'proxima' and r == 'sw.js': t = (servidor.R / 'sw.js').read_text('utf8').replace("VERSAO = '", "VERSAO = 'x")
    if t is None: return orig(self)
    self.send_response(200); self.send_header('Content-Type', 'text/javascript' if r else 'text/html'); self.end_headers(); self.wfile.write(t.encode())
servidor.S.do_GET = get
def ate(js):
    for _ in range(80):
        try:
            if p.evaluate(js): return
        except Exception: pass
        p.wait_for_timeout(100)
    raise Exception('esperei e não aconteceu: ' + js)
with sync_playwright() as pw:
    s, url = iniciar(); n = pw.chromium.launch(); c = n.new_context(viewport={'width': 1440, 'height': 900}, locale='pt-BR'); p = c.new_page(); p.set_default_timeout(8000); erros = []; p.on('pageerror', lambda e: erros.append(str(e))); p.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
    p.goto(url); p.evaluate('navigator.serviceWorker.ready.then(() => 1)'); p.evaluate("caches.open('minha-central-v3').then(() => 1)"); p.evaluate("t => localStorage.setItem('meutempo-v1', t)", json.dumps(dict(v=1, tasks=[dict(id='a', title='Antiga', project='', prio=2, due='', est=30, done=False)], blocks=[], logs=[])))
    fase['v'] = 'novo'; p.reload(); p.wait_for_selector('.menu'); ate("caches.keys().then(k => k.some(x => x.startsWith('meu-tempo-2-')) && !k.includes('meu-tempo-v1'))"); assert 'minha-central-v3' in p.evaluate('caches.keys()'); assert len(estado(p)['tarefas']) == 1
    c.set_offline(True); s.shutdown(); s.server_close()
    p.reload(); p.wait_for_selector('.menu'); assert p.evaluate("document.fonts.load('16px \"Atkinson Next\"').then(f => f.length)") > 0
    # Só teclado, sem internet
    k = p.keyboard; foco = lambda: p.evaluate("document.activeElement.dataset.bloco || document.activeElement.ariaLabel || document.activeElement.textContent.slice(0, 40)")
    k.press('n'); k.type('Escrever amanhã 9h 45min #livro'); k.press('Enter'); expect(p.locator('dialog')).to_have_count(0); k.press('h'); k.press('ArrowRight'); expect(p.locator('.bloco')).to_have_count(1)
    for _ in range(60):
        k.press('Tab')
        if p.evaluate('!!document.activeElement.dataset.bloco'): break
    else: raise Exception('não cheguei ao bloco com Tab')
    k.press('ArrowDown'); k.press('ArrowDown'); k.press('Shift+ArrowDown'); b = estado(p)['blocos'][0]; assert (b['inicio'], b['dur']) == (570, 60), b; assert p.evaluate('!!document.activeElement.dataset.bloco')
    k.press('Shift+ArrowRight'); d1 = estado(p)['blocos'][0]['dia']; assert d1 != b['dia']; k.press('Control+z'); assert estado(p)['blocos'][0]['dia'] == b['dia']
    k.press('4'); expect(p.locator('h1')).to_contain_text('Semana'); k.press('1'); expect(p.locator('.bloco')).to_have_count(1); p.locator('.bloco').focus(); k.press('Enter'); expect(p.locator('dialog')).to_be_visible(); assert p.evaluate("document.querySelector('dialog').contains(document.activeElement)"); k.press('Escape'); expect(p.locator('dialog')).to_have_count(0); ate('!!document.activeElement.dataset.bloco')
    k.press('c'); assert [t for t in estado(p)['tarefas'] if t['feitaEm']], 'C não concluiu; foco em: ' + foco()
    k.press('c'); k.press('?'); expect(p.locator('dialog')).to_contain_text('Atalhos'); k.press('Escape'); expect(p.locator('dialog')).to_have_count(0); k.press('/'); assert 'Buscar' in foco(), 'busca sem foco: ' + foco(); k.type('antiga'); expect(p.locator('.lado .cartao')).to_have_count(1); k.press('Tab'); k.press('Tab'); k.press('Tab'); k.press('Tab'); assert 'foco em Antiga' in foco(), foco(); k.press('Enter'); expect(p.locator('.foco-estado')).to_have_text('Em foco'); p.locator('body').evaluate('() => document.activeElement.blur()'); k.press(' '); expect(p.locator('.foco-estado')).to_have_text('Em espera')
    assert not [e for e in erros if 'ERR_' not in e and 'Failed to' not in e], erros
    # Versão nova: só entra com o toque em "Atualizar", e os dados ficam
    antes = estado(p); servidor.http.server.ThreadingHTTPServer.allow_reuse_address = True; s, u2 = iniciar(int(url.split(':')[2].split('/')[0])); fase['v'] = 'proxima'; c.set_offline(False); p.reload(); p.get_by_role('button', name='Atualizar agora').click(timeout=15000); ate("caches.keys().then(k => k.filter(x => x.startsWith('meu-tempo-')).length === 1 && k.some(x => x.includes('-x')))"); p.wait_for_selector('.menu'); assert estado(p)['tarefas'] == antes['tarefas']
    n.close(); print('sem internet, atualização e teclado OK')
