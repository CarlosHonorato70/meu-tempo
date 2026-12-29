import json, sys, traceback, datetime as d
def _curto(t, e, tb): print(sys.argv, 'FALHOU', [f'{x.name}:{x.lineno}' for x in traceback.extract_tb(tb) if 'navegador' in x.filename], str(e)[:700])
sys.excepthook = _curto
from servidor import iniciar
TELAS = {'iphone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True),
         'android': dict(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True),
         'computador': dict(viewport={'width': 1440, 'height': 900})}
AGORA = d.datetime(2026, 12, 29, 10, 40)
def ms(dia, h): return int((d.datetime.combine(d.date(2026, 12, 29) + d.timedelta(dia), d.time()) + d.timedelta(hours=h)).timestamp() * 1000)
def dia(n): return (d.date(2026, 12, 29) + d.timedelta(n)).isoformat()
def exemplo(tema='claro'):
    P = [('p1', 'Clínica', 1), ('p2', 'Aulas', 2), ('p3', 'Casa', 3), ('p4', 'Livro', 7)]
    T = [('t1', 'Relatório de avaliação', 'p1', 1, 60), ('t2', 'Supervisão em grupo', 'p1', 2, 90), ('t3', 'Preparar aula de sexta sobre técnicas de entrevista', 'p2', 2, 45), ('t4', 'Pagar contas', 'p3', 3, 15), ('t5', 'Capítulo 3', 'p4', 1, 120), ('t6', 'Responder e-mails', '', 2, 30), ('t7', 'Ligar para o contador', '', 1, 15), ('t8', 'Revisar prontuários', 'p1', 2, 30), ('t9', 'Comprar tinta para a impressora', 'p3', 3, 20)]
    t = [dict(id=i, titulo=n, projeto=p, prio=r, dia='', prazo='', est=e, nota='', subs=[], repetir=None, feitaEm=0, excluida=0, criadaEm=1) for i, n, p, r, e in T]
    t[0]['subs'] = [dict(id='s1', titulo='Reunir anotações', feita=True), dict(id='s2', titulo='Escrever conclusão', feita=False)]
    t[1]['repetir'] = dict(unidade='semana', cada=1, dias=[2], diaMes=1, hora=840, base='plano', fim=''); t[1]['dia'] = dia(0)
    t[2]['prazo'] = dia(2); t[3]['dia'] = dia(-1); t[6]['prazo'] = dia(-2); t[7]['dia'] = dia(0); t[5]['dia'] = dia(0); t[3]['feitaEm'] = 0; t[8]['feitaEm'] = ms(-1, 18)
    B = [('b1', 't1', 0, 540, 60), ('b2', 't6', 0, 600, 30), ('b3', 't2', 0, 840, 90), ('b4', 't5', 0, 660, 60), ('b5', 't5', -1, 540, 120), ('b6', 't1', -1, 840, 60), ('b7', 't3', 1, 600, 45), ('b8', 't8', 2, 900, 30), ('b9', 't9', -1, 1020, 20), ('b10', 't8', 0, 1020, 15), ('b11', 't3', 0, 1020, 30)]
    L = [('t5', -1, 9.1, 11.6), ('t1', -1, 14, 14.8), ('t9', -1, 17, 17.7), ('t1', 0, 9.05, 10.2), ('t6', 0, 10.25, 10.5), ('t5', -7, 9, 11), ('t1', -13, 9, 12), ('t2', -7, 14, 15.7)]
    j = dict(capacidade=360, tema=tema)
    return dict(app='meu-tempo', v=2, rev=3, projetos=[dict(id=i, nome=n, cor=c, arquivado=False) for i, n, c in P], tarefas=t,
        blocos=[dict(id=i, tarefa=a, dia=dia(x), inicio=s, dur=u, resolvido=False, auto=False) for i, a, x, s, u in B],
        registros=[dict(id=f'r{n}', tarefa=a, inicio=ms(x, i), fim=ms(x, f)) for n, (a, x, i, f) in enumerate(L)], conclusoes=[], dias={}, ativo=None, ajustes=j, ultimoBackup=0, migradoEm=0, antigo='')
def pagina(nav, url, tela, dados=None, chave='meutempo-v2', agora=AGORA, **o):
    c = nav.new_context(**{**TELAS[tela], 'locale': 'pt-BR', 'accept_downloads': True, 'service_workers': 'block', **o}); p = c.new_page(); p.erros = []; p.set_default_timeout(6000)
    p.on('console', lambda m: p.erros.append(m.text) if m.type in ('error', 'warning') and 'blocked by Playwright' not in m.text else None); p.on('pageerror', lambda e: p.erros.append(str(e)))
    if agora: p.clock.install(time=agora)
    if dados is not None:
        p.goto(url + 'icon.svg'); p.evaluate('([k,v]) => localStorage.setItem(k, v)', [chave, json.dumps(dados)])
    p.goto(url); p.wait_for_selector('main'); return p
def estado(p): return json.loads(p.evaluate("localStorage.getItem('meutempo-v2')"))
