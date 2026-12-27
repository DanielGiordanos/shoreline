"""n807 · Kura against the HIG: Launching, Loading, Managing accounts (round 8 of Kura's own pass).

Same setup as t800 to t806: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio, re, datetime
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEV = {'mac': ((1440, 900), False), 'mac-s': ((1024, 768), False), 'iphone': ((390, 844), True)}
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
async def k807(br, device='mac', hash='#overview', textpx=None, theme='light', slow=0, wait=True):
    vp, touch = DEV[device]
    mobile = touch and ENGINE == 'chromium' and device == 'iphone'
    ctx = await br.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=touch, is_mobile=mobile, device_scale_factor=2 if touch else 1,
                               service_workers='block', timezone_id='America/New_York', locale='en-US')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': theme, 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE)
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'):
            if slow and '/py/backend/' in u: await asyncio.sleep(slow)
            await r.continue_()
        elif u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if textpx:
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Page.setFontSizes', {'fontSizes': {'standard': textpx, 'fixed': int(textpx * .8)}})
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    if wait: await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs


H1 = "[location.hash, (document.querySelector('.kura-main h1')||{}).textContent]"
SEARCH = "[document.querySelector('.kura-main input[type=search]').value, document.querySelector('.kura-main select').value]"

async def opened(pg):
    await until(pg, READY, 120000); await pg.wait_for_timeout(1500)

@section(id='t807', title="n807 · Kura: Launching, Loading, Managing accounts (comes back where it was left, keeps a page's searches and filters in the same window, Sign out forgets both, says it's opening and why it's slow, the sign-in names no other company)",
         apps=['kura'], topics=['launching', 'loading', 'accounts', 'restore', 'hig'], engines=('chromium', 'webkit'))
async def s_t807(br):
    ctx, pg, errs = await k807(br, 'mac', '#inventory')
    await pg.get_by_role('searchbox', name='Search inventory').fill('gauze'); await pg.wait_for_timeout(400)
    await pg.get_by_label('Stock status').select_option('healthy'); await pg.wait_for_timeout(800)
    await pg.reload(); await opened(pg)
    a = await pg.evaluate(H1) + await pg.evaluate(SEARCH)
    ok("t807 a reload comes back to Inventory with its search and its Stock status filter", a == ['#inventory', 'Inventory', 'gauze', 'healthy'], a)
    await pg.evaluate("location.hash='#vendors'"); await pg.wait_for_timeout(1200); await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1800)
    b = await pg.evaluate(SEARCH)
    ok("t807 going to another page and back keeps the search and filter (same window)", b == ['gauze', 'healthy'], b)
    await pg.evaluate("location.hash='#overview'"); await pg.wait_for_timeout(1300)
    await pg.evaluate("scrollTo(0, 520)"); await pg.wait_for_timeout(700)
    pg2 = await ctx.new_page(); await pg2.goto(f'http://127.0.0.1:{PORT}/kura/'); await opened(pg2)
    c = await pg2.evaluate(H1) + [await pg2.evaluate("Math.round(scrollY)")]
    ok("t807 opened again with no page in the address, Kura comes back to the page last used, at the same place", c[1] == 'Today' and abs(c[2] - 520) <= 2, c)
    await pg2.close()
    await pg.evaluate("location.hash='#vendors'"); await pg.wait_for_timeout(1300)
    pg3 = await ctx.new_page(); await pg3.goto(f'http://127.0.0.1:{PORT}/kura/'); await opened(pg3)
    d = await pg3.evaluate(H1)
    ok("t807 ... and when that page was Vendors, it opens on Vendors", d == ['#vendors', 'Vendors'], d)
    await pg3.evaluate("location.hash='#inventory'"); await pg3.wait_for_timeout(1500)
    e = await pg3.evaluate(SEARCH)
    ok("t807 a new window starts with no search or filter (they're kept for the window only)", e == ['', ''], e)
    await pg3.close()
    pg4 = await ctx.new_page(); await pg4.goto(f'http://127.0.0.1:{PORT}/kura/#settings'); await opened(pg4)
    f = await pg4.evaluate(H1)
    ok("t807 an address that names a page opens that page", f[0] == '#settings', f)
    await pg4.close()
    man = await pg.evaluate("fetch('manifest.webmanifest').then(r=>r.json()).then(j=>[j.start_url,j.background_color,j.theme_color])")
    ok("t807 the Home Screen app starts at ./ (so it can come back where it was left) on Kura's first-screen colour", man == ['./', '#F2F4F8', '#FFFFFF'], man)
    await pg.get_by_role('button', name='Sign out').first.click(); await pg.wait_for_timeout(2500)
    g = await pg.evaluate("[localStorage.getItem('kura:v1:place'), sessionStorage.getItem('kura:v1:fields'), document.body.innerText]")
    ok("t807 Sign out forgets where Kura was and its searches", g[0] is None and g[1] is None, g[:2])
    ok("t807 the sign-in screen says why to sign in and names no other company's product", 'Treatment Sheets' in g[2] and 'Firebase' not in g[2], g[2][:300])
    ok("t807 no page errors", not errs, errs[:3])
    await ctx.close()

    # a first opening held back 34 s (the engine's files)
    ctx, pg, errs = await k807(br, 'mac', '#overview', slow=34, wait=False)
    LINE = "(()=>{const l=document.querySelector('.kura-boot-line'); return l?[l.getAttribute('role'), l.innerText.trim(), !!l.querySelector('.kura-spinner'), getComputedStyle(l).display!=='none']:null;})()"
    await pg.wait_for_timeout(2500); l1 = await pg.evaluate(LINE)
    ok("t807 while Kura opens, it says so in words beside a spinner, as a status", l1 == ['status', 'Opening Kura…', True, True], l1)
    await pg.wait_for_timeout(9000); l2 = await pg.evaluate(LINE)
    ok("t807 after 10 s it says why it's taking longer", l2 and l2[1].startswith('Still opening. The first time on a device takes longer'), l2)
    await pg.wait_for_timeout(20500); l3 = await pg.evaluate(LINE)
    ok("t807 after 30 s it offers Reload", l3 and l3[1].endswith('Reload'), l3)
    await opened(pg); l4 = await pg.evaluate("document.querySelectorAll('.kura-boot-line').length")
    ok("t807 once open, the line is gone", l4 == 0, l4)
    await ctx.close()
