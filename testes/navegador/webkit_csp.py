"""O motor do Safari aceita o app sem nenhum aviso de segurança? (sem fotografar: a foto injeta estilo e gera aviso falso)"""
from playwright.sync_api import sync_playwright
from apoio import *
with sync_playwright() as pw:
    s, url = iniciar(); n = pw.webkit.launch(); p = pagina(n, url, 'iphone', exemplo())
    for a in ['Tarefas', 'Foco', 'Semana', 'Relatórios', 'Hoje']: p.locator('.menu button', has_text=a).click(); p.wait_for_timeout(80)
    p.locator('[data-bloco=b4]').click(); p.wait_for_timeout(100); a = p.erros[:]; p.screenshot(); print('avisos sem foto:', a, '| depois de uma foto:', len(p.erros)); n.close()
