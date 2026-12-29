"""Liga o servidor da sincronia no simulador oficial do Cloudflare (wrangler dev), com banco e segredos descartáveis."""
import json, os, pathlib, socket, subprocess, tempfile, time, urllib.request, shutil, sqlite3
from apoio import *
RAIZ = pathlib.Path(__file__).resolve().parents[2]; WR = pathlib.Path(os.environ.get('WRANGLER', pathlib.Path.home() / 'meu-tempo-trabalho/wr/node_modules/wrangler/bin/wrangler.js'))
CODIGO = 'codigo-de-teste-123'
VAPID = "const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']);console.log(JSON.stringify([Buffer.from(await crypto.subtle.exportKey('raw',k.publicKey)).toString('base64url'),JSON.stringify(await crypto.subtle.exportKey('jwk',k.privateKey))]))"
def livre():
    with socket.socket() as s: s.bind(('127.0.0.1', 0)); return s.getsockname()[1]
class Nuvem:
    def __init__(self):
        self.pasta = pathlib.Path(tempfile.mkdtemp(prefix='meutempo-')); a, b, c = livre(), livre(), livre(); self.url = f'http://localhost:{b}'; self.app = f'http://localhost:{a}/meu-tempo/'
        pub, pri = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', VAPID])); env = {**os.environ, 'WRANGLER_SEND_METRICS': 'false', 'WRANGLER_HIDE_BANNER': 'true', 'CI': '1'}
        cfg = self.pasta / 'wrangler.json'; cfg.write_text(json.dumps(dict(name='teste', main=str(RAIZ / 'nuvem/worker.js'), compatibility_date='2026-12-01', triggers=dict(crons=['* * * * *']), d1_databases=[dict(binding='DB', database_name='meu-tempo', database_id='00000000-0000-0000-0000-000000000000')],
            vars=dict(ORIGEM=f'http://localhost:{a}', SEGREDO='segredo-de-teste', CODIGO_DE_ENTRADA=CODIGO, VAPID_PUBLICA=pub, VAPID_PRIVADA=pri))))
        w = ['node', str(WR)]; comum = ['--config', str(cfg), '--persist-to', str(self.pasta / 'dados')]
        subprocess.run([*w, 'd1', 'execute', 'meu-tempo', '--local', '--file', str(RAIZ / 'nuvem/esquema.sql'), *comum], env=env, check=True, capture_output=True, cwd=self.pasta)
        self.log = open(self.pasta / 'log.txt', 'w'); self.proc = subprocess.Popen([*w, 'dev', '--port', str(b), '--inspector-port', str(c), '--test-scheduled', *comum], env=env, stdout=self.log, stderr=self.log, cwd=self.pasta)
        for _ in range(120):
            try: urllib.request.urlopen(urllib.request.Request(self.url + '/situacao', headers={'Origin': f'http://localhost:{a}'}), timeout=2).read(); break
            except OSError: time.sleep(.25)
        else: raise SystemExit((self.pasta / 'log.txt').read_text()[-1500:])
        iniciar(a, self.url)
    def banco(self): return next(p for p in (self.pasta / 'dados').rglob('*.sqlite') if 'metadata' not in p.name)
    def sql(self, q, *v):
        c = sqlite3.connect(self.banco(), timeout=5)
        try: r = c.execute(q, v).fetchall(); c.commit(); return r
        finally: c.close()
    def fechar(self):
        if os.name == 'nt': subprocess.run(['taskkill', '/T', '/F', '/PID', str(self.proc.pid)], capture_output=True)
        else: self.proc.terminate()
        self.log.close(); time.sleep(.5); shutil.rmtree(self.pasta, ignore_errors=True)
def aparelho(nav, n, tela, dados=None, prf=True, **o):
    p = pagina(nav, n.app, tela, dados, agora=None, **o); c = p.context.new_cdp_session(p); c.send('WebAuthn.enable'); p.cdp = c
    p.aut = c.send('WebAuthn.addVirtualAuthenticator', dict(options=dict(protocol='ctap2', ctap2Version='ctap2_1', transport='internal', hasResidentKey=True, hasUserVerification=True, isUserVerified=True, automaticPresenceSimulation=True, hasPrf=prf)))['authenticatorId']; return p
def ajustes(p):
    if p.locator('#sincronia').count() == 0: (p.locator('.engrenagem') if p.locator('.engrenagem').count() else p.locator('.menu button', has_text='Ajustes')).click()
def emdia(p): expect(p.locator('.estado-nuvem')).to_contain_text('Tudo em dia', timeout=15000)
def agora(p): ajustes(p); p.get_by_role('button', name='Sincronizar agora').click(); p.wait_for_timeout(150); emdia(p)
def comecar(p):
    ajustes(p); p.get_by_role('button', name='Ligar a sincronia').click(); p.get_by_label('Código de entrada').fill(CODIGO); p.get_by_role('button', name='Continuar').click(); p.get_by_role('button', name='Criar chave de acesso').click(); emdia(p)
def convidar(p, q):
    ajustes(p); p.get_by_role('button', name='Ligar outro aparelho').click(); cod = p.locator('.codigo').inner_text(); ajustes(q); q.get_by_role('button', name='Ligar a sincronia').click(); q.get_by_role('button', name='Tenho um código').click()
    q.get_by_label('Código do outro aparelho').fill(cod.lower()); q.get_by_role('button', name='Continuar').click(); q.get_by_role('button', name='Criar chave de acesso').click(); emdia(q); return cod
def titulos(p): return sorted(t['titulo'] for t in estado(p)['tarefas'] if not t['excluida'])
def nova(p, t): p.keyboard.press('n'); p.locator('dialog input').fill(t); p.locator('dialog input').press('Enter'); expect(p.locator('dialog')).to_have_count(0)
from playwright.sync_api import expect
def ate(p, texto, seg=10):
    """Espera um texto chegar aos dados salvos."""
    for _ in range(seg * 10):
        if texto in json.dumps(json.loads(p.evaluate("localStorage.getItem('meutempo-v2') || '{}'")), ensure_ascii=False): return
        p.wait_for_timeout(100)
    raise AssertionError(f'não chegou: {texto}')
