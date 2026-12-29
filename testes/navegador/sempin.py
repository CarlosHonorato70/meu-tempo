"""Computador sem PIN, digital ou rosto (o caso do dono): liga com um botão, convida o celular, perde tudo e recomeça."""
from playwright.sync_api import sync_playwright
from apoio_nuvem import *
n = Nuvem()
try:
  with sync_playwright() as pw:
    nav = pw.chromium.launch(); c = nav.new_context(**TELAS['computador'], locale='pt-BR', service_workers='block'); c.add_init_script("PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => false; navigator.credentials.create = () => { throw new Error('não era para pedir chave') }")
    a = c.new_page(); a.set_default_timeout(6000); a.erros = []; a.on('pageerror', lambda e: a.erros.append(str(e))); a.goto(n.app + 'icon.svg'); a.evaluate("v => localStorage.setItem('meutempo-v2', v)", json.dumps(exemplo())); a.goto(n.app + '#entrada=' + CODIGO); b = lambda p, x: p.get_by_role('button', name=x, exact=True).click()
    b(a, 'Continuar'); expect(a.get_by_role('button', name='Criar chave de acesso')).to_have_count(0); a.locator('#sincronia').screenshot(path=RAIZ / 'testes/capturas/nuvem-sempin.png'); b(a, 'Ligar este aparelho'); emdia(a); t = titulos(a); assert len(t) == 9
    i = aparelho(nav, n, 'iphone'); convidar(a, i); assert titulos(i) == t; nova(i, 'Do celular'); agora(i); agora(a); assert 'Do celular' in titulos(a); assert n.sql('SELECT COUNT(*) FROM chaves') == [(1,)]
    # sair com outro ligado e voltar por código, ainda sem chave
    b(a, 'Sair neste aparelho'); b(a, 'Sair'); b(i, 'Ligar outro aparelho'); cod = i.locator('.codigo').inner_text(); b(a, 'Ligar a sincronia'); expect(a.get_by_role('button', name='Entrar com a chave de acesso')).to_have_count(0); b(a, 'Tenho um código'); a.get_by_label('Código do outro').fill(cod); b(a, 'Continuar'); b(a, 'Ligar este aparelho'); emdia(a)
    # perdeu a ligação e todos os outros aparelhos: recomeça com o código de entrada, sem perder o que está aqui
    a.evaluate("new Promise(ok => { const p = indexedDB.open('meutempo-nuvem', 1); p.onsuccess = () => { const x = p.result.transaction('geral', 'readwrite'); x.objectStore('geral').clear(); x.oncomplete = () => { p.result.close(); ok() } } })"); a.reload(); a.wait_for_selector('main'); ajustes(a); t = titulos(a)
    b(a, 'Ligar a sincronia'); b(a, 'Perdi os outros aparelhos'); a.get_by_label('Código de entrada').fill(CODIGO); b(a, 'Apagar a nuvem e recomeçar'); b(a, 'Continuar'); b(a, 'Ligar este aparelho'); emdia(a); assert titulos(a) == t and not a.erros, a.erros
    nav.close(); print('sem PIN OK')
finally: n.fechar()
