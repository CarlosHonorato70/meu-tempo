"""Passagem dos dados antigos, vizinho, duas janelas, dados ruins, armazenamento cheio, backup e desfazer."""
from playwright.sync_api import sync_playwright, expect
from apoio import *
V1 = dict(v=1, capacity=360, pomo=False, backup=0, timer=dict(taskId='a', start=ms(0, 10)), tasks=[dict(id='a', title='Relatório <img src=x onerror=alert(1)>', project='Clínica', prio=1, due=dia(1), est=45, done=False), dict(id='b', title='Conta', project='', prio=2, due='', est=30, done=True)],
    blocks=[dict(id='k', taskId='a', date=dia(0), start=540, dur=45)], logs=[dict(id='l', taskId='b', start=ms(-1, 9), end=ms(-1, 9.75))])
LS = 'k => localStorage.getItem(k)'
with sync_playwright() as pw:
    s, url = iniciar(); n = pw.chromium.launch(); raiz = url.replace('/meu-tempo/', '/minha-central/')
    p = pagina(n, url, 'iphone', V1, 'meutempo-v1'); c = p.context
    v = c.new_page(); v.goto(raiz); v.evaluate("() => { localStorage.setItem('minha-central', 'intocado'); localStorage.setItem('central-x', '1'); return caches.open('minha-central-v3').then(() => 1) }")
    e = estado(p); assert (len(e['tarefas']), len(e['blocos']), len(e['registros'])) == (2, 1, 1) and e['ativo']['tarefa'] == 'a' and e['ajustes']['capacidade'] == 360
    assert json.loads(p.evaluate(LS, 'meutempo-v1')) == V1, 'a cópia antiga não pode mudar'; expect(p.locator('.aviso')).to_contain_text('Seus dados vieram'); expect(p.locator('.barra-foco')).to_contain_text('40:0')
    p.reload(); p.wait_for_selector('main'); assert len(estado(p)['tarefas']) == 2, 'não migra duas vezes'
    # app antigo gravou depois
    W = json.loads(json.dumps(V1)); W['tasks'].append(dict(id='c', title='Tardia', project='', prio=2, due='', est=30, done=False)); p.evaluate("t => localStorage.setItem('meutempo-v1', t)", json.dumps(W)); p.reload(); p.get_by_role('button', name='Trazer para cá').click(); assert [t['id'] for t in estado(p)['tarefas']] == ['a', 'b', 'c']; assert p.get_by_role('button', name='Trazer para cá').count() == 0
    # duas janelas: nenhuma apaga a outra
    q = c.new_page(); q.clock.install(time=AGORA); q.goto(url); q.wait_for_selector('main')
    for w, t in ((p, 'da janela 1'), (q, 'da janela 2'), (p, 'de novo na 1')): w.keyboard.press('n'); w.locator('dialog input').fill(t); w.locator('dialog input').press('Enter'); expect(w.locator('dialog')).to_have_count(0)
    assert [t['titulo'] for t in estado(p)['tarefas']][3:] == ['da janela 1', 'da janela 2', 'de novo na 1']; q.close()
    # excluir e desfazer
    p.locator('.menu button', has_text='Tarefas').click(); p.locator('.cartao-meio', has_text='Tardia').click(); p.get_by_role('button', name='Excluir', exact=True).click(); assert p.locator('.cartao', has_text='Tardia').count() == 0; p.get_by_role('button', name='Desfazer').click(); expect(p.locator('.cartao', has_text='Tardia')).to_have_count(1)
    # backup: baixar, estragar, restaurar, desfazer; e o formato antigo
    p.locator('.engrenagem').click()
    with p.expect_download() as dl: p.get_by_role('button', name='Baixar backup').click()
    arq = dl.value.path(); antes = estado(p); f = lambda nome, t: dict(name=nome, mimeType='application/json', buffer=t if isinstance(t, bytes) else t.encode()); inp = p.locator('input[type=file]')
    inp.set_input_files(f('foto.json', '{"x":1}')); expect(p.locator('.aviso')).to_contain_text('não é um backup'); assert estado(p)['tarefas'] == antes['tarefas']
    inp.set_input_files(f('velho.json', json.dumps(V1))); expect(p.get_by_role('alertdialog')).to_contain_text('2 tarefas'); p.get_by_role('button', name='Restaurar', exact=True).first.click(); assert len(estado(p)['tarefas']) == 2
    inp.set_input_files(f('novo.json', open(arq, 'rb').read())); p.get_by_role('button', name='Restaurar', exact=True).first.click(); assert [t['titulo'] for t in estado(p)['tarefas']] == [t['titulo'] for t in antes['tarefas']]
    p.get_by_role('button', name='Desfazer').click(); assert len(estado(p)['tarefas']) == 2
    # apagar a cópia antiga só com confirmação
    p.get_by_role('button', name='Já conferi').click(); assert p.evaluate(LS, 'meutempo-v1'); p.get_by_role('button', name='Sim, apagar').click(); assert p.evaluate(LS, 'meutempo-v1') is None
    assert p.evaluate(LS, 'minha-central') == 'intocado' and p.evaluate(LS, 'central-x') == '1' and 'minha-central-v3' in p.evaluate('caches.keys()'); assert not p.erros, p.erros
    # dados ilegíveis: não grava por cima
    for chave, lixo in (('meutempo-v2', '{"v":2,"tare'), ('meutempo-v1', '{"v":1,"tasks":[{}]')):
        x = pagina(n, url, 'iphone', None); x.evaluate('([k, v]) => { localStorage.clear(); localStorage.setItem(k, v) }', [chave, lixo]); x.reload(); expect(x.locator('.trava')).to_be_visible(); x.keyboard.press('n'); x.locator('dialog input').fill('teste'); x.locator('dialog input').press('Enter'); assert x.evaluate(LS, chave) == lixo; assert chave == 'meutempo-v2' or x.evaluate(LS, 'meutempo-v2') is None; x.context.close()
    # armazenamento cheio: avisa e mantém o que estava salvo
    x = pagina(n, url, 'iphone', exemplo()); x.keyboard.press('n'); x.locator('dialog input').fill('Cabe'); x.locator('dialog input').press('Enter'); expect(x.locator('dialog')).to_have_count(0); x.evaluate("() => { let t = 'x'.repeat(1 << 20); for (;;) { try { localStorage.setItem('vizinho' + Math.random(), t) } catch { if (t.length < 2) break; t = t.slice(0, t.length >> 1) } } }"); a = x.evaluate(LS, 'meutempo-v2'); x.keyboard.press('n'); x.locator('dialog input').fill('Tarefa que não cabe'); x.locator('dialog input').press('Enter'); expect(x.locator('.aviso')).to_contain_text('espaço do navegador acabou'); assert x.evaluate(LS, 'meutempo-v2') == a
    n.close(); print('dados OK')
