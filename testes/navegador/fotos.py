"""Fotografa todas as telas e acusa corte lateral, texto pequeno, alvo pequeno e erros. Uso: fotos.py <tela> <tema> [motor]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
from apoio import *
tela, tema, motor = sys.argv[1], sys.argv[2], (sys.argv + ['chromium'])[3]
D = pathlib.Path(__file__).resolve().parents[1] / 'capturas'; D.mkdir(exist_ok=True)
MEDIR = """() => { const r = [], W = innerWidth, vis = e => { const q = e.getBoundingClientRect(); return q.width && q.height && getComputedStyle(e).visibility !== 'hidden' };
 if (document.documentElement.scrollWidth > W) r.push('página mais larga que a tela');
 const topo = document.querySelector('dialog[open]') || document;
 for (const e of topo.querySelectorAll('button,a,input,select,textarea,h1,h2,h3,p,output,table')) { if (!vis(e) || e.closest('.oculto,.bandeja-l,.rola-x,.grade,.aviso')) continue; const q = e.getBoundingClientRect(); if (q.left < -1 || q.right > W + 1) r.push('cortado: ' + e.tagName + ' ' + (e.textContent || e.ariaLabel || '').slice(0, 40)); }
 for (const e of topo.querySelectorAll('main,.folha-corpo,.lado-rola,.tela')) if (e.scrollWidth > e.clientWidth + 1) r.push('rola para o lado: ' + e.className);
 for (const e of topo.querySelectorAll('button,a,select')) { if (!vis(e) || e.closest('.grade,.oculto,.colunas-g')) continue; const q = e.getBoundingClientRect(); if (matchMedia('(pointer:coarse)').matches && (q.height < 40 || q.width < 40) && !e.matches('.ficha')) r.push(`alvo pequeno ${Math.round(q.width)}x${Math.round(q.height)}: ` + (e.textContent || e.ariaLabel).slice(0, 30)); }
 for (const e of topo.querySelectorAll('button,.opcoes span,h1,h2')) if (vis(e) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible' && !e.matches('.solta')) r.push('texto cortado: ' + e.textContent.slice(0, 40));
 return [...new Set(r)]; }"""
ruins = []
with sync_playwright() as pw:
    s, url = iniciar(); nav = getattr(pw, motor).launch()
    def foto(p, nome):
        p.clock.run_for(400); p.wait_for_timeout(230); p.screenshot(path=str(D / f'{tela}-{tema}-{motor}-{nome}.png')); ruins.extend(f'{nome}: {x}' for x in p.evaluate(MEDIR))
    p = pagina(nav, url, tela, exemplo(tema)); aba = lambda n: (p.locator('.engrenagem').click() if n == 'Ajustes' and tela != 'computador' else p.locator('.menu button', has_text=n).click())
    foto(p, 'hoje')
    for n in ['Tarefas', 'Foco', 'Semana', 'Relatórios', 'Ajustes']: aba(n); foto(p, n.lower().replace('ó', 'o'))
    aba('Relatórios'); p.get_by_role('radio', name='Mês').check(); foto(p, 'mes'); p.locator('main').evaluate('m => m.scrollTo(0, 700)'); foto(p, 'mes-fim')
    aba('Hoje'); p.locator('[data-bloco=b4]').click(); foto(p, 'folha-bloco'); p.keyboard.press('Escape')
    p.get_by_role('button', name='Planejar o dia').click(); foto(p, 'planejar1'); p.locator('.destino').get_by_role('button', name='Hoje').click(); p.get_by_role('button', name='Continuar').click(); foto(p, 'planejar2'); p.get_by_role('button', name='Ver horários livres').click(); foto(p, 'planejar3'); p.keyboard.press('Escape')
    p.get_by_role('button', name='Fechar o dia').click(); foto(p, 'fechar'); p.keyboard.press('Escape')
    aba('Tarefas'); (p.get_by_role('button', name='Buscar', exact=True).click(), foto(p, 'tarefas-busca'), p.get_by_role('button', name='Fechar busca').click()) if tela != 'computador' else None; p.locator('[data-tarefa=t2] .cartao-meio').click(); foto(p, 'folha-tarefa'); p.locator('.folha-corpo').evaluate('m => m.scrollTo(0, 9999)'); foto(p, 'folha-tarefa-fim'); p.keyboard.press('Escape')
    p.keyboard.press('n'); p.locator('dialog input').fill('Relatório amanhã 14h 45min #clínica'); foto(p, 'folha-nova'); p.keyboard.press('Escape')
    p.locator('[data-tarefa=t1] .play').click(); p.clock.run_for(3000); foto(p, 'foco-correndo'); aba('Hoje'); foto(p, 'hoje-correndo')
    v = pagina(nav, url, tela, None); v.emulate_media(color_scheme='dark' if tema == 'escuro' else 'light')
    foto(v, 'vazio-hoje'); v.locator('.menu button', has_text='Foco').click(); foto(v, 'vazio-foco'); v.locator('.menu button', has_text='Tarefas').click(); foto(v, 'vazio-tarefas')
    ruins += ['erro: ' + x for x in p.erros + v.erros if not (motor == 'webkit' and 'Refused to apply a stylesheet' in x)]  # a própria foto causa (ver webkit_csp.py)
    nav.close()
print(tela, tema, motor, 'OK' if not ruins else '\n  ' + '\n  '.join(ruins))
