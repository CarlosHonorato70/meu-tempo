"""Três anos de uso: a tela continua rápida? E o contraste das cores?"""
from playwright.sync_api import sync_playwright
from apoio import *
e = exemplo(); T, B, R = e['tarefas'], e['blocos'], e['registros']
for k in range(4000):
    n = -(k // 4) - 1; T.append(dict(id=f'x{k}', titulo=f'Tarefa {k}', projeto='p1', prio=2, dia=dia(n), prazo='', est=45, nota='', subs=[], repetir=None, feitaEm=ms(n, 12) if k > 150 else 0, excluida=0, criadaEm=1)); B.append(dict(id=f'y{k}', tarefa=f'x{k}', dia=dia(n), inicio=540 + k % 4 * 60, dur=45, resolvido=False, auto=False))
    for j in range(4): R.append(dict(id=f'z{k}-{j}', tarefa=f'x{k}', inicio=ms(n, 9 + k % 4 + j / 5), fim=ms(n, 9.1 + k % 4 + j / 5)))
CT = """() => { const L = c => { const v = c.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] }, d = document.createElement('i'); document.body.append(d);
 const cor = v => { d.style.color = `var(--${v})`; return getComputedStyle(d).color.match(/[\\d.]+/g).slice(0, 3).map(Number) }, k = (a, b) => { const x = L(cor(a)), y = L(cor(b)); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2) };
 const r = { 'tinta/fundo': k('tinta', 'fundo'), 'tinta2/fundo': k('tinta2', 'fundo'), 'tinta2/papel': k('tinta2', 'papel'), 'caneta/fundo': k('caneta', 'fundo'), 'na-caneta/caneta': k('na-caneta', 'caneta'), 'perigo/fundo': k('perigo', 'fundo'), 'recado': k('no-recado', 'recado') };
 for (let i = 0; i < 9; i++) { const q = document.createElement('i'); q.className = 'c' + i; q.style.color = 'var(--na-cor)'; q.style.backgroundColor = 'var(--cor)'; document.body.append(q); const s = getComputedStyle(q), p = x => x.match(/[\\d.]+/g).slice(0, 3).map(Number), a = L(p(s.color)), b = L(p(s.backgroundColor)); r['texto no projeto ' + i] = +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2) } return Object.entries(r).filter(x => x[1] < 4.5) }"""
with sync_playwright() as pw:
    s, url = iniciar(); n = pw.chromium.launch()
    for tema in ('claro', 'escuro'): p = pagina(n, url, 'iphone', exemplo(tema)); print('contraste abaixo de 4,5 no tema', tema, p.evaluate(CT)); p.context.close()
    p = pagina(n, url, 'iphone', e, agora=None); cd = p.context.new_cdp_session(p); cd.send('Emulation.setCPUThrottlingRate', {'rate': 4}); print('dados:', len(json.dumps(e)) // 1000, 'KB; celular simulado 4x mais lento')
    for a in ['Tarefas', 'Semana', 'Relatórios', 'Foco', 'Hoje']: print(a, p.evaluate("""a => new Promise(ok => { const b = [...document.querySelectorAll('.menu button')].find(x => x.textContent.includes(a)), t = performance.now(); b.click(); requestAnimationFrame(() => setTimeout(() => ok(Math.round(performance.now() - t) + ' ms'))) })""", a))
    n.close()
