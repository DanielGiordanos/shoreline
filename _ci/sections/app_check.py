"""App Check (Dec 13 2026; security audit of Dec 7, finding M1: the public check-in and family-message writes have no bot
protection). Every page that uses the database loads /assets/pvx-appcheck.js with the App Check library, right after Firebase's
app library: with a site key, App Check starts with the app, before the first request to the database; with none (today), nothing
starts and nothing extra is asked of Google. Treatment Sheets' own Firebase build does the same from the same key."""
import os, re, subprocess
from core import ok, section, until, PORT, INIT, FAKE, WRAP, SEED

HERE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
USER = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
PAGES = sorted(f for f in subprocess.run(['git', '-C', HERE, 'ls-files', '*.html'], capture_output=True, text=True).stdout.split()
               if not f.startswith(('_', 'security/', 'directory-probe/')) and re.search(r'firebase-app-compat\.js', open(os.path.join(HERE, f), encoding='utf-8').read()))
# the fake Firebase gains App Check: write down, in order, when App Check starts and when the database is first used
STUB = """(function(){ var log=window.__acLog=[]; var fb=window.firebase; if(!fb) return;
  function P(k){ this.k=k; } var ac=function(){ return { activate:function(p,auto){ log.push('activate:'+(p&&p.k)+':'+auto); } }; };
  ac.ReCaptchaEnterpriseProvider=P; fb.appCheck=ac; var fs=fb.firestore, first=true;
  fb.firestore=function(){ if(first){ first=false; log.push('firestore'); } return fs.apply(this,arguments); };
  for(var k in fs) fb.firestore[k]=fs[k]; })();"""
KEY = "window.__pvxAppCheckKey='test-site-key';"


def url(f):
    return '/' + (f[:-len('index.html')] if f.endswith('index.html') else f)


async def open_page(br, f, key):
    c = await br.new_context(viewport={'width': 1280, 'height': 800})
    for s in (INIT.replace('@@USER@@', USER).replace('@@SEED@@', SEED), FAKE, WRAP, STUB, KEY if key else ''):
        if s: await c.add_init_script(s)
    hits = []
    async def route(r):
        u = r.request.url
        if 'recaptcha' in u: hits.append(u); await r.fulfill(status=204, body=''); return
        if u.startswith('https://www.gstatic.com/') or u.startswith('https://cdn.jsdelivr.net/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        elif u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        else: await r.fulfill(status=204, body='')
    await c.route('**/*', route)
    p = await c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x)[:160]))
    await p.goto(f'http://127.0.0.1:{PORT}{url(f)}'); await p.wait_for_timeout(2200)
    return c, p, e, hits


@section(id='app-check', title='App Check · every page that uses the database starts it before the first request when a site key is set, and nothing when not; Treatment’s own Firebase build too',
         apps=['flow', 'treatment', 'directory', 'sgvp', 'checkin'], topics=['security'], engines=('chromium',))
async def s_app_check(br):
    ok(f'{len(PAGES)} pages load Firebase’s app library, and every one loads App Check right after it',
       len(PAGES) > 30 and all(re.search(r'firebase-app-compat\.js[^>]*>\s*</script>\s*<script[^>]*firebase-app-check-compat\.js[^>]*>\s*</script>\s*<script[^>]*/assets/pvx-appcheck\.js', open(os.path.join(HERE, f), encoding='utf-8').read()) for f in PAGES),
       [f for f in PAGES if 'pvx-appcheck.js' not in open(os.path.join(HERE, f), encoding='utf-8').read()])
    tr = open(os.path.join(HERE, 'treatment', 'index.html'), encoding='utf-8').read()
    ok('Treatment Sheets loads the App Check settings before its own Firebase build', tr.index('<script defer src="/assets/pvx-appcheck.js">') < tr.index('<script defer src="firebase-lite.js?v='))
    late, never, errs = [], [], []
    for f in PAGES:
        c, p, e, hits = await open_page(br, f, True)
        log = await p.evaluate('window.__acLog||[]')
        if 'firestore' in log:
            if not log or not log[0].startswith('activate:test-site-key:true'): late.append(f + ' ' + ' '.join(log[:3]))
        elif not any(x.startswith('activate:test-site-key') for x in log): never.append(f)
        if [x for x in e if 'cb is not a function' not in x and 'collectionGroup' not in x and 'firebasejs/10.12.0' not in x]:   # Scheduling’s module (another project) is stubbed here
            errs.append(f + ': ' + e[0])
        await c.close()
    ok('With a site key, App Check starts with the app, before the first use of the database, on every page (refreshing its token itself)', not late and not never, (late[:4], never[:4]))
    ok('…and no page shows an error', not errs, errs[:3])
    quiet = []
    for f in ('index.html', 'checkin/index.html', 'track.html', 'directory/index.html', 'sgvp/index.html'):
        c, p, e, hits = await open_page(br, f, False)
        if await p.evaluate('window.__acLog||[]') != (['firestore'] if 'firestore' in await p.evaluate('window.__acLog||[]') else []) or hits: quiet.append(f)
        await c.close()
    ok('With no site key (today), App Check doesn’t start and nothing is asked of reCAPTCHA', not quiet, quiet)

    # the real libraries, not the suite's fake: Firebase's compat files + this loader, and Treatment's own build
    async def real(src_tags, key):
        c = await br.new_context(); hits = []
        async def route(r):
            u = r.request.url
            if 'recaptcha' in u: hits.append(u); await r.fulfill(status=200, content_type='application/javascript', body=''); return
            if u.startswith('http://127.0.0.1:%d/__ac.html' % PORT):
                await r.fulfill(status=200, content_type='text/html', body='<!doctype html>' + ("<script>window.PVX_APPCHECK={siteKey:'%s'}</script>" % key) + src_tags
                    + "<script>firebase.initializeApp({apiKey:'x',projectId:'demo-ac',appId:'1:1:web:1'});</script><body><p>page</p></body>"); return
            if u.startswith(f'http://127.0.0.1:{PORT}/assets/vendor/'):
                await r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(HERE, u.split(str(PORT) + '/')[1].split('?')[0]), 'rb').read()); return
            if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_(); return
            await r.fulfill(status=204, body='')
        await c.route('**/*', route); p = await c.new_page(); e = []; p.on('pageerror', lambda x: None if 'recaptcha' in str(x).lower() else e.append(str(x)[:160]))   # reCAPTCHA's script is served empty here
        await p.goto(f'http://127.0.0.1:{PORT}/__ac.html'); await p.wait_for_timeout(2500)
        body = await p.evaluate("[document.body && document.body.tagName, document.body && document.body.textContent]"); await c.close()
        return hits, e + ([] if body == ['BODY', 'page'] else ['the page body was touched: ' + str(body)])
    COMPAT = '<script src="/assets/vendor/firebase-10.12.5/firebase-app-compat.js"></script><script src="/assets/vendor/firebase-10.12.5/firebase-app-check-compat.js"></script><script src="/assets/pvx-appcheck.js"></script>'
    LITE = '<script src="/treatment/firebase-lite.js"></script>'
    for name, tags in (('Firebase’s own libraries', COMPAT), ('Treatment’s Firebase build', LITE)):
        on, e1 = await real(tags, 'test-site-key'); off, e2 = await real(tags, '')
        ok(f'{name} · with a key, starting the app asks reCAPTCHA Enterprise for its script (App Check really starts); with none, it doesn’t',
           any('recaptcha/enterprise.js' in u for u in on) and not off and not e1 and not e2, (on[:1], off[:1], e1[:1], e2[:1]))
