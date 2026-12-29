"""Tarefas por dia, diferença na agenda, nome inteiro na semana e tela de Foco. Uso: telas.py <tela> [motor]"""
import sys
from playwright.sync_api import sync_playwright, expect
from apoio import *
tela, motor = sys.argv[1], (sys.argv + ['chromium'])[2]; largo = tela == 'computador'
with sync_playwright() as pw:
    s, url = iniciar(); n = getattr(pw, motor).launch(); p = pagina(n, url, tela, exemplo()); b = lambda nome: p.get_by_role('button', name=nome, exact=True); aba = lambda x: p.locator('.menu button', has_text=x).click()
    # Agenda: a diferença entra no lugar do nome repetido, e o nome continua para o leitor de tela
    expect(p.locator('.feito-real', has_text='+9 min')).to_have_attribute('aria-label', 'Relatório de avaliação, feito das 09:03 às 10:12, 9 min a mais que o plano'); expect(p.locator('.feito-real', has_text='−15 min')).to_have_count(1)
    # Tarefas: por dia e por horário; a primeira tarefa aparece cedo na tela
    aba('Tarefas'); T = p.locator('main .grupo-dia'); expect(T.locator('h2')).to_have_text(['Atrasadas 2', 'Hoje 6']); expect(T.nth(1).locator('.cartao-meio b')).to_contain_text(['Relatório', 'Responder', 'Capítulo 3', 'Supervisão', 'Revisar', 'Preparar'][:4]); expect(p.locator('.opcoes')).to_contain_text('Atrasadas 2')
    if not largo:
        y = p.locator('.cartao').first.bounding_box()['y']; assert y < 260, y; expect(p.locator('.filtros')).to_have_count(0)
        b('Buscar').click(); expect(p.locator('[data-busca]')).to_be_focused(); p.keyboard.type('relat'); expect(p.locator('.cartao')).to_have_count(1)
        aba('Foco'); aba('Tarefas'); expect(p.locator('.filtros')).to_be_visible()  # filtro ligado não some
        b('Limpar busca').click(); expect(p.locator('.filtros')).to_have_count(0); expect(p.locator('.cartao')).to_have_count(8)
        p.locator('h1').click(); p.keyboard.press('/'); expect(p.locator('[data-busca]')).to_be_focused(); b('Fechar busca').click()
    else: expect(p.locator('main .filtros')).to_be_visible()
    # Foco: a próxima em destaque, antes dos ajustes
    aba('Foco'); v = p.locator('.comecar').first; expect(v).to_contain_text('Capítulo 3'); expect(v).to_contain_text('começa em 20 min'); assert v.bounding_box()['y'] < p.locator('.cronometro').bounding_box()['y']
    if largo: expect(p.locator('.foco-duplo .grade .bloco')).to_have_count(6); p.set_viewport_size({'width': 1000, 'height': 800}); expect(p.locator('.foco-duplo')).to_have_count(0); expect(v).to_be_visible(); p.set_viewport_size({'width': 1440, 'height': 900})
    v.click(); expect(p.locator('.foco-estado')).to_have_text('Em foco'); expect(p.locator('.foco h1')).to_have_text('Capítulo 3'); b('Parar').click()
    if largo:
        # Semana: nome inteiro com o mouse e com o teclado, sem atrapalhar o vizinho
        aba('Semana'); q = p.locator('[data-bloco=b11]'); d1 = q.locator('b'); cortado = lambda: d1.evaluate('x => x.scrollWidth > x.clientWidth + 1'); assert cortado(); q.hover(); assert not cortado(); expect(q.locator('.bloco-h')).to_be_visible(); p.screenshot(path='../capturas/semana-nome.png')
        p.locator('[data-bloco=b10]').hover(); assert cortado(); expect(p.locator('[data-bloco=b10] .bloco-h')).to_be_visible(); p.mouse.move(700, 20); p.locator('[data-bloco=b10]').focus(); p.keyboard.press('Shift+Tab'); assert p.evaluate("getComputedStyle(document.activeElement.querySelector('.bloco-dentro')).position") == 'absolute'
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'); assert not p.erros, p.erros; n.close(); print('telas', tela, motor, 'OK')
