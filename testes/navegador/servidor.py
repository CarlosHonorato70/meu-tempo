"""Imita o GitHub Pages: o app em /meu-tempo/ e um vizinho em /minha-central/."""
import http.server, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parents[2]
class S(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8'}
    def translate_path(self, p):
        p = p.split('?')[0].split('#')[0]
        if p.startswith('/meu-tempo/'):
            alvo = (R / p[len('/meu-tempo/'):]).resolve()
            if alvo == R: alvo = R / 'index.html'
            if R in alvo.parents: return str(alvo)
        return str(R / 'nao-existe')
    nuvem = None  # endereço do servidor de teste: entra no lugar do oficial
    def do_GET(self):
        f = pathlib.Path(self.translate_path(self.path))
        if self.nuvem and f.name in ('nuvem-endereco.js', 'index.html') and f.exists():
            t = f.read_text(encoding='utf8')
            t = re.sub(r"ENDERECO = '.*?'", f"ENDERECO = '{self.nuvem}'", t); t = re.sub(r" connect-src [^;]*;", '', t).replace("default-src 'self';", f"default-src 'self'; connect-src 'self' {self.nuvem};")
            b = t.encode(); self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8' if f.suffix == '.html' else 'text/javascript'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        if self.path.startswith('/minha-central/'):
            self.send_response(200); self.send_header('Content-Type', 'text/html'); self.end_headers(); self.wfile.write(b'<title>vizinho</title>ok'); return
        super().do_GET()
    def log_message(self, *a): pass
def iniciar(porta=0, nuvem=None):
    import threading
    S.nuvem = nuvem
    s = http.server.ThreadingHTTPServer(('127.0.0.1', porta), S); threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f'http://127.0.0.1:{s.server_port}/meu-tempo/'
http.server.ThreadingHTTPServer.request_queue_size = 128
if __name__ == '__main__':
    http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8123), S).serve_forever()
