"""n809 · Kura against the HIG: Offering help, Onboarding, Playing audio (round 10 of Kura's own pass).

Same setup as t800 to t808: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json), or an empty workspace for the first run. Never the real workspace."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
OPEN = "[...document.querySelectorAll('dialog[open]')].map(d=>(d.querySelector('h2')||{}).textContent)"
TIP = "(s=>[...document.querySelectorAll(s)].filter(b=>b.getClientRects().length).map(b=>[b.getAttribute('aria-label'),b.getAttribute('title')]))"

async def k809(br, hash='#overview', seed=K_SEED, wait=READY):
    ctx = await br.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block', timezone_id='America/New_York', locale='en-US')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, seed) + K_FAKE)
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        elif u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    await until(pg, wait, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs

def says_what(pairs):
    """every tooltip there, and none just repeats its control's name"""
    return bool(pairs) and all(t and n and t.strip().lower() != n.strip().lower() for n, t in pairs)

@section(id='t809', title="n809 · Kura: Offering help, Onboarding, Playing audio (tooltips say what a control does, icon-only controls have one, Keyboard shortcuts from ? or search in this computer's keys, a new workspace starts with its areas, no sound)",
         apps=['kura'], topics=['help', 'tooltips', 'shortcuts', 'onboarding', 'audio', 'hig'], engines=('chromium', 'webkit'))
async def s_t809(br):
    ctx, pg, errs = await k809(br, '#overview')
    a = await pg.evaluate(TIP + "('.ovx-actions .ovx-round, .ovx-expand')")
    ok("t809 the Overview's round buttons say what they do, not their names", says_what(a) and len(a) >= 5, a)
    b = await pg.evaluate(TIP + "('.ovx-step')")
    ok("t809 the area arrows have tooltips", b == [['Previous area', 'Show the previous area'], ['Next area', 'Show the next area']], b)
    t0 = await pg.evaluate("document.querySelector('.kura-theme-toggle').title")
    await pg.locator('.kura-theme-toggle').click(); await pg.wait_for_timeout(800)
    t1 = await pg.evaluate("document.querySelector('.kura-theme-toggle').title")
    await pg.locator('.kura-theme-toggle').click(); await pg.wait_for_timeout(800)
    ok("t809 the day/night switch says what it will do, and follows the look", [t0, t1] == ['Switch to the dark look', 'Switch to the light look'], [t0, t1])
    await pg.evaluate("location.hash='#insights'"); await pg.wait_for_timeout(1800)
    c = await pg.evaluate(TIP + "('.ins-round')")
    ok("t809 Insights' round buttons have tooltips that say what they do", says_what(c) and len(c) >= 3, c)
    await pg.evaluate("location.hash='#locations'"); await pg.wait_for_timeout(1300)
    await pg.locator('.kura-main').get_by_role('button', name='Add location').first.click(); await pg.wait_for_timeout(700)
    d = await pg.evaluate("[...document.querySelectorAll('dialog[open] .pv-dialog-head .pv-icon-button')].map(b=>[b.getAttribute('aria-label'),b.title])")
    ok("t809 a sheet's Close says “Close (Esc)”", d == [['Close dialog', 'Close (Esc)']], d)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    # Keyboard shortcuts
    await pg.keyboard.press('Shift+Slash'); await pg.wait_for_timeout(700)
    e = [await pg.evaluate(OPEN), await pg.evaluate("[...document.querySelectorAll('dialog[open] .kura-keys dt')].map(x=>[...x.childNodes].map(n=>n.textContent.trim()).filter(Boolean).join(' '))")]
    ok("t809 ? opens Keyboard shortcuts, in this computer's keys", e[0] == ['Keyboard shortcuts'] and all(x in e[1] for x in ('Ctrl+K or /', '↑ ↓ then Enter', 'Alt+N')) and '?' in e[1], e)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(1300)
    await pg.get_by_role('searchbox', name='Search inventory').click(); await pg.keyboard.type('?'); await pg.wait_for_timeout(600)
    f = await pg.evaluate(OPEN)
    ok("t809 typing ? in a field types it, and opens nothing", f == [], f)
    await pg.get_by_role('searchbox', name='Search inventory').fill(''); await pg.wait_for_timeout(400)
    await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(700); await pg.keyboard.type('help'); await pg.wait_for_timeout(700)
    g = await pg.evaluate("document.querySelector('.kura-search-results').innerText.trim()")
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(800)
    g2 = await pg.evaluate(OPEN)
    ok("t809 searching “help” offers Keyboard shortcuts, and Return opens them", 'Keyboard shortcuts' in g and g2 == ['Keyboard shortcuts'], [g, g2])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(700); await pg.keyboard.type('gauze'); await pg.wait_for_timeout(700)
    h = await pg.evaluate("document.querySelector('.kura-search-results').innerText")
    ok("t809 an ordinary search doesn't offer help", 'Keyboard shortcuts' not in h and 'gauze' in h.lower(), h[:120])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    i = await pg.evaluate("[document.querySelectorAll('audio').length, typeof window.AudioContext === 'function' ? 'ok' : 'none', [...document.querySelectorAll('video')].filter(v=>!v.muted).length]")
    ok("t809 Kura plays no sound", i[0] == 0 and i[2] == 0, i)
    ok("t809 no page errors", not errs, errs[:3])
    await ctx.close()
    # Onboarding: a new, empty workspace
    ctx, pg, errs = await k809(br, '', '{}', "!!document.querySelector('form')")
    await pg.get_by_label('Organization').fill('Pretend Animal Hospital'); await pg.get_by_label('Hospital').fill('Pretend Animal Hospital (test)')
    await pg.get_by_label('Your name').fill('Test Person')
    await pg.get_by_role('button', name='Create Kura workspace').click()
    await until(pg, READY, 60000); await pg.wait_for_timeout(2500)
    j = await pg.evaluate("[(document.querySelector('.ovx-setup')||{}).innerText, (document.querySelector('.ovx-setup button')||{}).textContent]")
    ok("t809 a new workspace starts with its areas (it said “Your areas are ready.” over “No areas yet”)", bool(j[0]) and j[0].startswith('Start with your areas.') and j[1] == 'Add areas', j)
    await pg.locator('.ovx-setup button').click(); await pg.wait_for_timeout(1200)
    k = await pg.evaluate("[location.hash, document.querySelector('.kura-main h1')?.textContent]")
    ok("t809 Add areas goes to Locations", k == ['#locations', 'Locations'], k)
    await ctx.close()
