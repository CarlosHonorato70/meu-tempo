"""Imita o GitHub Pages: o app em /meu-tempo/ e um vizinho em /minha-central/."""
import http.server, pathlib, sys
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
    def do_GET(self):
        if self.path.startswith('/minha-central/'):
            self.send_response(200); self.send_header('Content-Type', 'text/html'); self.end_headers(); self.wfile.write(b'<title>vizinho</title>ok'); return
        super().do_GET()
    def log_message(self, *a): pass
def iniciar(porta=0):
    import threading
    s = http.server.ThreadingHTTPServer(('127.0.0.1', porta), S); threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f'http://127.0.0.1:{s.server_port}/meu-tempo/'
http.server.ThreadingHTTPServer.request_queue_size = 128
if __name__ == '__main__':
    http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8123), S).serve_forever()
