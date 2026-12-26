"""n818 · Kura against the HIG: Ornaments, Pop-up buttons, Pull-down buttons, The menu bar (round 19 of Kura's own pass).

Same setup as t800 to t817: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"

async def k818(br, hash='#overview', phone=False):
    ctx = await br.new_context(viewport={'width': 390, 'height': 844} if phone else {'width': 1440, 'height': 900}, has_touch=phone, service_workers='block', timezone_id='America/New_York', locale='en-US')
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


SHEET = "[...document.querySelectorAll('dialog[open]')].pop()?.querySelector('h2')?.textContent||''"
POP = "(n=>{const d=[...document.querySelectorAll('dialog[open]')].pop();const s=[...d.querySelectorAll('select')].find(x=>x.labels[0]?.textContent.replace(' *','')===n);return s?[s.selectedOptions[0]?.textContent??null,s.value]:null})"
async def go(pg, h): await pg.evaluate(f"location.hash='#{h}'"); await pg.wait_for_timeout(1500)
async def press(pg, t): await pg.locator('.kura-main button', has_text=t).first.click(); await pg.wait_for_timeout(900)
async def shut(pg):
    for _ in range(4):
        if await pg.locator('dialog.kura-alert button', has_text='Discard').count(): await pg.locator('dialog.kura-alert button', has_text='Discard').click(); await pg.wait_for_timeout(500)
        elif await pg.evaluate("!!document.querySelector('dialog[open]')"): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
STOCK = "document.querySelector('.kura-main').innerText.match(/K-1001[\\s\\S]{0,60}/)?.[0]"

@section(id='t818', title="n818 · Kura: Ornaments, Pop-up buttons, Pull-down buttons, The menu bar (one pop-up look with its chevrons, none opens blank or on the wrong item, the window names what's open, ⌘S saves the sheet, ⌥1 to ⌥4 pages, shortcuts grouped as a menu bar)",
         apps=['kura'], topics=['pop-up-buttons', 'pull-down-buttons', 'menu-bar', 'keyboard', 'entering-data', 'hig'], engines=('chromium', 'webkit'))
async def s_t818(br):
    ctx, pg, errs = await k818(br, '#inventory')
    LOOK = "[...document.querySelectorAll('.kura-main select')].filter(s=>s.offsetParent).map(s=>{const c=getComputedStyle(s);return [s.getAttribute('aria-label'),c.appearance||c.webkitAppearance,c.backgroundImage.includes('svg')]})"
    looks = []
    for h in ('inventory', 'scan', 'orders', 'activity', 'insights'): await go(pg, h); looks += await pg.evaluate(LOOK)
    ok("t818 every pop-up looks like one, with the up-and-down chevrons (three looks; two had no arrow at all)", len(looks) >= 6 and all(x[1] == 'none' and x[2] for x in looks), looks)
    await go(pg, 'inventory'); f = pg.get_by_label('Stock status'); w0 = await f.evaluate("s=>getComputedStyle(s).fontWeight"); await f.select_option('low'); await pg.wait_for_timeout(500); w1 = await f.evaluate("s=>getComputedStyle(s).fontWeight"); await f.select_option('')
    ok("t818 a filter that narrows the list looks chosen", int(w1) >= 600 > int(w0), [w0, w1])
    # nothing opens blank, or on an item nobody chose
    await go(pg, 'replenish'); await press(pg, 'Add location rule'); r = [await pg.evaluate(POP + "('Item')"), await pg.evaluate(POP + "('Location')")]
    ok("t818 a new rule asks for its item and place (both pop-ups opened blank)", r == [['Choose an item', ''], ['Choose a location', '']], r)
    await pg.locator('dialog[open] button[type=submit]').click(); await pg.wait_for_timeout(400); e = await pg.evaluate("[...document.querySelectorAll('dialog[open] .pv-error')].map(x=>x.textContent)")
    ok("t818 saving without them says what to choose", e == ['Choose the item.', 'Choose the location.'], e); await shut(pg)
    await go(pg, 'locations'); await press(pg, 'Move stock'); q = [await pg.evaluate(POP + f"('{n}')") for n in ('Item', 'Current location', 'New location', 'Unit')]
    ok("t818 Move stock starts with no item (it was filled in with the first in the list) and names both places", q[0] == ['Choose an item', ''] and q[1] == ['Choose a location', ''] and q[2] == ['Choose a new location', ''] and q[3] == ['Choose an item first', ''], q)
    d = pg.locator('dialog[open]').last; await d.get_by_label('Item').select_option(label='Bandage roll'); await pg.wait_for_timeout(300); q = [(await pg.evaluate(POP + f"('{n}')"))[0] for n in ('Current location', 'Unit')]
    ok("t818 choosing the item fills in where it is and its unit", q == ['ICU', 'roll'], q); await shut(pg)
    await go(pg, 'orders'); await press(pg, 'Create order'); o = await pg.evaluate(POP + "('Item')"); await pg.locator('dialog[open] button', has_text='Add line').click(); await pg.wait_for_timeout(300); n = await pg.evaluate("[...document.querySelectorAll('dialog[open] .order-line select')].map(s=>s.value).filter(Boolean).length")
    ok("t818 an order's lines wait for their items", o == ['Choose an item', ''] and n == 0, [o, n])
    await pg.locator('dialog[open] .order-line button').last.click(); d = pg.locator('dialog[open]').last; await d.get_by_label('Item').select_option(label='Sterile gauze'); await d.get_by_label('Delivery location').select_option(label='ICU')
    u = await d.get_by_label('Unit').first.input_value(); await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(2500)
    s = [u, await pg.evaluate("document.querySelectorAll('dialog[open]').length"), 'Sterile gauze' in await pg.evaluate("document.body.textContent") or 'to ICU' in await pg.evaluate("document.querySelector('.kura-main').innerText")]
    ok("t818 Command-S saves the open sheet (the browser offered to save the web page)", bool(u) and s[1] == 0 and s[2] and 'to ICU' in await pg.evaluate("document.querySelector('.kura-main').innerText"), s)
    await press(pg, 'Create order'); l = await pg.evaluate(POP + "('Delivery location')"); ok("t818 the next order starts where the last one went", l and l[0] == 'ICU', l); await shut(pg)
    await go(pg, 'kits'); await press(pg, 'New kit'); l = await pg.evaluate(POP + "('Item')"); ok("t818 a new kit's contents too", l == ['Choose an item', ''], l); await shut(pg)
    await go(pg, 'activity'); w = await pg.evaluate("[...document.querySelector('.kura-main select').options].map(o=>o.textContent)"); ok("t818 Activity's filter uses the list's own words", w == ['All movement types', 'Used', 'Opening balance'], w)
    # the window, the keys, the card
    await go(pg, 'inventory'); await pg.locator('.kura-main tbody tr td').first.click(); await pg.wait_for_timeout(1000); t = [await pg.title(), await pg.evaluate("document.querySelector('dialog[open] .pv-menu > button').title")]
    await pg.evaluate("document.activeElement?.blur()"); await pg.keyboard.press('Shift+Slash'); await pg.wait_for_timeout(700); t.append(await pg.evaluate(SHEET)); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700); t.append(await pg.evaluate(SHEET)); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700); t.append(await pg.title())
    ok("t818 the window names the open item and goes back to the page's name", t[0] == 'Examination gloves · Kura' and t[4] == 'Inventory · Kura', t)
    ok("t818 More says what's inside", t[1].startswith('Order, count, reserve'), t[1])
    ok("t818 ? opens the shortcuts over open details, and Esc closes only them", t[2:4] == ['Keyboard shortcuts', 'Examination gloves'], t)
    p = []
    for i in (1, 2, 3, 4): await pg.evaluate("document.activeElement?.blur()"); await pg.keyboard.press(f'Alt+Digit{i}'); await pg.wait_for_timeout(900); p.append(await pg.evaluate("location.hash"))
    ok("t818 Option-1 to Option-4 go to the tab bar's pages", p == ['#overview', '#inventory', '#scan', '#orders'], p)
    k = await pg.evaluate("[...document.querySelectorAll('.kura-rail [aria-keyshortcuts]')].map(b=>[b.dataset.id,b.getAttribute('aria-keyshortcuts')])"); ok("t818 and VoiceOver hears them", k == [['overview', 'Alt+1'], ['inventory', 'Alt+2'], ['scan', 'Alt+3'], ['orders', 'Alt+4']], k)
    await pg.evaluate("document.activeElement?.blur()"); await pg.keyboard.press('Shift+Slash'); await pg.wait_for_timeout(700); g = await pg.evaluate("[...document.querySelectorAll('dialog[open] .kura-keys-group h3')].map(x=>x.textContent)"); ok("t818 the shortcuts are grouped as a menu bar is", g == ['File', 'Edit', 'View', 'Help'], g); await shut(pg)
    ok("t818 no page errors on the Mac", not errs, errs[:3]); await ctx.close()
    ctx, pg, errs = await k818(br, '#scan', phone=True); z = await pg.evaluate("[...document.querySelectorAll('.kura-main select')].map(s=>getComputedStyle(s).fontSize)"); await go(pg, 'insights'); z += await pg.evaluate("[...document.querySelectorAll('.kura-main select,.kura-main input')].map(s=>getComputedStyle(s).fontSize)")
    touch = await pg.evaluate("matchMedia('(pointer: coarse)').matches")
    ok("t818 iPhone: pop-ups are 16 pt, so the page doesn't zoom in on them", len(z) >= 3 and touch and all(float(x[:-2]) >= 16 for x in z), [z, touch])
    S = "[...document.querySelectorAll('.kura-main .pv-toolbar .pv-search')].filter(x=>x.offsetParent).map(x=>[location.hash,Math.round(x.getBoundingClientRect().width),Math.round(x.querySelector('input').getBoundingClientRect().width),x.parentElement.clientWidth])"
    w = []
    for h in ('inventory', 'orders', 'vendors', 'activity', 'locations'): await go(pg, h); w += await pg.evaluate(S)
    ok("t818 iPhone: a search field keeps a row of its own (the filters squeezed it to its symbol)", len(w) >= 2 and all(x[1] >= x[3] - 1 and x[2] <= x[1] + 1 for x in w), w)
    ok("t818 no page errors on iPhone", not errs, errs[:3]); await ctx.close()
