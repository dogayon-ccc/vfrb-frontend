# Front/back artwork check in real 3D: magenta on 2D front, cyan on 2D back; pass = each visible from its own side only.
# One browser, readiness polling instead of fixed sleeps, resumable (--resume), shardable (--shard 1/4), per-model budget.
# Env: STUDIO_URL (default http://localhost:5173) MODELS_DIR (served /models root) DRACO_DIR OUT_DIR. Needs: pip install playwright pillow
import argparse, io, json, os, re, sys, time
from urllib.parse import unquote
from PIL import Image
from playwright.sync_api import sync_playwright
ap = argparse.ArgumentParser()
ap.add_argument('--only', nargs='*', default=[]); ap.add_argument('--shard', default='1/1'); ap.add_argument('--resume', action='store_true')
ap.add_argument('--budget', type=int, default=60, help='seconds per model'); a = ap.parse_args()
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('STUDIO_URL', 'http://localhost:5173'); MODELS = os.path.abspath(os.environ['MODELS_DIR']); DRACO = os.environ.get('DRACO_DIR', '')
OUT = os.environ.get('OUT_DIR', os.path.join(HERE, 'out')); os.makedirs(OUT, exist_ok=True); RES = os.path.join(OUT, 'result.json')
USER = {'id': 1, 'name': 'Test Customer', 'email': 't@example.com', 'role': 'customer', 'email_verified_at': '2026-01-01T00:00:00Z'}
def api(r):
    u = r.request.url
    if '/api/me' in u or u.endswith('/api/user'): return r.fulfill(json=USER)
    if 'drafts/latest' in u: return r.fulfill(json={'draft': None})
    return r.fulfill(json=[])
def models(r):
    f = os.path.normpath(os.path.join(MODELS, unquote(r.request.url.split('?')[0]).split('/models/', 1)[1]))
    return r.fulfill(path=f, content_type='model/gltf-binary') if f.startswith(MODELS + os.sep) and os.path.isfile(f) else r.fulfill(status=404)
def draco(r):
    f = os.path.join(DRACO, os.path.basename(r.request.url))
    return r.fulfill(path=f, content_type='application/wasm' if f.endswith('.wasm') else 'text/javascript', headers={'access-control-allow-origin': '*'})
def rect(cx, cy, w, h, fill): return {'type': 'Rect', 'version': '6.0.0', 'left': cx, 'top': cy, 'originX': 'center', 'originY': 'center', 'width': w, 'height': h, 'fill': fill, 'strokeWidth': 0, 'selectable': True}
def count(img, kind):
    px = img.load(); W, H = img.size; n = 0
    for y in range(0, H, 2):
        for x in range(0, W, 2):
            r, g, b = px[x, y][:3]
            if kind == 'm' and r > 150 and b > 130 and g < r * .45 and abs(r - b) < 110: n += 1
            elif kind == 'c' and g > 140 and b > 140 and r < g * .45: n += 1
    return n
def poll(pg, box, kind, budget, floor=41):
    # Re-shoot until the mark shows or the budget ends; returns (count, other-colour count).
    end = time.time() + budget; n = 0; w = 0; other = 'c' if kind == 'm' else 'm'
    while time.time() < end:
        img = Image.open(io.BytesIO(pg.screenshot(clip=box))).convert('RGB'); n = count(img, kind); w = count(img, other)
        if n >= floor: break
        pg.wait_for_timeout(700)
    return n, w, img
