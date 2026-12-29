"""Gera os PNG a partir do desenho em SVG. Uso: python testes/navegador/icones.py"""
import re, pathlib
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; svg = (R / 'icon.svg').read_text('utf8')
with sync_playwright() as p:
    b = p.chromium.launch()
    for nome, px, folga in [('apple-180', 180, .06), ('icone-192', 192, 0), ('icone-512', 512, 0), ('mascara-512', 512, .12)]:
        g = b.new_page(viewport={'width': px, 'height': px}); m = -512 * folga
        s = re.sub(r'viewBox="[^"]+"', f'viewBox="{m} {m} {512 - 2*m} {512 - 2*m}"', svg); s = re.sub(r'width="512" height="512" view', 'width="100%" height="100%" view', s, count=1)
        g.set_content(f'<body style="margin:0;background:#1f45c4;height:100vh">{s}</body>'); g.screenshot(path=str(R / 'icones' / f'{nome}.png')); g.close()
    b.close()
