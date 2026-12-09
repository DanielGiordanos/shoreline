"""Client Check-In — the n486 build's own checks (Dec 6 2026): HIG Page controls, Panels, Popovers.
With the birthday calendar open, the language button and Species opened their popovers on top of it: two at once. The
urgent alert left an open language menu behind it, and the calendar sat 3 px over the field that opened it."""
from core import *
from helpers import *

OPEN = """()=>{const v=e=>{if(!e)return false;const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0.05&&r.height>4};
return Object.entries({lang:'#langMenu',species:'#speciesPanel',sex:'#sexPanel',breed:'#breedPanel',cal:'#birthdayCalendar'}).filter(([k,q])=>v(document.querySelector(q))).map(([k])=>k)}"""
TRIG = {'lang': '#langTrigger', 'species': '#species', 'sex': '#sex', 'breed': '#breed', 'cal': '#birthdayTrigger'}


async def ci(br, path):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True, dark=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(900)
    return ctx, pg, errs


async def tap(pg, sel):
    bb = await pg.locator(sel).bounding_box()
    await pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(450)


async def move(pg, a, b):
    """open a, then tap b's control once; returns what was open after each"""
    await pg.keyboard.press('Escape'); await pg.evaluate("document.activeElement&&document.activeElement.blur()"); await pg.wait_for_timeout(250)
    await tap(pg, TRIG[a]); first = await pg.evaluate(OPEN)
    await tap(pg, TRIG[b]); return first, await pg.evaluate(OPEN)


@section(id='c486', title='n486 · Check-In · Popovers: one open at a time, one tap moves between them; the urgent alert closes them; the calendar clears its field',
         apps=['checkin'], topics=['popovers', 'touch'], engines=('chromium', 'webkit'))
async def s_c486(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path)
        # a dog, so Breed searches
        await tap(pg, '#species'); await pg.locator('#speciesPanel .bc-opt').nth(0).click(); await pg.wait_for_timeout(300)
        for a, b in (('cal', 'lang'), ('cal', 'species')):
            f, s = await move(pg, a, b)
            ok(f'Popovers · {path}: with the calendar open, one tap on {"the language button" if b == "lang" else "Species"} opens it and closes the calendar (both stayed open)',
               f == [a] and s == [b], [f, s])
        for a, b in (('species', 'cal'), ('breed', 'lang'), ('sex', 'species')):
            f, s = await move(pg, a, b)
            ok(f'Popovers · {path}: from {a}, one tap opens {b} alone', f == [a] and s == [b], [f, s])
        # the calendar doesn't cover the field that opened it
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); await tap(pg, '#birthdayTrigger')
        g = await pg.evaluate("Math.round(document.getElementById('birthdayCalendar').getBoundingClientRect().top-document.getElementById('birthdayTrigger').getBoundingClientRect().bottom)")
        ok(f'Popovers · {path}: the calendar opens 6 px below the birthday field, like the lists (it sat 3 px over it)', 4 <= g <= 8, g)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # the urgent alert closes an open popover
        await pg.evaluate("current=3;update()"); await pg.wait_for_timeout(300)
        await tap(pg, '#langTrigger')
        await pg.evaluate("(()=>{const r=document.getElementById('reason');r.value='He collapsed and is not breathing';r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('blur'));r.dispatchEvent(new Event('change',{bubbles:true}))})()")
        await pg.wait_for_function("document.getElementById('urgentInterrupt').classList.contains('show')", timeout=4000); await pg.wait_for_timeout(300)
        u = await pg.evaluate("[document.getElementById('langMenu').classList.contains('open'), document.getElementById('langTrigger').getAttribute('aria-expanded')]")
        await pg.evaluate("document.getElementById('urgentAck').click()"); await pg.wait_for_timeout(300)
        after = await pg.evaluate(OPEN)
        ok(f'Popovers · {path}: the urgent alert closes an open language menu, and nothing is left open after “I notified reception” (the menu stayed open behind it)',
           u == [False, 'false'] and after == [], [u, after])
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
