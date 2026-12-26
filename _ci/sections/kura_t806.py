"""n806 · Kura against the HIG: Feedback, File management, Going full screen (round 7 of Kura's own pass).

Same setup as t800 to t805: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). The order is synthetic, made through Kura's own sheets for this check. Never the real workspace."""
import json, os, asyncio, re, datetime
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEV = {'mac': ((1440, 900), False), 'mac-s': ((1024, 768), False), 'iphone': ((390, 844), True)}
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
async def k806(br, device='mac', hash='#overview', textpx=None, theme='light'):
    vp, touch = DEV[device]
    mobile = touch and ENGINE == 'chromium' and device == 'iphone'
    ctx = await br.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=touch, is_mobile=mobile, device_scale_factor=2 if touch else 1,
                               service_workers='block', timezone_id='America/New_York', locale='en-US')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': theme, 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE)
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        elif u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if textpx:
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Page.setFontSizes', {'fontSizes': {'standard': textpx, 'fixed': int(textpx * .8)}})
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs

CR = r"""()=>{ const lum=c=>{const m=c.match(/[\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
  const d=document.querySelector('dialog[open]'); d.classList.add('kura-drop-ok'); const a=getComputedStyle(d,'::after'); const x=lum(a.color), y=lum(a.backgroundColor);
  return +((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2); }"""

async def go(pg, h):
    await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(1300)
    await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")



async def close_all(pg):
    await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())"); await pg.wait_for_timeout(300)

async def go(pg, h):
    await close_all(pg); await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(1300)

async def sheets(pg):
    return await pg.evaluate("[...document.querySelectorAll('dialog[open] h2')].map(h=>h.textContent)")

async def order_on_the_way(pg):
    """A synthetic order from the pretend hospital's vendor, approved, then ordered for delivery in two days."""
    await go(pg, '#orders')
    await pg.locator('.kura-main button').filter(has_text='Create order').first.click(); await pg.wait_for_timeout(800)
    if await pg.locator('dialog[open]').last.get_by_label('Item').input_value() == '': await pg.locator('dialog[open]').last.get_by_label('Item').select_option(label='Examination gloves')   # n818: the person chooses the item
    await pg.locator('dialog[open] button').filter(has_text='Save').last.click(); await pg.wait_for_timeout(1500)
    when = (datetime.date.fromisoformat(await pg.evaluate("(()=>{const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})()")) + datetime.timedelta(days=1)).isoformat()   # the page's own day (the suite holds the clock)
    for status in ('Approved', 'Ordered'):
        await pg.locator('.kura-main button').filter(has_text='Example Medical Supply').first.click(); await pg.wait_for_timeout(1000)
        await pg.locator('dialog[open] button').filter(has_text='Change status').first.click(); await pg.wait_for_timeout(800)
        await pg.get_by_label('New status').select_option(label=status)
        if status == 'Ordered': await pg.get_by_label('Expected delivery').fill(when)
        await pg.locator('dialog[open] textarea').last.fill('Synthetic test order')
        await pg.locator('dialog[open] button').filter(has_text='Save').last.click(); await pg.wait_for_timeout(1200)
        await close_all(pg)

@section(id='t806', title="n806 · Kura: Feedback, File management, Going full screen (the next delivery's countdown isn't read out every second, exports carry the day in their name, ⌥N starts the page's new thing, the rail's device box stays in the rail)",
         apps=['kura'], topics=['feedback', 'file-management', 'keyboard', 'voiceover', 'hig'], engines=('chromium', 'webkit'))
async def s_t806(br):
    ctx, pg, errs = await k806(br, 'mac', '#inventory')
    hint = await pg.evaluate("(()=>{const b=[...document.querySelectorAll('.kura-main [aria-keyshortcuts=\"Alt+N\"]')]; return b.map(x=>[x.textContent.trim(), x.title]);})()")
    ok("t806 Add item names its shortcut, to VoiceOver (aria-keyshortcuts) and in its tooltip", hint in ([['Add item…', 'Add item… (Alt+N)']], [['Add item…', 'Add item… (⌥N)']], [['Add item', 'Add item (Alt+N)']], [['Add item', 'Add item (⌥N)']]), hint)
    await pg.keyboard.press('Alt+KeyN'); await pg.wait_for_timeout(800); s1 = await sheets(pg)
    ok("t806 ⌥N on Inventory opens Add item", s1 == ['Add item'], s1)
    await pg.keyboard.press('Alt+KeyN'); await pg.wait_for_timeout(500); s2 = await sheets(pg)
    ok("t806 ⌥N with a sheet open opens nothing more", s2 == ['Add item'], s2)
    got = {}
    for h in ('#vendors', '#kits', '#counts', '#overview', '#activity'):
        await go(pg, h); await pg.keyboard.press('Alt+KeyN'); await pg.wait_for_timeout(800); got[h] = await sheets(pg)
    ok("t806 ⌥N starts each page's own new thing (Add vendor, New kit, Start count, Record movement) and nothing where there isn't one",
       got == {'#vendors': ['Add vendor'], '#kits': ['New kit'], '#counts': ['Start inventory count'], '#overview': ['What are you recording?'], '#activity': []}, got)
    await go(pg, '#inventory')
    await pg.locator('.kura-main input').first.focus(); await pg.keyboard.press('Alt+KeyN'); await pg.wait_for_timeout(500); s3 = await sheets(pg)
    ok("t806 ⌥N while typing in a field is left to the field", s3 == [], s3)
    async with pg.expect_download(timeout=15000) as dl:
        await pg.locator('.kura-main button').filter(has_text='Export').first.click()
    name = (await dl.value).suggested_filename; today = await pg.evaluate("(()=>{const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})()")
    ok("t806 an export carries the day in its name (the person's own day)", name == f"kura-items-{today}.csv", [name, today])
    rail = await pg.evaluate("(()=>{const rb=document.querySelector('.kura-rail').getBoundingClientRect(); return [...document.querySelectorAll('.kura-rail .kura-device, .kura-rail .kura-device-select')].map(e=>Math.round(e.getBoundingClientRect().right-rb.right));})()")
    ok("t806 the rail's \"This device is in\" box and its menu stay inside the rail", rail and all(x <= 0 for x in rail), rail)
    await order_on_the_way(pg)
    await go(pg, '#overview'); await pg.wait_for_timeout(800)
    tm = await pg.evaluate(r"""async()=>{ const live=[...document.querySelectorAll('[aria-live]:not([aria-live=off]),[role=status],[role=alert],[role=log]')];
          let n=0; const mo=new MutationObserver(ms=>ms.forEach(m=>{ if(live.some(x=>x.contains(m.target))) n++; })); live.forEach(l=>mo.observe(l,{subtree:true,childList:true,characterData:true}));
          const t=document.querySelector('.ovx-timer'), first=t.textContent; await new Promise(r=>setTimeout(r,2600)); mo.disconnect();
          return {announced:n, shown:t.textContent, role:t.getAttribute('role'), name:t.getAttribute('aria-label')}; }""")
    ok("t806 the next delivery's countdown is shown but not read out each second (it was a polite live region rewritten every second)", tm['announced'] == 0 and re.fullmatch(r'\d\d:\d\d:\d\d', tm['shown'] or '') is not None, tm)
    ok("t806 the countdown is a timer whose name VoiceOver reads in words (\"Due in 5 hours 59 minutes\")", tm['role'] == 'timer' and re.fullmatch(r'Due in (\d+ hours? )?\d+ minutes?', tm['name'] or '') is not None, tm)
    ok("t806 no page errors", not errs, errs[:3])
    await ctx.close()
