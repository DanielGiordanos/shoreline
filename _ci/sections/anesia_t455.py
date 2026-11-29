"""Anesia — the n455 build's own checks (Nov 28 2026): HIG Segmented controls (Image wells: macOS only; Pickers: following).
The segmented control inside Airway & lines ignored the arrow keys and was two Tab stops; the list's has always been one."""
from core import *
from helpers import *

ST = "[document.activeElement.innerText.trim(), [...document.querySelectorAll('#anSheet .an-atabs [role=radio]')].map(b=>b.getAttribute('aria-checked')+':'+b.tabIndex).join(','), !document.querySelector('#anSheet [data-pane=vent]').hidden, document.querySelector('#anSheet .an-atabs').getAttribute('aria-label')]"


@section(id='a455', title='n455 · Anesia · Segmented controls: Airway & lines’ switch is one Tab stop and moves with the arrow keys, Home and End, like the list’s',
         apps=['anesia'], topics=['segmented controls', 'keyboard'], engines=('chromium', 'webkit'))
async def s_a455(br):
    errs = []
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    await pg.click('[data-act=airway]'); await pg.wait_for_selector('#anSheet .an-atabs'); await pg.wait_for_timeout(400)
    a = await pg.evaluate(ST)
    ok('Airway & lines · the switch is one Tab stop, on the chosen segment, named for what it does',
       a[1] == 'true:0,false:-1' and a[3] == 'What to chart', a)
    await pg.focus('#anSheet .an-atabs [aria-checked=true]')
    await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(250); b = await pg.evaluate(ST)
    ok('…→ chooses Ventilation and shows it, with focus on it', b[0] == 'Ventilation' and b[1] == 'false:-1,true:0' and b[2], b)
    await pg.keyboard.press('Home'); await pg.wait_for_timeout(250); c = await pg.evaluate(ST)
    await pg.keyboard.press('End'); await pg.wait_for_timeout(250); d = await pg.evaluate(ST)
    ok('…Home and End go to the first and last', c[0] == 'Airway & lines' and not c[2] and d[0] == 'Ventilation' and d[2], [c, d])
    await pg.keyboard.press('Tab'); await pg.wait_for_timeout(200)
    t = await pg.evaluate("[document.activeElement.closest('.an-atabs')?'seg':'out', document.activeElement.innerText.trim().slice(0,20)]")
    ok('…Tab leaves the switch for the choices below', t[0] == 'out', t)
    await pg.keyboard.press('Shift+Tab'); await pg.wait_for_timeout(200)
    s = await pg.evaluate("document.activeElement.innerText.trim()")
    ok('…Shift-Tab comes back to the chosen segment', s == 'Ventilation', s)
    await pg.click('#anSheet .an-atabs [data-atab=dev]'); await pg.wait_for_timeout(250); m = await pg.evaluate(ST)
    ok('…a click moves the Tab stop with the choice', m[1] == 'true:0,false:-1' and not m[2], m)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    # the page's own controls still rove once the sheet is gone
    await pg.focus('.an-tools [data-act=vitals], .an-tools button')
    f0 = await pg.evaluate("document.activeElement.getAttribute('aria-label')||document.activeElement.innerText")
    await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200)
    f1 = await pg.evaluate("document.activeElement.getAttribute('aria-label')||document.activeElement.innerText")
    ok('…and the toolbar still moves with the arrow keys after the sheet closes', f0 != f1, [f0, f1])
    errs += list(e); await ctx.close()
    ok('no page errors', not errs, errs)
