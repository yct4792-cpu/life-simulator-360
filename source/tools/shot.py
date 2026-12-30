#!/usr/bin/env python3
"""Drive the page in a real (software-rendered) browser engine and take pictures.
   xvfb-run -a python3 tools/shot.py <dir-to-serve> <script.json> [w h]
   script: [{"js": "...", "wait": ms, "shot": "name.png", "print": "js expression"}]"""
import functools, http.server, json, os, sys, threading
os.environ.setdefault('QTWEBENGINE_CHROMIUM_FLAGS', '--no-sandbox --ignore-gpu-blocklist --use-gl=desktop --disable-gpu-vsync --disable-logging --log-level=3')
os.environ.setdefault('QTWEBENGINE_DISABLE_SANDBOX', '1')
from PyQt6.QtCore import QTimer, QUrl, Qt
from PyQt6.QtWidgets import QApplication
from PyQt6.QtWebEngineWidgets import QWebEngineView
from PyQt6.QtWebEngineCore import QWebEnginePage

root, script = os.path.abspath(sys.argv[1]), json.load(open(sys.argv[2], encoding='utf-8'))
W, H = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (390, 780)
OUT = os.environ.get('OUT', os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'test'))
os.makedirs(OUT, exist_ok=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()

errors = []
class Page(QWebEnginePage):
    def javaScriptConsoleMessage(self, level, msg, line, src):
        if level != QWebEnginePage.JavaScriptConsoleMessageLevel.InfoMessageLevel and 'GPU stall' not in msg:
            errors.append(f'{src.split("/")[-1]}:{line} {msg}')
        elif msg.startswith('LOG'):
            print(msg)

app = QApplication(sys.argv[:1])
view = QWebEngineView()
page = Page(view)
view.setPage(page)
view.resize(W, H)
view.show()
steps = list(script)

def finish():
    print('console problems:', len(errors))
    for e in errors[:15]: print('  ', e[:400])
    app.quit()

def next_step():
    if not steps: return finish()
    s = steps.pop(0)
    def after_js(_=None):
        QTimer.singleShot(s.get('wait', 100), capture)
    def capture():
        def shot():
            if s.get('shot'):
                view.grab().save(os.path.join(OUT, s['shot']))
            next_step()
        if s.get('print'):
            page.runJavaScript(f'try{{JSON.stringify({s["print"]})}}catch(e){{"ERR "+e.message}}', lambda r: (print(s['print'][:60], '->', r), shot()))
        else:
            shot()
    if s.get('js'):
        page.runJavaScript(s['js'], after_js)
    else:
        after_js()

started = []
page.loadFinished.connect(lambda ok: None if started else (started.append(1), QTimer.singleShot(300, next_step)))
page.load(QUrl(f'http://127.0.0.1:{srv.server_address[1]}/{os.environ.get("PAGE", "index.html")}'))
QTimer.singleShot(int(os.environ.get('LIMIT', '240000')), lambda: (print('TIME LIMIT'), finish()))
app.exec()
