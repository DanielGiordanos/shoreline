"""n812 · Kura against the HIG: Charts, Image views, Text views (round 13 of Kura's own pass).

Same setup as t800 to t811: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"

async def k812(br, hash='#insights'):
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

async def open_edit(pg):
    await pg.locator('.kura-main .inventory-desktop table tbody tr', has_text='Examination gloves').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open] .item-actions button', has_text='More').first.click(); await pg.wait_for_timeout(500)
    await pg.locator('[role=menuitem]', has_text='Edit item').first.click(); await pg.wait_for_timeout(900)

@section(id='t812', title="n812 · Kura: Charts, Image views, Text views (the week chart is one Tab stop with arrow keys and says its summary; weeks name their areas; a key when there's waste; sparklines read in order with a total; a label's barcode isn't read twice; typed lines are kept; writing boxes grow)",
         apps=['kura'], topics=['charts', 'images', 'text-views', 'hig'], engines=('chromium', 'webkit'))
async def s_t812(br):
    ctx, pg, errs = await k812(br, '#insights')
    a = await pg.evaluate("(()=>{const g=document.querySelector('.ins-cols');const c=[...g.querySelectorAll('.ins-col')];return [c.length, c.filter(x=>x.tabIndex>=0).map(x=>x.getAttribute('aria-label')), g.getAttribute('aria-label'), document.querySelector('.ins-readout').getAttribute('aria-live'), document.querySelector('.ins-readout').getAttribute('aria-hidden'), c.map(x=>x.getAttribute('aria-label').split(':')[0])]})()")
    W = a[5]   # the engine's eight rolling weeks; their dates move with the clock, so the check reads them rather than fixing them
    ok("t812 the week chart is one Tab stop, on the chosen week (it was eight), and its name says the main message first",
       a[0] == 8 and a[1] == ['This week: $0.00 used'] and a[2] == f'Stock used each week, last 8 weeks: $132.50 in all, the most ($132.50) in the w{W[6][1:]}. Left and right arrows move between weeks.', a[:3])
    ok("t812 the readout is for the eye, not a live region (VoiceOver heard each week twice)", a[3] is None and a[4] == 'true', a[3:])
    await pg.locator('.ins-col.is-now').focus()
    seen = []
    for k in ('ArrowLeft', 'ArrowLeft', 'Home', 'End', 'ArrowRight'):
        await pg.keyboard.press(k); await pg.wait_for_timeout(200)
        seen.append(await pg.evaluate("[document.activeElement?.getAttribute('aria-label')?.split(':')[0], document.activeElement?.getAttribute('aria-pressed'), [...document.querySelectorAll('.ins-col')].filter(x=>x.tabIndex>=0).length]"))
    ok("t812 ← → Home and End move along the weeks, the chosen week follows, and it stays one Tab stop (the arrows did nothing)",
       [s[0] for s in seen] == [W[6], W[5], W[0], 'This week', 'This week'] and all(s[1] == 'true' and s[2] == 1 for s in seen), seen)
    b = await pg.evaluate("[...document.querySelectorAll('.ins-col')].map(x=>x.getAttribute('aria-label')).find(n=>n.startsWith('%s:'))" % W[6])
    ok("t812 a week's name says where it was used most, in full (the chips were initials)", b == W[6] + ': $132.50 used, most in ICU, Emergency and Central Supply', b)
    c = await pg.evaluate("[...document.querySelectorAll('.ins-spark')].map(s=>s.getAttribute('aria-label')).find(l=>/12/.test(l))")
    ok("t812 a sparkline reads oldest first with its total (it was a bare list)", c == 'Used each week for the last 8 weeks, oldest first: 0, 0, 0, 0, 0, 0, 12 and 0. 12 each in all.', c)
    d0 = await pg.evaluate("!!document.querySelector('.ins-legend')")
    await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1300)
    await pg.locator('.kura-main .inventory-desktop table tbody tr', has_text='Examination gloves').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open] .item-actions button', has_text='More').first.click(); await pg.wait_for_timeout(500)
    await pg.locator('[role=menuitem]', has_text='Waste, return or correct').first.click(); await pg.wait_for_timeout(900)
    await pg.locator('dialog[open] textarea').last.fill('Dropped on the floor'); await pg.wait_for_timeout(200)
    await pg.locator('dialog[open] button[type=submit]').last.click(); await pg.wait_for_timeout(2500)
    await pg.evaluate("location.hash='#insights'"); await pg.wait_for_timeout(1500)
    d = await pg.evaluate("[document.querySelector('.ins-legend')?.innerText.replace(/\\n/g,' '), document.querySelector('.ins-legend')?.getAttribute('aria-hidden'), document.querySelector('.ins-col.is-now')?.getAttribute('aria-label'), !!document.querySelector('.ins-col.is-now .ins-col-seg.is-waste')]")
    ok("t812 with waste the chart shows a key (Used, Wasted), and the week's name says what was wasted", d0 is False and d[0] in ('Used Wasted', 'UsedWasted') and d[1] == 'true' and 'wasted' in (d[2] or '') and d[3] is True, [d0, d])
    await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1300)
    await pg.locator('.kura-main').get_by_role('button', name='Select').click(); await pg.wait_for_timeout(500)
    await pg.locator('.kura-main .inventory-desktop table tbody tr input[type=checkbox]').first.check(); await pg.wait_for_timeout(400)
    await pg.locator('.kura-main button', has_text='Print labels').first.click(); await pg.wait_for_timeout(1000)
    e = await pg.evaluate("(()=>{const l=document.querySelector('dialog[open] .print-label');const s=l?.querySelector('svg');return [s?.getAttribute('aria-hidden'), l?.querySelector('.mono')?.textContent]})()")
    ok("t812 a label's barcode picture is hidden from VoiceOver; its number, printed under it, is read once", e == ['true', 'KURA1001'], e)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    await pg.locator('.kura-main').get_by_role('button', name='Select').click(); await pg.wait_for_timeout(500)
    await open_edit(pg)
    notes = pg.locator('dialog[open] textarea').nth(1)
    f0 = await notes.evaluate("t=>[Math.round(t.getBoundingClientRect().height), getComputedStyle(t).resize]")
    await notes.fill('Keep in the blue bin.\nOrder by the case.\nThree\nFour\nFive\nSix\nSeven'); await pg.wait_for_timeout(300)
    f1 = await notes.evaluate("t=>[Math.round(t.getBoundingClientRect().height), t.scrollHeight<=t.clientHeight+1]")
    await notes.fill('\n'.join(f'Line {n}' for n in range(60))); await pg.wait_for_timeout(300)
    f2 = await notes.evaluate("t=>[Math.round(t.getBoundingClientRect().height), getComputedStyle(t).overflowY]")
    await notes.fill('Keep in the blue bin.\nOrder by the case.'); await pg.wait_for_timeout(300)
    f3 = await notes.evaluate("t=>Math.round(t.getBoundingClientRect().height)")
    ok("t812 a writing box grows with what's typed up to half the window, then scrolls, and has no drag handle (it scrolled inside from the fifth line)",
       f0[1] == 'none' and f1[0] > f0[0] and f1[1] and 440 <= f2[0] <= 460 and f2[1] == 'auto' and f3 == f0[0], [f0, f1, f2, f3])
    await pg.locator('dialog[open] button[type=submit]').last.click(); await pg.wait_for_timeout(2500)
    await pg.locator('.kura-main .inventory-desktop table tbody tr', has_text='Examination gloves').first.click(); await pg.wait_for_timeout(1000)
    await pg.locator('dialog[open] [role=tab]', has_text='Product details').click(); await pg.wait_for_timeout(600)
    g = await pg.evaluate("(()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();const dd=[...d.querySelectorAll('dt')].find(t=>/notes/i.test(t.textContent))?.nextElementSibling;return dd?dd.innerText:null})()")
    ok("t812 typed lines are kept when shown back (they ran together)", g == 'Keep in the blue bin.\nOrder by the case.', g)
    ok("t812 no page errors", not errs, errs)
    await ctx.close()
