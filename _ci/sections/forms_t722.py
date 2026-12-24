"""n722 · Forms against the HIG: Token fields, Action sheets, Alerts (round 23 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF; fictional names only."""
from core import *
from forms_t700 import forms700, add700
from forms_t706 import confirm_all

TOAST = "[...document.querySelectorAll('.toast')].map(t=>t.textContent.trim()).join(' | ')"
UNDO = "(()=>{const b=[...document.querySelectorAll('.toast button')].find(b=>b.textContent.trim()==='Undo');if(b){b.click();return 1}return 0})()"
LIVE = "(()=>{const b=document.querySelector('.map-bar [data-act=publish]');return b?b.textContent.trim():''})()"


@section(id='t722', title='n722 · Forms: Token fields, Action sheets, Alerts (Take it out of Flow and Archive form can be undone from their notice; ⌘. closes a sheet)',
         apps=['forms'], topics=['alerts', 'undo', 'keyboard'], engines=('chromium', 'webkit'))
async def s_t722(br):
    allerrs = []
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(400)
    await confirm_all(pg)
    # ⌘. closes the Publish sheet, as Escape does
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    await pg.keyboard.press('Meta+Period'); await pg.wait_for_timeout(300)
    cmd_dot = not await pg.evaluate("!!document.querySelector('.scrim')")
    if not cmd_dot:
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    # publish, then take it out of Flow and undo it
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=do-publish]').click()"); await pg.wait_for_timeout(800)
    live0 = await pg.evaluate(LIVE)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=unpublish]').click()"); await pg.wait_for_timeout(800)
    said_un = await pg.evaluate(TOAST + "+' || '+((document.querySelector('#pstatus')||{}).textContent||'')")
    draft = await pg.evaluate(LIVE)
    u1 = await pg.evaluate(UNDO); await pg.wait_for_timeout(900)
    back = await pg.evaluate(LIVE)
    said_back = await pg.evaluate(TOAST + "+' || '+((document.querySelector('#pstatus')||{}).textContent||'')")
    # archive the live form, then undo: it comes back to the library, still in Flow
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=archive]').click()"); await pg.wait_for_timeout(900)
    said_ar = await pg.evaluate(TOAST)
    arch_before = await pg.evaluate("document.querySelectorAll('.tile').length")
    u2 = await pg.evaluate(UNDO); await pg.wait_for_timeout(900)
    tiles = await pg.evaluate("[...document.querySelectorAll('.tile')].map(t=>t.getAttribute('aria-label')||t.textContent.trim())")
    said_ar2 = await pg.evaluate(TOAST)
    allerrs += errs; await ctx.close()
    ok('n722: ⌘. closes a sheet, as Escape does (HIG Alerts: Command-Period cancels)', cmd_dot, cmd_dot)
    ok('n722: Take it out of Flow says so with an Undo, and Undo puts the form back in Flow',
       live0 == 'In Flow' and 'Taken out of Flow' in said_un and draft == 'Publish…' and u1 == 1 and back == 'In Flow' and 'Back in Flow' in said_back,
       (live0, said_un, draft, u1, back, said_back))
    ok('n722: Archive form says so with an Undo, and Undo brings the form back to the library, still in Flow',
       'archived' in said_ar and u2 == 1 and any('Pvx t700 test consent' in t for t in tiles) and 'in Flow again' in said_ar2,
       (said_ar, arch_before, u2, tiles[:3], said_ar2))
    ok('n722: no page errors', not allerrs, allerrs[:3])
