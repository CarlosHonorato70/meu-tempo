"""Fotos da sincronia (claro e escuro) e entrada pelo link do computador."""
from playwright.sync_api import sync_playwright
from apoio_nuvem import *
n = Nuvem(); S = RAIZ / 'testes/capturas'
try:
  with sync_playwright() as pw:
    nav = pw.chromium.launch(channel='chromium'); a = aparelho(nav, n, 'computador', exemplo()); f = lambda p, nome: p.locator('#sincronia').screenshot(path=S / f'nuvem-{nome}.png')
    a.goto(n.app + '#entrada=' + CODIGO); a.reload(); expect(a.get_by_label('Código de entrada')).to_have_value(CODIGO); assert '#' not in a.url; f(a, 'primeiro'); a.get_by_role('button', name='Continuar').click(); a.get_by_role('button', name='Criar chave').click(); emdia(a)
    b = aparelho(nav, n, 'iphone', exemplo('escuro'), permissions=['notifications'], service_workers='allow'); ajustes(b); f(b, 'desligada'); b.get_by_role('button', name='Ligar a sincronia').click(); b.get_by_role('button', name='Tenho um código').wait_for(); f(b, 'escolha'); b.get_by_role('button', name='Cancelar').click(); convidar(a, b); f(a, 'convite')
    b.evaluate("navigator.serviceWorker.ready.then(() => 1)"); b.evaluate("PushManager.prototype.subscribe = async o => ({ endpoint: 'https://fcm.googleapis.com/x', options: o }); 1"); b.get_by_label('Avisar neste aparelho').click(); expect(b.get_by_label('Mostrar o nome')).to_be_visible(); emdia(b); b.locator('#sincronia .copias button').first.click(); f(b, 'ligada')
    for p in (a, b):
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), 'sobra para o lado'; m = p.evaluate("[...document.querySelectorAll('#sincronia button')].filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.textContent)"); assert not m, m
    nav.close(); print('fotos OK')
finally: n.fechar()
