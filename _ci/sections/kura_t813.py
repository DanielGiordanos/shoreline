"""n813 · Kura against the HIG: Web views, Boxes, Collections (round 14 of Kura's own pass).

Same setup as t800 to t812: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"

async def k813(br, hash='#overview'):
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

UNNAMED = "[...document.querySelectorAll('.kura-main section')].filter(s=>s.offsetParent&&!s.getAttribute('aria-label')&&!s.getAttribute('aria-labelledby')).map(s=>s.className.toString().split(' ').slice(0,2).join('.'))"
NAMES = "[...document.querySelectorAll('.kura-main section[aria-labelledby]')].map(s=>document.getElementById(s.getAttribute('aria-labelledby'))?.textContent.trim())"
MARKED = "[...document.querySelectorAll('.kura-main .kura-changed')].map(r=>[r.tagName, r.className.toString().split(' ')[0], r.innerText.split('\\n')[0], (()=>{const b=r.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight+1})()])"

async def save(pg):
    await pg.locator('dialog[open] button[type=submit]').last.click(); await pg.wait_for_timeout(600)
    m = await pg.evaluate(MARKED)
    for _ in range(8):   # a smooth scroll can still be under way (WebKit is slower)
        if m and all(x[3] for x in m): break
        await pg.wait_for_timeout(200); m = await pg.evaluate(MARKED)
    return m

@section(id='t813', title="n813 · Kura: Web views, Boxes, Collections (every card is named by its title, no list box inside a card, the kits are a list, something just added is shown and outlined)",
         apps=['kura'], topics=['boxes', 'collections', 'hig'], engines=('chromium', 'webkit'))
async def s_t813(br):
    ctx, pg, errs = await k813(br, '#overview')
    await pg.wait_for_timeout(1500)
    a = [await pg.evaluate(UNNAMED), await pg.evaluate(NAMES)]
    ok("t813 the Overview's cards are named by their titles (they were unnamed sections)", a[0] == [] and {'Inventory list', 'Distribution by state', 'Expiring'} <= set(a[1]), a)
    await pg.evaluate("location.hash='#kits'"); await pg.wait_for_timeout(1500)
    b = []
    for name in ('ER crash cart', 'Anesthesia box'):
        await pg.locator('.kura-main button', has_text='New kit').first.click(); await pg.wait_for_timeout(1000)
        if await pg.locator('dialog[open] .kit-line select').first.input_value() == '': await pg.locator('dialog[open] .kit-line select').first.select_option(label='Examination gloves')   # n818: the person chooses
        await pg.locator('dialog[open]').last.get_by_label('Name').fill(name)
        b.append(await save(pg))
    ok("t813 a new kit's card is brought into view and outlined for a moment (nothing marked it)", b == [[['SECTION', 'kit-card', 'ER crash cart', True]], [['SECTION', 'kit-card', 'Anesthesia box', True]]], b)
    await pg.wait_for_timeout(1500)
    c = await pg.evaluate("(()=>{const g=document.querySelector('.kit-grid');return g?[g.getAttribute('role'),g.getAttribute('aria-label'),[...g.children].map(x=>[x.getAttribute('role'),document.getElementById(x.getAttribute('aria-labelledby')||'')?.textContent])]:null})()")
    ok("t813 the kits are a list to VoiceOver, each card an item named by its kit", c == ['list', 'Kits & carts', [['listitem', 'Anesthesia box'], ['listitem', 'ER crash cart']]], c)
    await pg.evaluate("location.hash='#locations'"); await pg.wait_for_timeout(1500)
    await pg.locator('.kura-main button', has_text='Add location').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open]').last.locator('input').first.fill('Isolation ward')
    d = await save(pg)
    ok("t813 a new place is shown and outlined", len(d) == 1 and d[0][2] == 'Isolation ward' and d[0][3], d)
    await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1500)
    await pg.locator('.kura-main button', has_text='Add item').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open]').last.get_by_label('Item name').fill('Zinc oxide cream')
    cu = pg.locator('dialog[open]').last.get_by_label('Counted in')
    if not await cu.input_value(): await cu.fill('tube')
    e = await save(pg)
    ok("t813 a new item's row is shown and outlined", len(e) == 1 and e[0][0] == 'TR' and e[0][2] == 'Zinc oxide cream' and e[0][3], e)
    await pg.evaluate("location.hash='#settings'"); await pg.wait_for_timeout(1500)
    await pg.locator('.kura-main [role=tab]', has_text='Setup').click(); await pg.wait_for_timeout(600)
    f = await pg.evaluate("(()=>{const l=document.querySelector('.pv-card .kl-list');if(!l)return null;const s=getComputedStyle(l);return [s.borderLeftWidth, s.borderRadius, s.backgroundColor, s.boxShadow]})()")
    ok("t813 Getting set up's steps are the card's rows, not a box inside the card", f == ['0px', '0px', 'rgba(0, 0, 0, 0)', 'none'], f)
    ok("t813 no page errors", not errs, errs)
    await ctx.close()