targets = json.load(open(os.path.join(HERE, 'artwork-targets.json')))
i, n = map(int, a.shard.split('/')); targets = [t for k, t in enumerate(targets) if k % n == i - 1]
out = json.load(open(RES)) if a.resume and os.path.exists(RES) else {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    for t in targets:
        key = f"{t['entry']}:{t['garment']}:{t['sleeve']}:{t['fit']}"
        if (a.only and not any(o in key for o in a.only)) or (key in out and out[key].get('pass')): continue
        t0 = time.time(); bx = t['box']; cx = (bx['x0'] + bx['x1']) / 2; W = bx['x1'] - bx['x0']; H = bx['y1'] - bx['y0']
        legs = bool(re.search('pant|short|trouser', t['garment'], 2)) and 'Shirt' not in t['garment']
        mx = cx - W * .24 if legs else cx; my = bx['y0'] + H * (.3 if legs else .38); sz = max(12, W * (.16 if legs else .2))
        cfg = {'name': 'Parity', 'category': t['category'], 'garment': t['garment'], 'sleeve': t['sleeve'], 'fit': t['fit'], 'colors': {k: '#2E4A62' for k in ['body', 'sleeve', 'collar', 'pocket', 'tipping', 'waistband']},
               'frontOverlays': [rect(mx, my, sz, sz * .7, '#FF00D4')], 'backOverlays': [rect(mx, my, sz, sz * .7, '#00E5E5')]}
        cfg['overlays'] = cfg['frontOverlays']
        ctx = b.new_context(viewport={'width': 1200, 'height': 820}, reduced_motion='reduce'); pg = ctx.new_page(); pg.set_default_timeout(20000); logs = []
        pg.on('pageerror', lambda e: logs.append(str(e)[:200]))
        pg.route(lambda u: u.startswith(BASE + '/api/'), api); pg.route(lambda u: '/models/' in u and u.split('?')[0].endswith('.glb'), models)
        if DRACO: pg.route('https://www.gstatic.com/draco/**', draco)
        pg.add_init_script("localStorage.setItem('ds_tour_v1','1');localStorage.setItem('vfrb_token','test');localStorage.setItem('vfrb_user',%s);if(!sessionStorage.getItem('q')){sessionStorage.setItem('q','1');sessionStorage.setItem('studio_config',%s)}" % (json.dumps(json.dumps(USER)), json.dumps(json.dumps(cfg))))
        r = {'front': 0, 'back': 0, 'wrong_front': 0, 'wrong_back': 0}
        try:
            pg.goto(BASE + '/design-studio'); pg.locator('.ds-bar button', has_text='3D').first.wait_for(timeout=30000)
            close = pg.locator('.ds-fly button[aria-label*="lose"]')
            if close.count(): close.first.click()
            pg.locator('.ds-bar button', has_text='3D').first.click()
            pg.wait_for_function('[...document.querySelectorAll("canvas")].some(c=>c.offsetParent&&c.clientWidth>400)',timeout=20000); pg.wait_for_timeout(1500)
            # the 3D canvas is the largest visible one (stray 300x150 canvases exist)
            boxes = [c.bounding_box() for c in pg.locator('canvas').all() if c.is_visible()]  # fabric canvases are small or hidden
            box = max((x for x in boxes if x), key=lambda x: x['width'] * x['height'])
            r['front'], r['wrong_front'], img = poll(pg, box, 'm', a.budget / 2); img.save(f"{OUT}/{t['entry']}-{t['fit']}-front.png")
            y = box['y'] + box['height'] * .5; x0 = box['x'] + box['width'] * .5 - box['height'] * .25
            pg.mouse.move(x0, y); pg.mouse.down()
            for k in range(1, 13): pg.mouse.move(x0 + box['height'] * .5 * k / 12, y); pg.wait_for_timeout(30)
            pg.mouse.up()
            r['back'], r['wrong_back'], img = poll(pg, box, 'c', a.budget / 2); img.save(f"{OUT}/{t['entry']}-{t['fit']}-back.png")
        except Exception as e: r['error'] = str(e)[:300]
        r['pageerrors'] = logs; r['seconds'] = round(time.time() - t0, 1)
        r['pass'] = r['front'] > 40 and r['back'] > 40 and r['wrong_front'] < 8 and r['wrong_back'] < 8 and not logs and 'error' not in r
        out[key] = r; print(('PASS ' if r['pass'] else 'FAIL ') + key, {k: r[k] for k in ['front', 'wrong_front', 'back', 'wrong_back', 'seconds']}, r.get('error', ''), flush=True)
        ctx.close(); json.dump(out, open(RES, 'w'), indent=1)
    b.close()
print(sum(v['pass'] for v in out.values()), '/', len(out))
