"""n810 · Kura against the HIG: Playing haptics, Printing, Ratings and reviews (round 11 of Kura's own pass).

Same setup as t800 to t809: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace. Printing is played the way the browser does it: beforeprint, print
media, afterprint. The camera is a canvas standing in for one."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
CAMERA = """window.MediaDevices&&Object.defineProperty(MediaDevices.prototype,'getUserMedia',{configurable:true,writable:true,value:async function(){const c=document.createElement('canvas');c.width=640;c.height=480;
  const x=c.getContext('2d');let n=0;setInterval(()=>{x.fillStyle=n++%2?'#334':'#445';x.fillRect(0,0,640,480);},100);return c.captureStream(10);}});"""
BEFORE = "window.dispatchEvent(new Event('beforeprint'))"
AFTER = "window.dispatchEvent(new Event('afterprint'))"
ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'

async def k810(br, hash='#inventory', dark=False, touch=False):
    opts = dict(viewport={'width': 1440, 'height': 900}, service_workers='block', timezone_id='America/New_York', locale='en-US', color_scheme='dark' if dark else 'light')
    if touch and ENGINE == 'chromium': opts.update(viewport={'width': 412, 'height': 900}, has_touch=True, is_mobile=True, user_agent=ANDROID, device_scale_factor=2)
    ctx = await br.new_context(**opts)
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'dark' if dark else 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE + CAMERA)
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

@section(id='t810', title="n810 · Kura: Playing haptics, Printing, Ratings and reviews (⌘P prints the page or the open sheet on white paper instead of a blank page, Print… buttons, ⌘P in Keyboard shortcuts, one vibration per read that can be turned off, no rating prompts)",
         apps=['kura'], topics=['printing', 'haptics', 'ratings', 'hig'], engines=('chromium', 'webkit'))
async def s_t810(br):
    ctx, pg, errs = await k810(br, '#inventory', dark=True)
    await pg.evaluate(BEFORE); await pg.wait_for_timeout(300)
    a = await pg.evaluate("(()=>{const p=document.querySelector('.kura-printout');return p?[p.querySelector('.kura-printout-meta').textContent.split(' · ')[0], p.textContent.includes('Examination gloves'), p.querySelectorAll('button,input,select,.pv-button').length, document.title]:null;})()")
    ok("t810 ⌘P on a page prints the page (it printed a blank page): its rows, without buttons or fields, the window named for it", bool(a) and a[0] == 'Inventory' and a[1] and a[2] == 0 and a[3] == 'Inventory · Kura', a)
    await pg.emulate_media(media='print')
    b = await pg.evaluate("(()=>{const p=document.querySelector('.kura-printout');if(!p)return null;return [getComputedStyle(p).display, getComputedStyle(p.querySelector('td')).color, getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.querySelector('body > :not(.kura-printout):not(script)')).display];})()")
    await pg.emulate_media(media='screen')
    ok("t810 printed from dark: dark ink on white paper, and only the printout", bool(b) and b[0] == 'block' and b[1] == 'rgb(17, 17, 17)' and b[2] == 'rgb(255, 255, 255)' and b[3] == 'none', b)
    await pg.evaluate(AFTER); await pg.wait_for_timeout(300)
    c = await pg.evaluate("[document.querySelectorAll('.kura-printout').length, document.title]")
    ok("t810 after printing the printout is gone and the window's name is back", c == [0, 'Inventory · Kura'], c)
    await pg.get_by_role('searchbox', name='Search inventory').fill('gauze'); await pg.wait_for_timeout(700)
    await pg.evaluate(BEFORE); await pg.wait_for_timeout(300)
    d = await pg.evaluate("(()=>{const p=document.querySelector('.kura-printout');if(!p)return null;return [p.querySelector('.kura-printout-meta').textContent.split(' · Printed')[0], p.textContent.includes('Sterile gauze'), p.textContent.includes('Examination gloves')];})()")
    await pg.evaluate(AFTER); await pg.wait_for_timeout(300)
    ok("t810 a search prints its matches, and says what was searched", d == ['Inventory · “gauze”', True, False], d)
    await pg.get_by_role('searchbox', name='Search inventory').fill(''); await pg.wait_for_timeout(700)
    await pg.locator('.kura-main table tbody tr').first.click(); await pg.wait_for_timeout(1200)
    await pg.evaluate(BEFORE); await pg.wait_for_timeout(300)
    await pg.emulate_media(media='print')
    e = await pg.evaluate("(()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();const vis=s=>[...d.querySelectorAll(s)].filter(x=>getComputedStyle(x).display!=='none').length;return [d.classList.contains('printing'), getComputedStyle(d).display, vis('.pv-button,.pv-icon-button,[role=tablist]'), document.title];})()")
    await pg.emulate_media(media='screen')
    await pg.evaluate(AFTER); await pg.wait_for_timeout(300)
    e2 = await pg.evaluate("[document.querySelectorAll('dialog.printing').length, document.title]")
    ok("t810 with a sheet open, ⌘P prints that sheet, without its buttons or tabs, named for it", e[:3] == [True, 'block', 0] and e[3] == 'Examination gloves · Kura' and e2[0] == 0 and e2[1] in ('Examination gloves · Kura', 'Inventory · Kura'), [e, e2])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    await pg.evaluate("location.hash='#locations'"); await pg.wait_for_timeout(1300)
    await pg.locator('.kura-main').get_by_role('button', name='QR labels').click(); await pg.wait_for_timeout(900)
    f = await pg.evaluate("(()=>{const b=[...document.querySelectorAll('dialog[open] .form-actions button')].pop();return [b.textContent.trim(), b.innerHTML.includes('M7 13h10v8H7z')];})()")
    ok("t810 a Print button says it opens a dialog and shows a printer (it showed the download arrow)", f == ['Print 4 labels…', True], f)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    await pg.keyboard.press('Shift+Slash'); await pg.wait_for_timeout(700)
    g = await pg.evaluate("[...document.querySelectorAll('dialog[open] .kura-keys dt')].map(x=>[...x.childNodes].map(n=>n.textContent.trim()).filter(Boolean).join(' '))")
    ok("t810 Keyboard shortcuts lists printing", 'Ctrl+P' in g, g)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    h = await pg.evaluate("/rate kura|rate this app|leave a review|app store/i.test(document.body.innerText)")
    ok("t810 Kura never asks for a rating", h is False, h)
    await pg.evaluate("location.hash='#scan'"); await pg.wait_for_timeout(1300)
    await pg.get_by_role('button', name='Scan with camera').click(); await pg.wait_for_timeout(1500)
    i = await pg.evaluate("document.querySelectorAll('.cam-vibrate').length")
    ok("t810 on a computer, Scan with camera has no Vibrate switch", i == 0, i)
    ok("t810 no page errors", not errs, errs[:3])
    await ctx.close()
    # haptics: one vibration per read, on a phone that vibrates, and a switch to turn it off
    src = await (await br.new_context()).new_page()
    await src.goto(f'http://127.0.0.1:{PORT}/kura/src/app.js'); app = await src.evaluate("document.body.innerText")
    await src.goto(f'http://127.0.0.1:{PORT}/kura/src/camera.js'); cam = await src.evaluate("document.body.innerText")
    await src.context.close()
    ok("t810 a read vibrates once (it vibrated twice), and only while Vibrate is on", 'navigator.vibrate' not in app and cam.count('navigator.vibrate') == 1 and 'if (vibrateOn()) navigator.vibrate' in cam, [app.count('navigator.vibrate'), cam.count('navigator.vibrate')])
    if ENGINE == 'chromium':
        ctx, pg, errs = await k810(br, '#scan', touch=True)
        await pg.get_by_role('button', name='Scan with camera').click(); await pg.wait_for_timeout(1500)
        j0 = await pg.evaluate("(()=>{const b=document.querySelector('.cam-vibrate');return b?[b.textContent.trim(),b.getAttribute('aria-pressed')]:null;})()")
        await pg.locator('.cam-vibrate').click(); await pg.wait_for_timeout(300)
        j1 = await pg.evaluate("[document.querySelector('.cam-vibrate').getAttribute('aria-pressed'), localStorage.getItem('kura:v1:vibrate')]")
        ok("t810 on a phone that vibrates, Scan with camera has Vibrate, on by default, and it turns off for this device", j0 == ['Vibrate', 'true'] and j1 == ['false', 'off'], [j0, j1])
        await ctx.close()
    else:
        ok("t810 Safari doesn't vibrate, so there's no Vibrate switch to show (checked in Chromium)", True)
