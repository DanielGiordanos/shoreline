"""n808 · Kura against the HIG: Managing notifications, Modality, Multitasking (round 9 of Kura's own pass).

Same setup as t800 to t807: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace. The camera is a canvas standing in for one; a background tab is
document.hidden and visibilitychange, set by the check."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
CAMERA = """window.MediaDevices&&Object.defineProperty(MediaDevices.prototype,'getUserMedia',{configurable:true,writable:true,value:async function(){const c=document.createElement('canvas');c.width=640;c.height=480;
  const x=c.getContext('2d');let n=0;setInterval(()=>{x.fillStyle=n++%2?'#334':'#445';x.fillRect(0,0,640,480);},100);return c.captureStream(10);}});"""
BLOCKED = "try{Object.defineProperty(Notification,'permission',{get:()=>'denied'});Notification.requestPermission=async()=>'denied';}catch(e){};window.PushManager=window.PushManager||function(){};"
HIDE = """(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'));})"""
OPEN = "[...document.querySelectorAll('dialog[open]')].map(d=>(d.querySelector('h2')||{}).textContent)"
FOCUS = "[document.activeElement.tagName, (document.activeElement.textContent||'').trim().slice(0,30), document.activeElement.name||'', document.activeElement.value||'']"

async def k808(br, hash='#locations', init=''):
    ctx = await br.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block', timezone_id='America/New_York', locale='en-US')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE + init)
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        elif u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs

async def add_location(pg, typed=None):
    await pg.locator('.kura-main').get_by_role('button', name='Add location').first.click(); await pg.wait_for_timeout(700)
    if typed: await pg.get_by_label('Location name').fill(typed); await pg.wait_for_timeout(200)

async def close_all(pg):
    await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>{delete d.dataset.dirty;d.close();})"); await pg.wait_for_timeout(500)

@section(id='t808', title="n808 · Kura: Managing notifications, Modality, Multitasking (Cancel asks before throwing typing away, one sheet at a time, leaving with typing asks, a message waits while Kura is in the background, the camera comes back, blocked notifications say where to allow them)",
         apps=['kura'], topics=['notifications', 'modality', 'multitasking', 'sheets', 'camera', 'hig'], engines=('chromium', 'webkit'))
