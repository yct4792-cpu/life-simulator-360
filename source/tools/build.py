#!/usr/bin/env python3
"""src/  ->  app/ (installable phone web app, ready for GitHub Pages) and dist/life-simulator-360.html (one file).
   python3 -I tools/build.py        (needs Pillow)"""
import hashlib, json, shutil, zipfile
from pathlib import Path
from PIL import Image, ImageDraw

R = Path(__file__).resolve().parent.parent
SRC, APP, DIST = R / 'src', R / 'app', R / 'dist'
(SRC / 'data' / 'credits.js').write_text('window.CREDITS=%s;\n' % json.dumps((SRC / 'data' / 'LICENSES.txt').read_text(encoding='utf-8')))
shutil.rmtree(APP, ignore_errors=True)
for d in ('lib', 'js', 'data'):
    (APP / d).mkdir(parents=True, exist_ok=True)
for f in ['app.css', 'lib/three.min.js', 'data/people.js', 'data/credits.js', 'data/LICENSES.txt'] + ['js/' + p.name for p in (SRC / 'js').glob('*.js')]:
    shutil.copyfile(SRC / f, APP / f)
page = (SRC / 'index.html').read_text(encoding='utf-8')

def icon(size, mask=False):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, S - 1, S - 1], 0 if mask else 220, fill=(22, 104, 214, 255))
    k = .74 if mask else .94
    def p(x, y): return (512 + (x - 512) * k, 512 + (y - 512) * k)
    def box(a, b, c, e): return [*p(a, b), *p(c, e)]
    d.ellipse(box(600, 110, 860, 370), fill=(255, 208, 70, 255))
    for x0, y0, w in [(110, 470, 170), (300, 300, 210), (530, 420, 180), (730, 530, 180)]:
        d.rounded_rectangle(box(x0, y0, x0 + w, 800), 22 * k, fill=(255, 255, 255, 255))
        for yy in range(y0 + 55, 740, 90):
            for xx in range(x0 + 35, x0 + w - 55, 75):
                d.rectangle(box(xx, yy, xx + 40, yy + 45), fill=(122, 176, 236, 255))
    d.rounded_rectangle(box(80, 790, 944, 900), 40 * k, fill=(94, 180, 110, 255))
    return im.resize((size, size), Image.LANCZOS)

APP.mkdir(exist_ok=True)
icon(192).save(APP / 'icon-192.png')
icon(512).save(APP / 'icon-512.png')
icon(512, True).save(APP / 'icon-mask-512.png')
icon(180, True).convert('RGB').save(APP / 'apple-touch-icon.png')
(APP / 'manifest.webmanifest').write_text(json.dumps({
    "id": "./", "name": "人生模拟器 · Life Simulator 360", "short_name": "人生360", "start_url": "./", "scope": "./",
    "display": "standalone", "background_color": "#f4f7fb", "theme_color": "#1668d6",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
              {"src": "icon-mask-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False, indent=1), encoding='utf-8')
head = '''<meta name="theme-color" content="#1668d6">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="人生360">'''
foot = '''<script>if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));</script>'''
(APP / 'index.html').write_text(page.replace('<!--HEAD-->', head).replace('<!--FOOT-->', foot), encoding='utf-8')
(APP / '.nojekyll').write_text('')
files = sorted(str(p.relative_to(APP)) for p in APP.rglob('*') if p.is_file() and p.name != '.nojekyll')
v = hashlib.sha1(b''.join((APP / f).read_bytes() for f in files)).hexdigest()[:8]
(APP / 'sw.js').write_text("""const C='ls360-%s',F=%s;
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ls360-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(C).then(x=>x.put(e.request,c));}return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
""" % (v, json.dumps(['./'] + files)))

# one self-contained file
html = page.replace('<!--HEAD-->', '').replace('<!--FOOT-->', '')
def inline(path):
    return (SRC / path).read_text(encoding='utf-8').replace('</script', '<\\/script')
html = html.replace('<link rel="stylesheet" href="app.css">', '<style>\n%s</style>' % (SRC / 'app.css').read_text(encoding='utf-8'))
import re
html = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>\n%s\n</script>' % inline(m.group(1)), html)
DIST.mkdir(exist_ok=True)
(DIST / 'life-simulator-360.html').write_text(html, encoding='utf-8')
with zipfile.ZipFile(R / 'life-simulator-360-app.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for p in sorted(APP.rglob('*')):
        if p.is_file():
            z.write(p, str(p.relative_to(APP)))
print('built', v, 'app/', sum(p.stat().st_size for p in APP.rglob('*') if p.is_file()) // 1024, 'KB ; single file', len(html.encode()) // 1024, 'KB')
