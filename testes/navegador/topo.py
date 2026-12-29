"""Hoje no celular e aviso com Desfazer: o aviso recebe o toque e não cobre botões; os recados levam ao problema. Uso: topo.py <tela> [motor]"""
import sys
from playwright.sync_api import sync_playwright, expect
from apoio import *
tela, motor = sys.argv[1], (sys.argv + ['chromium'])[2]
COBERTOS = """() => { const a = document.querySelector('.aviso.ver').getBoundingClientRect(); return [...document.querySelectorAll('dialog[open] footer button, dialog[open] header button')].filter(b => { const q = b.getBoundingClientRect(); return q.left < a.right && q.right > a.left && q.top < a.bottom && q.bottom > a.top }).map(b => b.textContent || b.ariaLabel) }"""
with sync_playwright() as pw:
    s, url = iniciar(); n = getattr(pw, motor).launch(); p = pagina(n, url, tela, exemplo()); b = lambda nome, q=None: (q or p).get_by_role('button', name=nome)
    if tela != 'computador':
        # Um só botão em destaque, recados em uma linha e a agenda mais cedo na tela
        expect(p.locator('.ritual .p')).to_have_text('Planejar o dia'); alturas = p.locator('.recados-linha .recado').evaluate_all('l => l.map(x => x.getBoundingClientRect().top)'); assert len(alturas) == 2 and alturas[0] == alturas[1], alturas
        y = p.locator('.grade-topo').evaluate('g => g.getBoundingClientRect().bottom'); assert y < 245, y; expect(p.locator('.topo-faixas')).to_contain_text('Plano 4h45'); expect(p.locator('.topo-faixas')).to_contain_text('Real 1h24')
        # O recado leva aos blocos que se cruzam (17h)
        b('2 no mesmo horário').click(); p.wait_for_timeout(900); g = p.locator('.grade').bounding_box()
        for i in ['b10', 'b11']: q = p.locator(f'[data-bloco={i}]').bounding_box(); assert g['y'] < q['y'] and q['y'] + q['height'] < g['y'] + g['height'], (i, q, g)
        assert p.evaluate("document.activeElement.dataset.bloco") in ('b10', 'b11'); b('Sobrou 1 tarefa').click()
    else: b('Planejar o dia').click()
    if tela != 'computador':
        # Dois trechos com choque: cada toque destaca um, inteiro. Dia antigo vazio não pede fechamento.
        x = exemplo(); x['blocos'] += [dict(id=i, tarefa=t, dia=dia(0), inicio=h, dur=u, resolvido=False, auto=False) for i, t, h, u in [('c1', 't4', 800, 60), ('c2', 't9', 920, 30)]]
        v = pagina(n, url, tela, x); r = b('2 horários com choque', v)
        for esperado in [['b3', 'c1', 'c2'], ['b10', 'b11'], ['b3', 'c1', 'c2']]:
            r.click(); achou = sorted(v.evaluate("[...document.querySelectorAll('.bloco')].filter(b => b.getAnimations().length).map(b => b.dataset.bloco)")); assert achou == sorted(esperado), (achou, esperado); v.evaluate("document.getAnimations().forEach(a => a.finish())")
        b('Dia anterior', v).click(); expect(v.locator('.ritual .p')).to_have_text('Fechar o dia')
        for _ in range(19): b('Dia anterior', v).click()
        expect(b('Fechar o dia', v)).to_be_visible(); expect(v.locator('.ritual .p')).to_have_count(0); assert not v.erros, v.erros; v.close()
    # Aviso dentro da folha: o Desfazer funciona e nada fica coberto
    p.locator('.destino').get_by_role('button', name='Hoje').click(); expect(p.locator('dialog .aviso')).to_contain_text('Foi para hoje'); assert p.locator('.aviso').count() == 1; assert not p.evaluate(COBERTOS), p.evaluate(COBERTOS)
    t4 = lambda: next(t['dia'] for t in estado(p)['tarefas'] if t['id'] == 't4'); assert t4() == dia(0); b('Desfazer').click(); assert t4() == dia(-1), 'Desfazer precisa valer com a folha aberta'
    p.locator('.destino').get_by_role('button', name='Hoje').click(); b('Continuar').click(); b('Ver horários livres').click(); assert not p.evaluate(COBERTOS), p.evaluate(COBERTOS); b('Aplicar 1 horário').click(); expect(p.locator('dialog')).to_have_count(0); expect(p.locator('.aviso')).to_contain_text('1 horário aplicado')
    assert any(x['tarefa'] == 't4' for x in estado(p)['blocos']); b('Fechar aviso').click(); expect(p.locator('.aviso.ver')).to_have_count(0)
    if tela != 'computador':
        expect(p.locator('.ritual .p')).to_have_count(0)  # já planejado, expediente em curso
        p.clock.set_system_time(d.datetime(2026, 12, 29, 18, 5)); p.clock.run_for(61000); expect(p.locator('.ritual .p')).to_have_text('Fechar o dia')
        p.set_viewport_size({'width': 360, 'height': 640}); assert p.evaluate("(() => { const t = document.querySelector('.topo-faixas .caneta'); return t.scrollWidth <= t.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth })()"), 'cabe em tela estreita'
    assert not p.erros, p.erros; n.close(); print('topo', tela, motor, 'OK')
