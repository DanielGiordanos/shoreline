"""n815 · Kura against the HIG: Lists and tables, Lockups, Outline views, Split views (round 16 of Kura's own pass).

Same setup as t800 to t814: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"

async def k815(br, hash='#overview'):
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

COLN = "(n=>[...document.querySelectorAll('.kura-main .pv-table tbody tr')].map(r=>r.children[n].innerText.split('\\n')[0].trim()))"
HEADS = "[...document.querySelectorAll('.kura-main thead th')].map(t=>[t.textContent.trim(),t.getAttribute('aria-sort'),!!t.querySelector('button')])"
TREE = "[...document.querySelectorAll('.kl-tree .kl-item')].map(l=>[l.querySelector('.kl-title').textContent,l.getAttribute('aria-level'),l.querySelector('.kl-fold')?.getAttribute('aria-expanded')??null])"

async def go(pg, h): await pg.evaluate(f"location.hash='#{h}'"); await pg.wait_for_timeout(1500)
async def head(pg, name): await pg.locator('.kura-main thead th button', has_text=name).first.click(timeout=4000); await pg.wait_for_timeout(300)
async def place(pg, name, parent):
    await pg.locator('.kura-main button', has_text='Add location').first.click(); await pg.wait_for_timeout(900)
    q = pg.locator('dialog[open]').last; await q.get_by_label('Location name').fill(name); s = q.get_by_label('Parent location')
    await s.select_option(value=await s.evaluate("(e,t)=>[...e.options].find(o=>o.text.includes(t)).value", parent))
    await pg.locator('dialog[open] button[type=submit]').last.click(); await pg.wait_for_timeout(1600)

@section(id='t815', title="n815 · Kura: Lists and tables, Lockups, Outline views, Split views (column headings sort, places inside places fold and say so, the open row stays marked, the sidebar can be hidden)",
         apps=['kura'], topics=['lists', 'outline', 'split-views', 'hig'], engines=('chromium', 'webkit'))
async def s_t815(br):
    ctx, pg, errs = await k815(br, '#inventory')
    a = await pg.evaluate(HEADS)
    ok("t815 Inventory's headings are buttons that sort (they did nothing)", len(a) >= 5 and all(x[2] for x in a) and not any(x[1] for x in a), a)
    if a and a[0][2]:
        base = await pg.evaluate(COLN + "(0)")
        await head(pg, 'Item'); up = await pg.evaluate(COLN + "(0)"); f = await pg.evaluate("document.activeElement.textContent"); t = await pg.evaluate("document.activeElement.title"); await head(pg, 'Item'); down = await pg.evaluate(COLN + "(0)")
        ok("t815 a heading sorts A to Z, again Z to A, and keeps the focus", up == sorted(base, key=str.lower) and down == up[::-1] and f == 'Item' and t == 'Sort by item, Z first', [up, down, f, t])
        await head(pg, 'Available'); n = [int(x.split()[0]) for x in await pg.evaluate(COLN + "(1)")]; h = await pg.evaluate(HEADS)
        ok("t815 figures sort as numbers, and only that column says so to VoiceOver", n == sorted(n) and [x[1] for x in h if x[1]] == ['ascending'] and h[1][1] == 'ascending', [n, h])
        await head(pg, 'Status'); st = await pg.evaluate(COLN + "(3)")
        ok("t815 Status sorts by urgency, not by letter", st[0] == 'Out of stock' and st[-1] == 'Healthy' and st.index('Low') < st.index('Healthy'), st)
        await go(pg, 'vendors'); await go(pg, 'inventory'); st2 = await pg.evaluate(COLN + "(3)")
        ok("t815 the order stays when you come back to the page", st2 == st, st2)
    await pg.locator('.kura-main tbody tr', has_text='Surgical drape').locator('td').last.click(); await pg.wait_for_timeout(1000)
    r = await pg.evaluate("[...document.querySelectorAll('.kura-main tbody tr[aria-current=true]')].map(x=>x.innerText.split('\\n')[0])")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(800); r2 = await pg.evaluate("document.querySelectorAll('.kura-main [aria-current=true], .kura-open').length")
    ok("t815 the row whose details are open is marked until they close (nothing was)", r == ['Surgical drape'] and r2 == 0, [r, r2])
    await go(pg, 'locations')
    for n, p in (('Prep room', 'Surgery'), ('Drawer 1', 'Prep room'), ('Crash cart', 'ICU')): await place(pg, n, p)
    await pg.wait_for_timeout(2600)
    t = {x[0]: x[1:] for x in await pg.evaluate(TREE)}
    ok("t815 places that hold others have a triangle, and each says its level (they were only indented)", t.get('Surgery') == ['1', 'true'] and t.get('Prep room') == ['2', 'true'] and t.get('Drawer 1') == ['3', None] and t.get('ICU') == ['1', 'true'] and t.get('Emergency') == ['1', None], t)
    l = await pg.evaluate("[...document.querySelectorAll('.kl-tree .kl-row')].map(x=>x.getAttribute('aria-label')).filter(Boolean)")
    ok("t815 VoiceOver hears what a place is inside", 'Drawer 1, Storage, inside Prep room' in l, l)
    f = pg.locator('.kl-tree .kl-item', has_text='Surgery').locator('.kl-fold')
    if await f.count():
        await f.click(); await pg.wait_for_timeout(300); c = [x[0] for x in await pg.evaluate(TREE)]; nm = await pg.evaluate("[document.activeElement.getAttribute('aria-label'),document.activeElement.getAttribute('aria-expanded')]")
        await go(pg, 'inventory'); await go(pg, 'locations'); c2 = [x[0] for x in await pg.evaluate(TREE)]
        ok("t815 folding a place hides everything in it, keeps the focus, and stays folded", 'Prep room' not in c and 'Drawer 1' not in c and 'Crash cart' in c and nm == ['Surgery: 1 location inside', 'false'] and c2 == c, [c, nm, c2])
        await pg.locator('.kl-tree .kl-item', has_text='Surgery').locator('.kl-row').focus(); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(300)
        o = [[x[0] for x in await pg.evaluate(TREE)], await pg.evaluate("document.activeElement.className")]
        await pg.locator('.kl-tree .kl-item', has_text='ICU').locator('.kl-fold').click(modifiers=['Alt']); await pg.wait_for_timeout(300); al = [x[0] for x in await pg.evaluate(TREE)]
        ok("t815 → opens it from the row; Option-click folds every place", 'Drawer 1' in o[0] and 'kl-row' in o[1] and not {'Prep room', 'Crash cart', 'Drawer 1'} & set(al), [o, al])
        await place(pg, 'Drawer 2', 'Surgery'); v = [x[0] for x in await pg.evaluate(TREE)]
        ok("t815 a new place inside a folded one opens it, so it shows", 'Drawer 2' in v and 'Crash cart' not in v, v)
    b = pg.locator('.side-toggle')
    if await b.count():
        W = "[document.querySelector('.kura-rail').offsetWidth, document.querySelector('.kura-main').offsetWidth, document.querySelector('.side-toggle').getAttribute('aria-expanded'), document.querySelector('.side-toggle').title]"
        w0 = await pg.evaluate(W); await b.click(); await pg.wait_for_timeout(300); w1 = await pg.evaluate(W); await pg.reload(); await until(pg, READY, 120000); await pg.wait_for_timeout(1200); w2 = await pg.evaluate(W)
        await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('Alt+s'); await pg.wait_for_timeout(300); w3 = await pg.evaluate(W)
        ok("t815 the sidebar hides, stays hidden after a reload, and Alt+S brings it back", w0[0] > 200 and w0[2] == 'true' and w1[0] == 0 and w1[1] == 1440 and w1[2] == 'false' and w1[3].startswith('Show the sidebar') and w2[0] == 0 and w3[0] == w0[0], [w0, w1, w2, w3])
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(400)
        ok("t815 an iPhone has the tab bar, not the sidebar button", not await b.is_visible() and await pg.locator('.kura-tabbar').is_visible(), '')
    else: ok("t815 the sidebar can be hidden (it couldn't)", False, 'no button')
    ok("t815 no page errors", not errs, errs)
    await ctx.close()
