"""n811 · Kura against the HIG: Searching, Settings, Undo and redo (round 12 of Kura's own pass).

Same setup as t800 to t810: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace. An undo is a reversal (both entries stay in Activity); a redo records
the movement again."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
GLOVES = "(()=>{const r=[...document.querySelectorAll('.kura-main .inventory-desktop table tbody tr')].find(r=>r.innerText.includes('Examination gloves'));return r?(r.innerText.match(/(\\d+) box/)||[])[1]||'':''})()"
TOAST = "[...document.querySelectorAll('.pv-toast')].map(t=>t.innerText.replace(/\\n/g,' · ')).join(' / ')"
HITS = "[...document.querySelectorAll('.kura-search-group')].map(g=>g.querySelector('h3').textContent+': '+[...g.querySelectorAll('b')].map(b=>b.textContent).join(' | ')).concat([...document.querySelectorAll('.kura-search-hint')].map(p=>p.textContent))"

async def k811(br, hash='#inventory'):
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

async def find(pg, q):
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(450); await pg.evaluate("document.activeElement?.blur()")
    await until(pg, "!document.querySelector('dialog[open]')", 5000)
    await pg.keyboard.press('/'); await pg.wait_for_timeout(400)
    await pg.locator('.kura-search-input').fill(q); await pg.wait_for_timeout(400)
    return await pg.evaluate(HITS)

@section(id='t811', title="n811 · Kura: Searching, Settings, Undo and redo (a slip offers \"Did you mean …?\", every word in any order, codes without punctuation, name matches first, fields say what they search; Settings comes back on its pane and names it; ⌘Z and ⇧⌘Z undo and redo movements, named and shown)",
         apps=['kura'], topics=['searching', 'settings', 'undo', 'hig'], engines=('chromium', 'webkit'))
async def s_t811(br):
    MOD = 'Meta' if ENGINE == 'webkit' else 'Control'
    ctx, pg, errs = await k811(br, '#inventory')
    a = await find(pg, 'guaze')
    ok("t811 a slip in Search offers the closest name (it said only “Nothing matches”)", a == ['Nothing matches “guaze”.', 'Did you mean Sterile gauze?'], a)
    s = pg.locator('.kura-search .kura-suggest-name')
    if await s.count():
        await s.first.click(); await pg.wait_for_timeout(400)
    b = await pg.evaluate("[document.querySelector('.kura-search-input')?.value, document.activeElement===document.querySelector('.kura-search-input'), [...document.querySelectorAll('.kura-search-group b')].map(b=>b.textContent)]")
    ok("t811 choosing the suggestion searches for it and keeps the cursor in the field", b == ['Sterile gauze', True, ['Sterile gauze']], b)
    c = [await find(pg, 'gloves exam'), await find(pg, 'k1001'), await find(pg, 'zzqx')]
    ok("t811 Search finds every word in any order and a code without its punctuation; nonsense offers nothing", c == [['Items: Examination gloves'], ['Items: Examination gloves'], ['Nothing matches “zzqx”.']], c)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    f = pg.locator('.kura-main .pv-search input').first
    await f.fill('guaze'); await pg.wait_for_timeout(600)
    d = await pg.evaluate("document.querySelector('.kura-main .inventory-desktop .kura-suggest')?.textContent||''")
    s2 = pg.locator('.kura-main .inventory-desktop .kura-suggest-name')
    if await s2.count():
        await s2.first.click(); await pg.wait_for_timeout(700)
    e = await pg.evaluate("[document.querySelector('.kura-main .pv-search input').value, [...document.querySelectorAll('.kura-main .inventory-desktop table tbody tr')].map(r=>r.innerText.split('\\n')[0])]")
    ok("t811 Inventory offers the closest name too, and choosing it searches for it", d == 'Did you mean Sterile gauze?' and e == ['Sterile gauze', ['Sterile gauze']], [d, e])
    await f.fill('gloves exam'); await pg.wait_for_timeout(600)
    g = await pg.evaluate("[...document.querySelectorAll('.kura-main .inventory-desktop table tbody tr')].map(r=>r.innerText.split('\\n')[0])")
    await f.fill(''); await pg.wait_for_timeout(400)
    await pg.get_by_label('Stock status').select_option('low'); await pg.wait_for_timeout(500)
    h = await f.get_attribute('aria-label')
    await pg.get_by_label('Stock status').select_option(''); await pg.wait_for_timeout(400)
    ok("t811 Inventory finds every word in any order, and its field says what it searches (“Search low items”)", g == ['Examination gloves'] and h == 'Search low items', [g, h])
    await pg.evaluate("location.hash='#activity'"); await pg.wait_for_timeout(1300)
    i = await pg.evaluate("[...document.querySelectorAll('.kura-main input[type=search]')].map(x=>x.getAttribute('aria-label'))")
    ok("t811 Activity's field is named for what it searches (it was “Search”)", i == ['Search stock history'], i)
    await pg.evaluate("location.hash='#settings'"); await pg.wait_for_timeout(1300)
    await pg.locator('.kura-main [role=tab]', has_text='Configuration').click(); await pg.wait_for_timeout(600)
    j = await pg.evaluate("document.title")
    await pg.reload(); await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    k = await pg.evaluate("[location.hash, [...document.querySelectorAll('.kura-main [role=tab][aria-selected=true]')].map(t=>t.textContent.trim()).join(), document.title]")
    ok("t811 Settings names its pane in the window title and comes back on it after a reload (it went back to Setup)", j == 'Configuration · Settings & setup · Kura' and k == ['#settings', 'Configuration', 'Configuration · Settings & setup · Kura'], [j, k])
    await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1300)
    n0 = await pg.evaluate(GLOVES)
    await pg.locator('.kura-main .inventory-desktop table tbody tr', has_text='Examination gloves').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open] .item-actions button', has_text='Use').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open] button[type=submit]').last.click(); await pg.wait_for_timeout(2500)
    n1 = await pg.evaluate(GLOVES)
    await pg.evaluate("document.activeElement?.blur()")
    await pg.keyboard.press(f'{MOD}+z'); await pg.wait_for_timeout(1200)
    m1 = await pg.evaluate(TOAST); o1 = await pg.evaluate("[...document.querySelectorAll('.kura-main .kura-changed')].map(r=>r.innerText.split('\\n')[0])")
    await pg.wait_for_timeout(1200); n2 = await pg.evaluate(GLOVES)
    ok("t811 ⌘Z undoes the movement just recorded (it did nothing): stock back, the message names it with Redo, and the item's row is outlined",
       [n0, n1, n2] == ['5', '4', '5'] and m1 == 'Undid “Used 1 box Examination gloves · Central Supply” · Redo' and o1 == ['Examination gloves'], [n0, n1, n2, m1, o1])
    await pg.keyboard.press(f'{MOD}+Shift+z'); await pg.wait_for_timeout(2400)
    n3 = await pg.evaluate(GLOVES); m2 = await pg.evaluate(TOAST)
    ok("t811 ⇧⌘Z records it again, said so, with Undo", n3 == '4' and m2 == 'Recorded again: Used 1 box Examination gloves · Central Supply · Undo', [n3, m2])
    b2 = pg.locator('.pv-toast .toast-undo', has_text='Undo')
    if await b2.count():
        await b2.first.click(); await pg.wait_for_timeout(2400)
    n4 = await pg.evaluate(GLOVES)
    await pg.keyboard.press(f'{MOD}+z'); await pg.wait_for_timeout(900)
    m3 = await pg.evaluate(TOAST)
    ok("t811 the message's Undo is the same step as ⌘Z: after it, ⌘Z has nothing left", n4 == '5' and m3 == 'Nothing to undo.', [n4, m3])
    await pg.locator('.kura-main .pv-search input').first.fill('abc'); await pg.locator('.kura-main .pv-search input').first.press(f'{MOD}+z'); await pg.wait_for_timeout(700)
    n5 = await pg.evaluate(GLOVES)
    await pg.locator('.kura-main .pv-search input').first.fill(''); await pg.wait_for_timeout(500)
    n6 = await pg.evaluate(GLOVES)
    ok("t811 inside a text field ⌘Z is the field's own", n6 == '5' and n5 in ('', '5'), [n5, n6])
    await pg.evaluate("location.hash='#activity'"); await pg.wait_for_timeout(1300)
    p = await pg.evaluate("[...document.querySelectorAll('.kura-main [role=tabpanel]:not([hidden]) b, .kura-main [role=tabpanel]:not([hidden]) strong, .kura-main [role=tabpanel]:not([hidden]) .pv-list-title')].map(x=>x.textContent.trim()).filter(t=>/Examination gloves/.test(t)).slice(0,4)")
    ok("t811 nothing is deleted: Activity keeps each use and each undo, newest first", p == ['Undone · Examination gloves', 'Used · Examination gloves', 'Undone · Examination gloves', 'Used · Examination gloves'], p)
    await pg.evaluate("document.activeElement?.blur()"); await pg.keyboard.press('?'); await pg.wait_for_timeout(600)
    q = await pg.evaluate("[...document.querySelectorAll('dialog[open] .kura-keys dd')].map(d=>d.textContent)")
    ok("t811 Keyboard shortcuts lists Undo and Redo", 'Undo the last movement you recorded' in q and 'Redo: record it again' in q, q)
    ok("t811 no page errors", not errs, errs)
    await ctx.close()
