"""Aparelho cuja chave de acesso não guarda a chave dos dados (sem PRF): sair e voltar nunca deixa a nuvem trancada."""
from playwright.sync_api import sync_playwright
from apoio_nuvem import *
n = Nuvem()
try:
  with sync_playwright() as pw:
    nav = pw.chromium.launch(); a = aparelho(nav, n, 'iphone', exemplo(), prf=False); t = titulos(a); b = lambda p, x: p.get_by_role('button', name=x, exact=True).click(); comecar(a); assert n.sql('SELECT embrulho FROM chaves') == [(None,)]
    # único aparelho: sair avisa e apaga a cópia, e dá para começar de novo
    b(a, 'Sair neste aparelho'); expect(a.get_by_role('alertdialog')).to_contain_text('único aparelho'); b(a, 'Sair e apagar da nuvem'); expect(a.get_by_role('button', name='Ligar a sincronia')).to_be_visible(); assert titulos(a) == t and n.sql('SELECT COUNT(*) FROM itens') == [(0,)]; comecar(a)
    # com outro aparelho ligado: sai sem apagar e volta por código
    c = aparelho(nav, n, 'computador'); convidar(a, c); b(a, 'Sair neste aparelho'); expect(a.get_by_role('alertdialog')).to_contain_text('código de outro aparelho'); b(a, 'Sair'); expect(a.get_by_role('button', name='Ligar a sincronia')).to_be_visible(); assert n.sql('SELECT COUNT(*) FROM itens')[0][0] > 40; convidar(c, a); assert titulos(a) == titulos(c) == t
    # o navegador apagou a ligação: com outro aparelho, código; sem nenhum, apagar e recomeçar
    a.evaluate("new Promise(ok => { const p = indexedDB.open('meutempo-nuvem', 1); p.onsuccess = () => { const x = p.result.transaction('geral', 'readwrite'); x.objectStore('geral').clear(); x.oncomplete = () => { p.result.close(); ok() } } })"); a.reload(); a.wait_for_selector('main'); ajustes(a)
    b(a, 'Ligar a sincronia'); b(a, 'Entrar com a chave de acesso'); expect(a.get_by_role('alert')).to_contain_text('não consegue abrir'); expect(a.get_by_role('button', name='Tenho um código')).to_be_visible(); b(a, 'Apagar a nuvem e recomeçar'); expect(a.get_by_label('Código de entrada')).to_be_visible(); assert titulos(a) == t and n.sql('SELECT COUNT(*) FROM itens') == [(0,)]
    assert len(a.cdp.send('WebAuthn.getCredentials', {'authenticatorId': a.aut})['credentials']) == 3; a.cdp.send('WebAuthn.clearCredentials', {'authenticatorId': a.aut})  # o autenticador virtual só guarda 3
    a.get_by_label('Código de entrada').fill(CODIGO); b(a, 'Continuar'); b(a, 'Criar chave de acesso'); emdia(a); assert titulos(a) == t; ruins = [e for p in (a, c) for e in p.erros if 'Failed to load resource' not in e]; assert not ruins, ruins
    nav.close(); print('sem PRF OK')
finally: n.fechar()
