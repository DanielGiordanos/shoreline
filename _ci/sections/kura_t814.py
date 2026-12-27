"""n814 · Kura against the HIG: Column views, Disclosure controls, Labels (round 15 of Kura's own pass).

Same setup as t800 to t813: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, re, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"

async def k814(br, hash='#overview'):
    ctx = await br.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block', timezone_id='America/New_York', locale='en-US')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE)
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

TRI = """(e=>{const s=e.matches('details')?e.querySelector('summary'):e;const b=getComputedStyle(s,'::before');const r=s.getBoundingClientRect();return [s.innerText.replace(/\\n/g,' ').trim(), b.borderRightWidth!=='0px'&&b.content!=='none'?(b.transform.startsWith('matrix(0.707107, -0.7')?'in':b.transform.startsWith('matrix(0.707107, 0.7')?'down':b.transform):'none', getComputedStyle(s,'::after').content, r.height>=28]})"""
COL = "(s=>{const e=document.querySelector(s);return e?getComputedStyle(e).color:null})"
INK, SEC, MUT = 'rgb(27, 32, 51)', 'rgb(58, 65, 87)', 'rgb(99, 107, 130)'

async def tri(pg, sel):
    """closed, open, closed again: the label, which way the triangle points, its height"""
    l = pg.locator(sel).first; out = []
    if not await l.count(): return out
    hit = l.locator('summary') if await l.evaluate("e=>e.tagName==='DETAILS'") else l
    for i in range(3):
        await pg.wait_for_timeout(400); out.append(await l.evaluate(TRI))
        if i < 2: await hit.click()
    return out
def good(t, label): return len(t) == 3 and all(x[0].startswith(label) and x[2] == 'none' and x[3] for x in t) and [x[1] for x in t] == ['in', 'down', 'in']

async def drag(pg, l):
    b = await l.bounding_box(); y = b['y'] + b['height'] / 2
    await pg.mouse.move(b['x'] + 17, y); await pg.mouse.down(); await pg.mouse.move(b['x'] + 90, y, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(700)
    return await pg.evaluate("[String(getSelection()).trim().length>3, document.querySelectorAll('dialog[open]').length]")

@section(id='t814', title="n814 · Kura: Column views, Disclosure controls, Labels (one disclosure triangle that says what it holds, the areas at par stay open, a row's words can be selected, colour follows importance)",
         apps=['kura'], topics=['disclosure', 'labels', 'hig'], engines=('chromium', 'webkit'))
async def s_t814(br):
    ctx, pg, errs = await k814(br, '#activity')
    await pg.locator('.kura-main .kl-row').first.click(); await pg.wait_for_timeout(1000)
    a = await tri(pg, 'dialog[open] .kura-raw')
    ok("t814 Full record has Kura's triangle, 28 pt to press (the browser's own, 20 pt)", good(a, 'Full record'), a)
    a = await pg.evaluate("[...document.querySelectorAll('dialog[open] .kura-raw dt')].map(x=>x.textContent)")
    ok("t814 the record's labels are words people use (Quantity micros, Metadata)", 'Quantity micros' not in a and 'Metadata' not in a and 'Details' in a and 'Quantity' in a, a)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    await pg.evaluate("location.hash='#replenish'"); await pg.wait_for_timeout(1500)
    await pg.locator('.kura-main .kl-row').first.click(); await pg.wait_for_timeout(1000)
    a = await tri(pg, 'dialog[open] .kura-why')
    ok("t814 a suggestion's reasons say what they are, triangle first (Why? with a mark after it)", good(a, 'Why Kura suggests this'), a)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1500)
    c = [await pg.evaluate(COL + "('.row-name strong')"), await pg.evaluate(COL + "('.row-name small')"), await pg.evaluate(COL + "('.kq-u')"), await pg.evaluate(COL + "('.kura-main .pv-table th')")]
    ok("t814 names are primary; codes, units and headings secondary (they were in the muted colour)", c == [INK, SEC, SEC, SEC], c)
    r = await drag(pg, pg.locator('.kura-main table tbody tr').first.locator('td').last)
    ok("t814 dragging across a row's words selects them (it opened the item)", r == [True, 0], r)
    await pg.mouse.click(700, 280); await pg.wait_for_timeout(300)
    await pg.locator('.kura-main table tbody tr').first.locator('td').last.click(); await pg.wait_for_timeout(1000)
    r = await pg.evaluate("document.querySelectorAll('dialog[open]').length")
    ok("t814 a plain click on a row still opens it", r == 1, r)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    await pg.evaluate("location.hash='#vendors'"); await pg.wait_for_timeout(1500)
    await pg.locator('.kura-main button', has_text='Add vendor').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open]').last.get_by_label('Vendor name').fill('Harbor Vet Supply')
    await pg.locator('dialog[open] button[type=submit]').last.click(); await pg.wait_for_timeout(1500)
    d = await pg.evaluate("[...document.querySelectorAll('.kura-main td')].filter(x=>x.textContent.trim()==='—').map(x=>getComputedStyle(x).color)")
    ok("t814 a dash for what isn't there is muted (it was in the colour of a value)", len(d) > 0 and set(d) == {MUT}, d)
    # Surgery back to par: three areas are fine, so they fold into one row
    await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1500)
    await pg.locator('.kura-main table tbody tr', has_text='IV extension set').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open] .choice-card', has_text='Add').first.click(); await pg.wait_for_timeout(1000)
    q = pg.locator('dialog[open]').last
    w = q.get_by_label(re.compile('^(Location|Location / from)( \\*)?$'))   # n818 says Location
    await w.select_option(value=await w.evaluate("e=>[...e.options].find(o=>o.text.includes('Surgery')).value"))
    await q.get_by_label('Quantity').first.fill('60'); await q.get_by_label('New lot code').fill('DEMO-20'); await q.get_by_label('Expiration').fill('2029-06-30')
    await pg.locator('dialog[open] button[type=submit]').last.click(); await pg.wait_for_timeout(2500)
    for _ in range(3):
        if await pg.locator('dialog[open]').count(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    await pg.evaluate("location.hash='#overview'"); await pg.wait_for_timeout(2500)
    f = await tri(pg, '.kura-main .ovx-fold')
    ok("t814 the areas at par open from a triangle (Show and Hide sat across the card)", good(f, '3 areas at par') and 'Show' not in f[0][0], f)
    g = None
    if f:
        await pg.locator('.ovx-fold').click(); await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1200); await pg.evaluate("location.hash='#overview'"); await pg.wait_for_timeout(1800)
        g = await pg.evaluate("(()=>{const b=document.querySelector('.ovx-fold');const l=document.getElementById(b.getAttribute('aria-controls')||'');return [b.getAttribute('aria-expanded'), !!l&&!l.hidden, b.title]})()")
    ok("t814 they stay open when the Overview redraws, and VoiceOver hears which list opens (every redraw closed them)", g == ['true', True, 'Hide the areas at par'], g)
    await pg.locator('.kura-main button[aria-label*="Alerts"]').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open] button', has_text='Seen').first.click(); await pg.wait_for_timeout(1800)
    await pg.locator('.kura-main button[aria-label*="Alerts"]').first.click(); await pg.wait_for_timeout(1000)
    h = await tri(pg, 'dialog[open] .ovx-alerts-seen')
    ok("t814 the alerts already seen are named, with Kura's triangle (1 seen)", good(h, '1 seen alert'), h)
    ok("t814 no page errors", not errs, errs)
    await ctx.close()
