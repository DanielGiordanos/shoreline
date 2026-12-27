"""n803 · Kura against the HIG: Motion, Privacy, SF Symbols (round 4 of Kura's own pass).

Same setup as t800 to t802: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio, re
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEV = {'mac': ((1440, 900), False), 'iphone': ((390, 844), True)}
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
# what Kura asks the browser for, logged instead of granted
ASKS = """(function(){ window.__asks=[]; var log=function(k){ window.__asks.push(k); };
 try{ var md=navigator.mediaDevices; if(md&&md.getUserMedia){ md.getUserMedia=function(){ log('camera'); return Promise.reject(Object.assign(new Error('t803'),{name:'NotAllowedError'})); }; } }catch(e){}
 try{ if(window.Notification) Notification.requestPermission=function(){ log('notifications'); return Promise.resolve('default'); }; }catch(e){}
 try{ if(navigator.geolocation) navigator.geolocation.getCurrentPosition=function(){ log('location'); }; }catch(e){} })();"""
NOGL = "(function(){var g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t){if(/webgl/.test(t))return null;return g.apply(this,arguments);};})();"
ANIMS = """(sel)=>document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.matches&&a.effect.target.matches(sel)).map(a=>{const t=a.effect.getComputedTiming();
  const kf=a.effect.getKeyframes?a.effect.getKeyframes():[];return {n:a.animationName||'', dur:Math.round(t.duration||0), delay:Math.round(t.delay||0), it:t.iterations, moves:kf.some(k=>k.transform&&k.transform!=='none')};})"""
COPY = """()=>new Promise(r=>{const q=indexedDB.open('kura-web-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('db');
  q.onsuccess=()=>{const t=q.result.transaction('db').objectStore('db').getAllKeys();t.onsuccess=()=>{q.result.close();r(t.result.map(String));};t.onerror=()=>r(null);};q.onerror=()=>r(null);})"""
TOAST = """async()=>{const v=[...performance.getEntriesByType('resource')].map(r=>r.name).find(n=>/ui\\/components\\.js\\?v=/.test(n));
  const c=await import(v); c.Toast({message:'Saved (t803)'});}"""

async def k803(br, device='mac', motion='no-preference', hash='#overview', init='', grant=False):
    vp, touch = DEV[device]
    mobile = touch and ENGINE == 'chromium' and device == 'iphone'
    ctx = await br.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=touch, is_mobile=mobile, device_scale_factor=2 if touch else 1,
                               service_workers='block', timezone_id='America/New_York', locale='en-US', reduced_motion=motion)
    if grant: await ctx.grant_permissions(['camera'], origin=f'http://127.0.0.1:{PORT}')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE + init)
    outside = []
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        else:
            outside.append((r.request.resource_type, u.split('?')[0]))
            if u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
            else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs, outside

async def gauze(pg, device):
    if device == 'iphone': await pg.locator('.inventory-mobile-row .link-button, .inventory-mobile-row button').filter(has_text='Sterile gauze').first.click()
    else: await pg.locator('.kura-main tbody tr').filter(has_text='Sterile gauze').first.click()

@section(id='t803', title="n803 · Kura: Motion, Privacy, SF Symbols (Sign out leaves nothing on the screen or on the device, Firebase from the site, the camera waits for a tap, sheets don't keep entries, messages fade up, Reduce Motion fades, the Overview's entrance plays once, Back has its chevron)",
         apps=['kura'], topics=['motion', 'privacy', 'icons', 'hig'], engines=('chromium', 'webkit'))
async def s_t803(br):
    # ── Privacy: where Firebase comes from ──
    idx = open(os.path.join(BUILD, 'kura', 'index.html'), encoding='utf-8').read()
    sw = open(os.path.join(BUILD, 'kura', 'sw.js'), encoding='utf-8').read()
    fb = re.findall(r'<script src="([^"]*firebase[^"]*)"', idx)
    ok('t803: Firebase comes from the site\'s own copy (/assets/vendor/firebase-10.12.5/), as Flow, Rounds and Grid', len(fb) == 3 and all(s.startswith('/assets/vendor/firebase-10.12.5/') for s in fb), fb)
    m = re.search(r'const FIREBASE_JS = /(.+?)/;', sw)
    keeps = bool(m) and re.search(m.group(1).replace('\\/', '/'), '/assets/vendor/firebase-10.12.5/firebase-app-compat.js') is not None and 'gstatic' not in sw
    ok("t803: the service worker keeps the site's Firebase copy for opening without a connection (it kept Google's)", keeps, m and m.group(0))

    # ── Privacy: Sign out with an item open; the device copy; opening again ──
    ctx, pg, errs, outside = await k803(br, 'mac', hash='#inventory')
    ok('t803: no script comes from another site', not [u for t, u in outside if t == 'script'], outside[:4])
    await gauze(pg, 'mac'); await pg.wait_for_timeout(1000)
    before = await pg.evaluate(COPY)
    await pg.evaluate("document.querySelector('.kura-logout').click()"); await pg.wait_for_timeout(2500)
    left = await pg.evaluate("({dialogs:document.querySelectorAll('dialog').length, item:(document.body.textContent.match(/Sterile gauze|K-1002|KURA1002/g)||[]).length, toasts:document.querySelectorAll('.pv-toast').length})")
    ok('t803: Sign out with an item open leaves no sheet or drawer, and nothing of the item in the page', left == {'dialogs': 0, 'item': 0, 'toasts': 0}, left)
    reached = []
    for _ in range(8):
        await pg.keyboard.press('Tab'); reached.append(await pg.evaluate("(document.activeElement&&document.activeElement.closest('dialog'))?'dialog':(document.activeElement||{}).tagName"))
    ok("t803: after Sign out, Tab never reaches the item's buttons", 'dialog' not in reached, reached)
    sign = await pg.evaluate("[...document.querySelectorAll('input')].map(i=>i.type+':'+i.getAttribute('autocomplete'))")
    ok('t803: the sign-in fields keep email and current-password for password managers', 'email:username' in sign and 'password:current-password' in sign, sign)
    after = await pg.evaluate(COPY)
    ok("t803: Sign out empties this device's copy of the inventory (kura-web-v1), as it already removed Kura's snapshots", before and after == [], (before, after))
    pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
    await pg2.goto(f'http://127.0.0.1:{PORT}/kura/#inventory'); await pg.close(); pg = pg2
    back = await until(pg, READY, 90000); await pg.wait_for_timeout(1500)
    rows = await pg.evaluate("document.querySelectorAll('.kura-main tbody tr').length")
    await pg.wait_for_timeout(3500); again = await pg.evaluate(COPY)
    ok('t803: opening Kura again afterwards reads the inventory from Firebase and keeps a new copy', back and rows == 8 and again == ['shoreline:u-daniel'], (back, rows, again))

    # ── Privacy: fields in sheets ──
    await pg.get_by_role('button', name='Add item').first.click(); await pg.wait_for_timeout(1000)
    ac = await pg.evaluate("[...document.querySelectorAll('dialog[open] input, dialog[open] textarea, dialog[open] select')].map(f=>f.getAttribute('autocomplete'))")
    ok("t803: fields in a sheet don't keep entries in the browser (autocomplete=off)", ac and all(a == 'off' for a in ac), ac)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)

    # ── Motion: a message fades up; the Overview's entrance plays once ──
    await pg.evaluate(TOAST); await pg.wait_for_timeout(40)
    ta = await pg.evaluate(ANIMS, '.pv-toast')
    ok('t803: a message fades up as it arrives, in 0.2 s', any(a['n'] == 'kura-toast-in' and a['dur'] == 200 for a in ta), ta)
    await pg.evaluate("location.hash='#overview'"); await pg.wait_for_timeout(1500)
    await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1300)
    await pg.evaluate("location.hash='#overview'"); await pg.wait_for_timeout(80)
    ov = [a for a in await pg.evaluate(ANIMS, '.ovx-titlerow, .ovx-grid, .ovx-track i') if a['n']]
    ok("t803: coming back to the Overview, its entrance doesn't play again", not ov, ov[:3])
    ok('t803 no page errors (Mac)', not errs, errs[:3])
    await ctx.close()

    # ── Motion: the 2D room without WebGL ──
    ctx, pg, errs, _ = await k803(br, 'mac', init=NOGL); await pg.wait_for_timeout(800)
    cart = await pg.evaluate("[...document.querySelectorAll('.ovx-cart animateMotion')].map(a=>[a.getAttribute('repeatCount'),a.getAttribute('fill'),a.getAttribute('dur')])")
    ok("t803: without WebGL, the 2D room's cart travels in once and stops (it looped for ever)", cart and all(c[0] == '1' and c[1] == 'freeze' for c in cart), cart)
    await ctx.close()

    # ── Motion: Reduce Motion ──
    ctx, pg, errs, _ = await k803(br, 'mac', motion='reduce', hash='#inventory')
    await gauze(pg, 'mac'); await pg.wait_for_timeout(30)
    dr = await pg.evaluate(ANIMS, 'dialog[open], dialog[open] > .pv-dialog-body')
    ok('t803 Reduce Motion: a drawer fades in (0.15 s) and nothing in it slides', dr and all(a['dur'] <= 150 and not a['moves'] for a in dr) and any(a['n'] == 'kura-fade-in' for a in dr), dr)
    await pg.wait_for_timeout(600); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(40)
    ok('t803 Reduce Motion: Esc closes the drawer at once', await pg.evaluate("document.querySelectorAll('dialog[open]').length") == 0)
    await pg.evaluate(TOAST); await pg.wait_for_timeout(30)
    ta = await pg.evaluate(ANIMS, '.pv-toast')
    ok('t803 Reduce Motion: a message fades (0.15 s) and doesn\'t rise', ta and all(a['dur'] <= 150 and not a['moves'] for a in ta), ta)
    sp = await pg.evaluate("(()=>{const s=document.createElement('span');s.className='kura-spinner';document.body.append(s);const c=getComputedStyle(s);const r=[c.animationName,c.animationIterationCount];s.remove();return r;})()")
    ok('t803 Reduce Motion: the spinner fades in and out instead of standing still', sp == ['kura-breathe', 'infinite'], sp)
    ok('t803 no page errors (Reduce Motion)', not errs, errs[:3])
    await ctx.close()

    # ── Privacy: the camera waits for a tap ──
    ctx, pg, errs, _ = await k803(br, 'iphone', hash='#scan', init=ASKS); await pg.wait_for_timeout(1500)
    asks = await pg.evaluate('window.__asks')
    ok('t803: arriving on Scan on a phone asks for nothing (the camera waits for a tap on Scan with camera)', asks == [], asks)
    await ctx.close()
    if ENGINE == 'chromium':
        ctx, pg, errs, _ = await k803(br, 'iphone', hash='#scan', init=ASKS, grant=True); await pg.wait_for_timeout(1500)
        cam = await pg.evaluate("document.querySelector('dialog[open] h2, dialog[open] .pv-dialog-title')?.textContent||null")
        ok('t803: once the browser lets Kura use the camera, Scan opens it by itself as before', cam == 'Scan with camera', cam)
        await ctx.close()

    # ── SF Symbols: going back ──
    ctx, pg, errs, _ = await k803(br, 'mac', hash='#brief')
    b = await pg.evaluate("""(()=>{const b=[...document.querySelectorAll('button')].find(b=>/Back to Overview/.test(b.textContent));if(!b)return null;const s=b.querySelector('svg');
        return s?{hidden:!!s.closest('[aria-hidden="true"]'),h:s.getBoundingClientRect().height,font:parseFloat(getComputedStyle(b).fontSize),first:b.firstElementChild&&b.firstElementChild.contains(s)}:{svg:false};})()""")
    ok("t803: Morning brief's \"Back to Overview\" carries the back chevron before its words, hidden from VoiceOver, at its text's size", b and b.get('hidden') and b.get('first') and b['h'] <= b['font'] * 1.5, b)
    ok('t803 no page errors (Morning brief)', not errs, errs[:3])
    await ctx.close()
