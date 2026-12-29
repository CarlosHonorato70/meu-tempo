"""Um dia completo: criar, planejar, focar, fechar o app no meio, reabrir, concluir, fechar o dia e conferir o relatório."""
import sys, datetime as d
from playwright.sync_api import sync_playwright, expect
from apoio import *
tela, motor = sys.argv[1], (sys.argv + ['chromium'])[2]
H = lambda h, m=0, s=0, dia=29: d.datetime(2026, 12, dia, h, m, s)
with sync_playwright() as pw:
    s, url = iniciar(); n = getattr(pw, motor).launch(); p = pagina(n, url, tela, None, agora=H(8)); c = p.context; largo = tela == 'computador'
    b = lambda nome, **k: p.get_by_role('button', name=nome, **k); aba = lambda x: p.locator('.menu button', has_text=x).click()
    # Criar
    aba('Tarefas'); e = p.locator('main .rapida input')
    for t in ['Relatório hoje 45min #clínica !alta', 'Responder e-mails hoje 30min', 'Laudo hoje 2h #clínica', 'Reunião 14h 1h', 'Ideia solta']: e.fill(t); e.press('Enter')
    st = estado(p); assert [t['titulo'] for t in st['tarefas']] == ['Relatório', 'Responder e-mails', 'Laudo', 'Reunião', 'Ideia solta'], st['tarefas']; assert len(st['projetos']) == 1 and len(st['blocos']) == 1
    # Planejar: a sugestão só vale depois de aplicar
    aba('Hoje'); b('Planejar o dia').click(); expect(p.locator('.medidor')).to_contain_text('4h15 de 8h'); b('Ver horários livres').click(); expect(p.locator('.escolher li')).to_have_count(3); assert len(estado(p)['blocos']) == 1
    b('Aplicar 3 horários').click(); st = estado(p); hs = {next(t['titulo'] for t in st['tarefas'] if t['id'] == x['tarefa']): (x['inicio'], x['dur']) for x in st['blocos']}
    assert hs == {'Relatório': (480, 45), 'Laudo': (525, 120), 'Responder e-mails': (645, 30), 'Reunião': (840, 60)}, hs
    # Focar às 8h05, pausar 10 min, fechar o app no meio e reabrir 27 min depois
    aba('Foco'); p.clock.set_system_time(H(8, 5)); p.locator('.comecar', has_text='Relatório').click(); p.clock.set_system_time(H(8, 20)); b('Pausar').click(); p.clock.set_system_time(H(8, 30)); b('Continuar').click()
    p.clock.set_system_time(H(8, 33)); p.close(); p = c.new_page(); p.erros = []; p.on('pageerror', lambda e: p.erros.append(str(e))); p.clock.install(time=H(9)); p.goto(url)
    expect(p.locator('.barra-foco')).to_contain_text('45:00'); aba('Foco'); expect(p.locator('.foco-hora')).to_have_text('45:00'); expect(p.locator('.regua-t')).to_contain_text('Gasto 45 min')
    b('Concluir').click(); st = estado(p); assert [round((r['fim'] - r['inicio']) / 60000, 1) for r in st['registros']] == [15, 30]; assert not st['ativo']
    # Pomodoro com o celular bloqueado além do alvo
    p.get_by_role('radio', name='Pomodoro').check(); p.clock.set_system_time(H(9, 10)); p.locator('.comecar', has_text='Laudo').click(); p.clock.set_system_time(H(10)); p.clock.run_for(2500); expect(p.locator('.foco-estado')).to_contain_text('cumprido')
    b('Não parei').click(); st = estado(p); assert abs(sum(r['fim'] - r['inicio'] for r in st['registros'][2:]) / 60000 - 50) < .1, st['registros']
    p.clock.set_system_time(H(10, 10)); b('Parar').click()
    # Cruzar a meia-noite com o app aberto
    p.get_by_role('radio', name='Livre').check(); p.clock.set_system_time(H(23, 40)); p.clock.run_for(1500); p.locator('.comecar', has_text='Responder').click(); p.clock.set_system_time(H(0, 20, dia=30)); p.clock.run_for(61000); aba('Hoje'); expect(p.locator('h1 small')).to_contain_text('30 de dezembro')
    p.locator('.barra-foco').get_by_role('button', name='Parar').click(); b('Dia anterior').click(); b('Fechar o dia').click(); expect(p.locator('dialog .placar')).to_contain_text('2h05'); expect(p.locator('.feitas li')).to_have_count(1); b('Mandar tudo').click(); expect(p.locator('dialog .bom')).to_be_visible(); p.locator('dialog textarea').fill('Dia produtivo'); b('Fechar o dia').last.click()
    st = estado(p); assert st['dias']['2026-12-29']['nota'] == 'Dia produtivo' and st['dias']['2026-12-29']['fechadoEm']; assert sum(1 for t in st['tarefas'] if t['dia'] == '2026-12-30') == 3; assert len(st['blocos']) == 4, 'o plano antigo fica no histórico'
    # O relatório bate: 45 + 60 + 20 = 2h05 no dia 29; 21 min no dia 30
    aba('Relatórios'); p.get_by_role('radio', name='Dia', exact=True).check(); expect(p.locator('.frase-resumo')).to_contain_text('trabalhou 2h05'); expect(p.locator('.frase-resumo')).to_contain_text('planejou 4h15'); expect(p.locator('.barras li').first).to_contain_text('1h45')
    p.get_by_role('radio', name='Semana').check(); expect(p.locator('.frase-resumo')).to_contain_text('2h26')
    with p.expect_download() as q: b('Baixar registros').click()
    linhas = open(q.value.path(), encoding='utf-8-sig').read().splitlines(); assert len(linhas) == 1 + 7, linhas; assert sum(float(l.split(';')[3].strip('"').replace(',', '.')) for l in linhas[1:]) // 1 == 146, linhas
    assert not p.erros, p.erros; n.close(); print('dia', tela, motor, 'OK')
