"""n817 · Kura against the HIG: Dock menus, Edit menus, Home Screen quick actions, Menus (round 18 of Kura's own pass).

Same setup as t800 to t816: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"

async def k817(br, hash='#overview', phone=False):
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
COPY = "(s=>{const g=getSelection();g.selectAllChildren(document.querySelector(s));const t=g.toString().replace(/\\s+/g,' ').trim();g.removeAllRanges();return t})"
async def go(pg, h): await pg.evaluate(f"location.hash='#{h}'"); await pg.wait_for_timeout(1500)
async def shut(pg):
    for _ in range(3):
        if await pg.evaluate("!!document.querySelector('dialog[open]')"): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)

@section(id='t817', title="n817 · Kura: Dock menus, Edit menus, Home Screen quick actions, Menus (four shortcuts on the installed app's icon, copying leaves out control labels, grouped menus, Pravix on every printed page)",
         apps=['kura'], topics=['menus', 'edit-menus', 'dock-menus', 'quick-actions', 'printing', 'hig'], engines=('chromium', 'webkit'))
async def s_t817(br):
    ctx, pg, errs = await k817(br, '#find')
    a = [await pg.evaluate("!!document.querySelector('dialog.kura-search[open]')"), await pg.evaluate("location.hash"), await pg.evaluate("document.activeElement.tagName")]
    ok("t817 the Find an item shortcut opens Kura with Search ready, and the address goes back to the page", a == [True, '#overview', 'INPUT'], a); await shut(pg)
    m = await pg.evaluate("""(async()=>{const m=await(await fetch('manifest.webmanifest')).json();const o=[];for(const s of m.shortcuts||[]){const i=await createImageBitmap(await(await fetch(s.icons[0].src)).blob());o.push([s.name,s.url,i.width,i.height]);}return [o,m.launch_handler?.client_mode?.[0],m.description]})()""")
    ok("t817 the installed app's icon offers four things, each with a symbol (it had none)", m[0] == [['Find an item', './#find', 96, 96], ['Scan a barcode', './#scan', 96, 96], ['Record movement', './#record', 96, 96], ['What to order', './#replenish', 96, 96]] and m[1] == 'focus-existing', m[:2])
    ok("t817 the app's description names Pravix, not one hospital", 'Pravix' in m[2] and 'Shoreline' not in m[2], m[2])
    await go(pg, 'vendors'); await pg.evaluate("location.hash='#record'"); await pg.wait_for_timeout(900)
    r = [await pg.evaluate(SHEET), await pg.evaluate("location.hash"), await pg.evaluate("document.querySelector('.kura-main h1').textContent")]
    ok("t817 Record movement opens its sheet over the page Kura was on", r[0] == 'What are you recording?' and r[1:] == ['#vendors', 'Vendors'], r); await shut(pg)
    # a sheet with typing keeps its place
    await pg.locator('.kura-main button', has_text='Add vendor').first.click(); await pg.wait_for_timeout(800); await pg.locator('dialog[open]').last.get_by_label('Vendor name').fill('Half typed'); await pg.evaluate("location.hash='#find'"); await pg.wait_for_timeout(700)
    t = [await pg.evaluate("!!document.querySelector('dialog.kura-search[open]')"), await pg.evaluate("[...document.querySelectorAll('dialog[open] input')].some(i=>i.value==='Half typed')")]
    ok("t817 a shortcut never throws typing away", t == [False, True], t); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    if await pg.locator('dialog[open] button', has_text='Discard').count(): await pg.locator('dialog[open] button', has_text='Discard').last.click(); await pg.wait_for_timeout(600)
    # copying
    await go(pg, 'inventory'); c = await pg.evaluate(COPY + "('.kura-main')")
    ok("t817 a copied page has its names and figures without its buttons' words", all(x in c for x in ('Examination gloves', 'K-1001', '5 boxes', 'Example Medical Supply')) and not any(x in c for x in ('Import CSV', 'Add item', 'Export', 'Previous')), c[:200])
    await pg.locator('.kura-main tbody tr td').first.click(); await pg.wait_for_timeout(1000); c = await pg.evaluate(COPY + "('dialog[open]')")
    ok("t817 so does a copied item", all(x in c for x in ('Examination gloves', 'K-1001', 'KURA1001')) and not any(x in c for x in ('More', 'Lots & safety', 'Reservations')), c[:200])
    # menus
    await pg.locator('dialog[open] .pv-menu > button').click(); await pg.wait_for_timeout(300)
    g = await pg.evaluate("[...document.querySelector('dialog[open] .pv-menu-panel').children].map(x=>x.tagName==='HR'?'-':x.textContent)")
    ok("t817 an item's More menu is grouped, most used first, each starting with a verb (nine in one list)", g[:9] == ['Order…', 'Count…', 'Reserve…', '-', 'Waste, return or correct…', 'Record opening balance…', '-', 'Edit item…', 'Edit alternatives…'] and g[-1] != '-', g)
    b = await pg.evaluate("(()=>{const m=document.querySelector('dialog[open] .pv-menu-panel').getBoundingClientRect(),t=document.querySelector('dialog[open] .pv-menu > button').getBoundingClientRect(),e=document.elementFromPoint(m.right-20,m.top+20),d=document.querySelector('dialog[open]').getBoundingClientRect();return [m.left>=d.left&&m.right<=d.right,m.left<t.right&&m.right>t.left,Math.min(Math.abs(m.top-t.bottom),Math.abs(m.bottom-t.top))<16,m.right<=innerWidth&&m.bottom<=innerHeight,!!e?.closest('.pv-menu-panel')]})()")
    ok("t817 the menu opens beside its button, whole (it opened far to the right, cut off by the sheet)", b == [True] * 5, b)
    await pg.keyboard.press('Control+.'); await pg.wait_for_timeout(200); q = await pg.evaluate("[document.querySelector('dialog[open] .pv-menu-panel').hidden,document.querySelectorAll('dialog[open]').length]")
    ok("t817 Command-period closes the menu and leaves the sheet", q == [True, 1], q)
    # print
    p = await pg.evaluate("(()=>{dispatchEvent(new Event('beforeprint'));const d=document.querySelector('dialog.printing');const r=d?.lastElementChild?.textContent;dispatchEvent(new Event('afterprint'));return [r,document.querySelectorAll('.kura-print-mark').length]})()"); await shut(pg)
    w = await pg.evaluate("(()=>{dispatchEvent(new Event('beforeprint'));const r=document.querySelector('.kura-printout-meta')?.textContent;dispatchEvent(new Event('afterprint'));return r})()")
    ok("t817 every printed page says Kura by Pravix", p == ['Kura by Pravix', 0] and bool(w) and w.endswith('Kura by Pravix'), [p, w])
    ok("t817 no page errors on the Mac", not errs, errs[:3]); await ctx.close()
    ctx, pg, errs = await k817(br, '#scan', phone=True); s = await pg.evaluate("document.querySelector('.kura-main h1').textContent"); await go(pg, 'vendors')
    u = await pg.evaluate("[getComputedStyle(document.querySelector('.kura-main h1')).userSelect||getComputedStyle(document.querySelector('.kura-main h1')).webkitUserSelect]")
    ok("t817 iPhone: Scan a barcode opens Scan, and text can still be selected", 'Scan' in s and u[0] != 'none', [s, u])
    ok("t817 no page errors on iPhone", not errs, errs[:3]); await ctx.close()
