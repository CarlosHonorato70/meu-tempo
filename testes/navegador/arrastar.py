"""Arrastar com mouse e com dedo; e o mesmo pelos botões."""
import sys
from playwright.sync_api import sync_playwright, expect
from apoio import *
tela = sys.argv[1]; toque = tela != 'computador'
with sync_playwright() as pw:
    s, url = iniciar(); n = pw.chromium.launch(); p = pagina(n, url, tela, exemplo()); cdp = p.context.new_cdp_session(p)
    bl = lambda i: next(x for x in estado(p)['blocos'] if x['id'] == i); aba = lambda x: p.locator('.menu button', has_text=x).click()
    def levar(x, y, x2, y2, espera=300, passos=8):
        if toque:
            T = lambda tipo, a, b: cdp.send('Input.dispatchTouchEvent', dict(type=tipo, touchPoints=[] if tipo == 'touchEnd' else [dict(x=a, y=b)])); T('touchStart', x, y); p.clock.run_for(espera); p.wait_for_timeout(30)
            for i in range(1, passos + 1): T('touchMove', x + (x2 - x) * i / passos, y + (y2 - y) * i / passos)
            p.clock.run_for(40); T('touchEnd', 0, 0)
        else: p.mouse.move(x, y); p.mouse.down(); p.mouse.move(x2, y2, steps=passos); p.clock.run_for(40); p.mouse.up()
        p.clock.run_for(100); p.wait_for_timeout(60)
    px = p.locator('.grade-corpo').bounding_box()['height'] / 1440
    # mover b4 (11h, 60 min) uma hora e meia para baixo
    q = p.locator('[data-bloco=b4]').bounding_box(); levar(q['x'] + 60, q['y'] + 15, q['x'] + 60, q['y'] + 15 + 90 * px); assert (bl('b4')['inicio'], bl('b4')['dur']) == (750, 60), bl('b4')
    assert p.locator('dialog').count() == 0, 'soltar não pode abrir a folha'
    # esticar pela alça
    q = p.locator('[data-bloco=b4]').bounding_box(); levar(q['x'] + q['width'] / 2, q['y'] + q['height'] - 3, q['x'] + q['width'] / 2, q['y'] + q['height'] - 3 + 30 * px, 20); assert (bl('b4')['inicio'], bl('b4')['dur']) == (750, 90), bl('b4')
    if toque:  # dedo rápido rola a tela e não arrasta
        antes = bl('b3'); q = p.locator('[data-bloco=b3]').bounding_box(); levar(q['x'] + 60, q['y'] + 20, q['x'] + 60, q['y'] - 60, 0); assert bl('b3') == antes
    # tarefa para um horário
    if toque: p.locator('.menu button', has_text='Hoje').click(); p.evaluate("()=>0")
    st = estado(p); alvo = 't7'
    if toque:
        p.evaluate("(d) => { const e = JSON.parse(localStorage.getItem('meutempo-v2')); e.tarefas.find(t => t.id === 't7').dia = d; localStorage.setItem('meutempo-v2', JSON.stringify(e)); }", dia(0)); p.reload(); p.wait_for_selector('.bandeja')
    p.locator('.grade').evaluate('(g, y) => g.scrollTop = y', 15.4 * 60 * px); p.wait_for_timeout(80); o = p.locator(f'[data-tarefa={alvo}]' if not toque else '.bandeja .solta').first.bounding_box(); g = p.locator('.faixa-plano').bounding_box(); y = g['y'] + 975 * px; topo_visivel = g['y'] + p.locator('.grade').evaluate('g => g.scrollTop')
    levar(o['x'] + 60, o['y'] + 20, g['x'] + 80, y + 7 * px); nb = [x for x in estado(p)['blocos'] if x['tarefa'] == alvo]; assert len(nb) == 1 and nb[0]['dur'] == 15, nb; topo2 = p.locator('.grade').evaluate('g => g.scrollTop'); assert abs((y + 7 * px - topo_visivel + topo2) / px - 7 - nb[0]['inicio']) <= 16, 'o bloco fica onde o dedo soltou'
    p.get_by_role('button', name='Desfazer').click(); assert not [x for x in estado(p)['blocos'] if x['tarefa'] == alvo]
    # semana: mudar de dia
    aba('Semana'); a = p.locator('[data-bloco=b7]'); a.evaluate("e => e.closest('.dia-linha')?.scrollIntoView()"); p.wait_for_timeout(50); q = a.bounding_box()
    if toque: z = p.locator(f"[data-soltar-dia='{dia(2)}'] .dia-nome"); r = z.bounding_box(); levar(q['x'] + 40, q['y'] + 15, r['x'] + 100, r['y'] + 20)
    else: r = p.locator(f"[data-grade='{dia(2)}']").bounding_box(); levar(q['x'] + 20, q['y'] + 8, r['x'] + 20, q['y'] + 8)
    assert (bl('b7')['dia'], bl('b7')['inicio']) == (dia(2), 600), bl('b7')
    # por botões
    p.locator('[data-bloco=b7]').click(); p.get_by_role('button', name='15 minutos mais tarde').click(); p.get_by_role('button', name='Aumentar duração').click(); p.get_by_role('button', name='Um dia antes').click(); x = bl('b7'); assert (x['dia'], x['inicio'], x['dur']) == (dia(1), 615, 60), x
    p.get_by_role('button', name='Tirar da agenda').click(); assert all(x['id'] != 'b7' for x in estado(p)['blocos'])
    assert not p.erros, p.erros; n.close(); print('arrastar', tela, 'OK')
