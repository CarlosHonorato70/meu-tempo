"""Dois aparelhos: ligar, convidar, editar sem internet nos dois, nada legível no banco, perder dados, remover, sair, apagar."""
from playwright.sync_api import sync_playwright
from apoio_nuvem import *
n = Nuvem()
try:
  with sync_playwright() as pw:
    nav = pw.chromium.launch(); a = aparelho(nav, n, 'computador', exemplo())
    ajustes(a); a.get_by_role('button', name='Ligar a sincronia').click(); a.get_by_label('Código de entrada').fill('codigo-errado-000'); a.get_by_role('button', name='Continuar').click(); expect(a.locator('.aviso')).to_contain_text('não confere'); assert not a.cdp.send('WebAuthn.getCredentials', {'authenticatorId': a.aut})['credentials'], 'código errado não cria chave'
    a.get_by_role('button', name='Cancelar').click(); comecar(a); assert n.sql('SELECT COUNT(*) FROM itens')[0][0] > 40; assert n.sql('SELECT embrulho IS NOT NULL FROM chaves') == [(1,)]
    # segundo aparelho, já com dados dele
    b = aparelho(nav, n, 'iphone', dict(exemplo(), projetos=[dict(id='x9', nome='clinica', cor=3, arquivado=False)], tarefas=[dict(exemplo()['tarefas'][3], id='zz', titulo='Só do celular', projeto='x9')], blocos=[], registros=[]), prf=False)
    cod = convidar(a, b); agora(a); assert titulos(a) == titulos(b) and 'Só do celular' in titulos(a) and len(titulos(a)) == 10; assert sum(p['nome'].lower().startswith('cl') for p in estado(a)['projetos']) == 1
    # o código não serve de novo
    c = aparelho(nav, n, 'android'); ajustes(c); c.get_by_role('button', name='Ligar a sincronia').click(); c.get_by_role('button', name='Tenho um código').click(); c.get_by_label('Código do outro').fill(cod); c.get_by_role('button', name='Continuar').click(); expect(c.locator('.aviso')).to_contain_text('já usado')
    # sem internet nos dois lados
    for p in (a, b): p.context.set_offline(True)
    nova(a, 'Feita no avião'); nova(b, 'Feita no metrô'); b.locator('.menu button', has_text='Tarefas').click(); b.locator('.cartao-meio', has_text='Pagar contas').click(); b.get_by_role('button', name='Excluir', exact=True).click(); expect(a.locator('.estado-nuvem')).to_contain_text('Sem conexão', timeout=8000)
    for p in (a, b): p.context.set_offline(False)
    agora(b); agora(a); agora(b); assert titulos(a) == titulos(b), (titulos(a), titulos(b)); t = titulos(a); assert 'Feita no avião' in t and 'Feita no metrô' in t and 'Pagar contas' not in t
    # sozinho, sem apertar botão; e desfazer aqui não desfaz o que veio de lá
    nova(a, 'Vai sozinha'); a.wait_for_timeout(4500); b.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); ate(b, 'Vai sozinha')
    b.locator('.menu button', has_text='Tarefas').click(); b.locator('.cartao-meio', has_text='Capítulo 3').click(); b.get_by_role('button', name='Excluir', exact=True).click(); nova(a, 'Chegou no meio'); a.wait_for_timeout(3500); b.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); ate(b, 'Chegou no meio')
    b.keyboard.press('Control+z'); b.wait_for_timeout(200); t = titulos(b); assert 'Capítulo 3' in t and 'Chegou no meio' in t, t
    # cronômetro começa em um e para no outro
    agora(b); agora(a); a.evaluate("document.activeElement?.blur()"); a.locator('.menu button', has_text='Tarefas').click(); a.get_by_role('button', name='Começar foco em Capítulo 3').first.click(); agora(a); agora(b); expect(b.locator('.barra-foco')).to_be_visible(); r = len(estado(b)['registros'])
    b.wait_for_timeout(1200); b.locator('.barra-foco').get_by_role('button', name='Parar').click(); agora(b); agora(a); assert estado(a)['ativo'] is None and len(estado(a)['registros']) == r + 1, len(estado(a)['registros'])
    # nada legível no servidor
    b1 = b''.join(p.read_bytes() for p in n.banco().parent.glob('*')); 
    for s in ('Clínica', 'Relatório', 'avião', 'Só do celular', 'tarefas:', 'titulo', CODIGO, cod.replace(' ', '')): assert s.encode() not in b1, s
    # os dados do navegador somem, a ligação fica: volta tudo da nuvem e nada é apagado
    antes = titulos(a); b.evaluate("localStorage.removeItem('meutempo-v2')"); b.reload(); b.wait_for_selector('main'); ate(b, 'avião'); agora(b); agora(a); assert titulos(a) == antes == titulos(b), (len(antes), titulos(b))
    # remover o celular: ele para, e os dados dele ficam
    a.reload(); a.wait_for_selector('main'); ajustes(a); a.get_by_role('button', name='Remover iPhone').or_(a.locator('button[aria-label^="Remover "]')).first.click(); a.get_by_role('button', name='Remover aparelho').click(); expect(a.locator('#sincronia .copias li')).to_have_count(1)
    ajustes(b); b.get_by_role('button', name='Sincronizar agora').click(); expect(b.locator('.estado-nuvem')).to_contain_text('Precisa entrar'); assert titulos(b) == antes
    # sair e voltar com a chave de acesso (ela guarda a chave mestra)
    a.get_by_role('button', name='Sair neste aparelho').click(); a.get_by_role('button', name='Sair', exact=True).click(); expect(a.get_by_role('button', name='Ligar a sincronia')).to_be_visible(); assert titulos(a) == antes; nova(a, 'Feita desligado')
    a.get_by_role('button', name='Ligar a sincronia').click(); a.get_by_role('button', name='Entrar com a chave').click(); emdia(a); assert titulos(a) == sorted(antes + ['Feita desligado'])
    # apagar tudo da nuvem
    a.get_by_role('button', name='Apagar tudo da nuvem').click(); a.get_by_role('button', name='Apagar da nuvem', exact=True).click(); expect(a.get_by_role('button', name='Ligar a sincronia')).to_be_visible(); assert n.sql('SELECT (SELECT COUNT(*) FROM itens) + (SELECT COUNT(*) FROM chaves) + (SELECT COUNT(*) FROM sessoes)') == [(0,)]; assert len(titulos(a)) == len(antes) + 1
    ruins = [e for p in (a, b, c) for e in p.erros if 'Failed to load resource' not in e]; assert not ruins, ruins
    nav.close(); print('nuvem OK')
finally: n.fechar()