async def s_t808(br):
    ctx, pg, errs = await k808(br, '#locations', CAMERA)
    # Modality
    await add_location(pg, 'Probe shelf')
    await pg.locator('dialog[open]').get_by_role('button', name='Cancel').click(); await pg.wait_for_timeout(600)
    a = [await pg.evaluate(OPEN), await pg.evaluate(FOCUS)]
    ok("t808 Cancel after typing asks “Discard your changes?”, with Keep editing focused", a[0] == ['Add location', 'Discard your changes?'] and a[1][1] == 'Keep editing', a)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(600)
    b = [await pg.evaluate(OPEN), await pg.evaluate("document.querySelector('dialog[open] input[name=name]')?.value ?? (document.querySelector('dialog[open]') && [...document.querySelectorAll('dialog[open] input')].map(i=>i.value).join('|'))")]
    ok("t808 Return keeps editing: the sheet and its typing stay", b[0] == ['Add location'] and 'Probe shelf' in str(b[1]), b)
    await pg.locator('dialog[open]').last.get_by_role('button', name='Cancel').click(); await pg.wait_for_timeout(600)
    if await pg.locator('dialog.kura-alert').count(): await pg.locator('dialog.kura-alert').get_by_role('button', name='Discard').click(); await pg.wait_for_timeout(800)
    c = [await pg.evaluate(OPEN), await pg.evaluate("document.querySelector('.kura-main').textContent.includes('Probe shelf')")]
    ok("t808 Discard closes the sheet and saves nothing", c == [[], False], c)
    await add_location(pg)
    await pg.locator('dialog[open]').get_by_role('button', name='Cancel').click(); await pg.wait_for_timeout(600)
    d = await pg.evaluate(OPEN)
    ok("t808 Cancel with nothing typed closes at once", d == [], d)
    await add_location(pg, 'Probe shelf')
    await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(800)
    e = [await pg.evaluate(OPEN), await pg.evaluate(FOCUS)]
    ok("t808 Ctrl+K over a sheet with typing waits: no Search on top, focus stays in the sheet", e[0] == ['Add location'] and e[1][3] == 'Probe shelf', e)
    f = await pg.evaluate("(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;})()")
    await close_all(pg)
    f2 = await pg.evaluate("(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;})()")
    ok("t808 reloading or closing with typing in a sheet asks first; with no sheet, it doesn't", [f, f2] == [True, False], [f, f2])
    await add_location(pg)
    await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(900)
    g = [await pg.evaluate(OPEN), await pg.evaluate("document.activeElement.getAttribute('aria-label')")]
    ok("t808 Ctrl+K over a sheet without typing closes it, then opens Search: one sheet at a time", g == [['Search'], 'Search Kura'], g)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600); await close_all(pg)
    # Multitasking: a message while Kura is in the background
    await add_location(pg, 'Probe shelf away')
    await pg.evaluate(HIDE + '(true)')
    await pg.locator('dialog[open]').get_by_role('button', name='Save').click(); await pg.wait_for_timeout(8500)
    h = await pg.evaluate("[...document.querySelectorAll('.pv-toast')].map(t=>t.textContent.trim())")
    ok("t808 a message that arrives while Kura is in the background waits (still there after 8 s)", h == ['Location saved.'], h)
    await pg.evaluate(HIDE + '(false)'); await pg.wait_for_timeout(2500)
    h2 = await pg.evaluate("document.querySelectorAll('.pv-toast').length")
    await pg.wait_for_timeout(5000)
    h3 = await pg.evaluate("document.querySelectorAll('.pv-toast').length")
    ok("t808 back in Kura, the message stays a few seconds, then leaves", [h2, h3] == [1, 0], [h2, h3])
    i = await pg.evaluate("[document.getElementById('pv-toast-region')?.getAttribute('aria-label')]")
    ok("t808 Kura's own messages are “Messages”, not notifications", i == ['Messages'], i)
    # Multitasking: the camera
    await pg.evaluate("location.hash='#scan'"); await pg.wait_for_timeout(1500)
    await pg.get_by_role('button', name='Scan with camera').click(); await pg.wait_for_timeout(3000)
    CAM = "[(document.querySelector('.cam-status')||{}).textContent, !!(document.querySelector('.cam-video')||{}).srcObject]"
    j0 = await pg.evaluate(CAM)
    await pg.evaluate(HIDE + '(true)'); await pg.wait_for_timeout(800)
    j1 = await pg.evaluate(CAM)
    await pg.evaluate(HIDE + '(false)'); await pg.wait_for_timeout(3000)
    j2 = await pg.evaluate(CAM)
    ok("t808 the camera stops while Kura is in the background and says so", j0 == ['Point the camera at the barcode', True] and j1 == ['Camera paused while Kura is in the background.', False], [j0, j1])
    ok("t808 coming back, the camera starts again", j2 == ['Point the camera at the barcode', True], j2)
    await close_all(pg)
    ok("t808 no page errors", not errs, errs[:3])
    await ctx.close()
    # Managing notifications: blocked in this browser
    ctx, pg, errs = await k808(br, '#settings', BLOCKED)
    await pg.wait_for_timeout(2000)
    k = await pg.evaluate("(()=>{const c=document.querySelector('.brief-card');return c?[c.querySelector('[role=status]').textContent,[...c.querySelectorAll('button')].map(b=>b.textContent.trim())]:null;})()")
    ok("t808 with notifications blocked, the brief card says where to allow them and offers Check again, not a button that can only fail",
       bool(k) and 'browser’s settings' in k[0] and 'Check again' in k[1] and 'Turn on for this device' not in k[1], k)
    await ctx.close()
