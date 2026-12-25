"""n620 · Grid against the HIG: The menu bar, Toolbars, Path controls (round 21 of Grid's own pass)."""
import copy, json
from core import *
from helpers import *
from grid_t600 import U600, W600

SEED = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps({"grid_reports/2026-10-12": W600})
OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
HIDE = """(h)=>{ Object.defineProperty(document,'hidden',{configurable:true,get:()=>h}); Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'}); document.dispatchEvent(new Event('visibilitychange')); }"""
TOAST = "(()=>{const t=document.getElementById('rp-toast'); return t && !t.hidden ? t.textContent.replace('Close','').trim() : null})()"
DIRTY = "(()=>{const d=document.querySelector('#rp-commit .rp-dirty'); return d && !d.hidden ? d.textContent : null})()"
PREV = """(()=>{window.__pvxPrev=null; addEventListener('keydown',e=>{ if((e.metaKey||e.ctrlKey)&&(e.key==='s'||e.key==='S')) setTimeout(()=>{window.__pvxPrev=e.defaultPrevented},0); }, false);})()"""


async def go(pg, h, sel=OPEN):
    await pg.evaluate("h=>{location.hash=h}", h); await until(pg, sel, 8000); await pg.wait_for_timeout(350)
    return await pg.evaluate("document.title")


@section(id='t620', title='n620 · Grid: The menu bar, Toolbars, Path controls (each view names the window; ⌘S in the report saves the form with unsaved typing, not the browser\'s Save Page)',
         apps=['grid'], topics=['menu-bar', 'toolbars', 'titles', 'shortcuts', 'hig'], engines=('chromium', 'webkit'))
async def s_t620(br):
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await pg.wait_for_timeout(1500)
    t_sheet = await pg.evaluate("document.title")
    t_rep = await go(pg, '#report/2026-10-12')
    t_vis = await go(pg, '#visits/2026-10-12/door-to-doctor')
    t_tr = await go(pg, '#trend/door-to-doctor/2026-10-12')
    t_icu = await go(pg, '#report/2026-10-12/ICU')
    ok('n620 (HIG Toolbars): the weekly report names the window with its week, before the app ("Weekly report, Oct 12–18 · Grid · Pravix"); the sheet keeps "Grid · Pravix"',
       t_sheet == 'Grid · Pravix' and t_rep == 'Weekly report, Oct 12–18 · Grid · Pravix' and t_icu == t_rep, (t_sheet, t_rep, t_icu))
    ok('n620: a visits list and a trend name the window with their own titles ("Longest waits for a doctor", "Door to doctor")',
       t_vis == 'Longest waits for a doctor · Grid · Pravix' and t_tr == 'Door to doctor · Grid · Pravix', (t_vis, t_tr))

    # n608's background status still shows, and coming back restores the view's title
    await go(pg, '#report/2026-10-12')
    await pg.evaluate(HIDE, True)
    await pg.evaluate("([id, upd])=>firebase.firestore().collection('grid_reports').doc(id).update(upd)", ['2026-10-12', {'status': 'sending'}])
    await pg.wait_for_timeout(300)
    t_hid = await pg.evaluate("document.title")
    await pg.evaluate(HIDE, False); await pg.wait_for_timeout(300)
    t_back = await pg.evaluate("document.title")
    ok('n620: coming back to the tab restores the view\'s own title (n608\'s "Sending… · Grid · Pravix" still shows while Grid is in the background)',
       t_back == 'Weekly report, Oct 12–18 · Grid · Pravix' and t_hid == 'Sending… · Grid · Pravix', (t_hid, t_back))

    # ⌘S
    await pg.evaluate(PREV)
    mod = 'Meta' if 'webkit' in br.browser_type.name else 'Control'
    await pg.keyboard.press(f'{mod}+s'); await pg.wait_for_timeout(250)
    k0 = [await pg.evaluate("window.__pvxPrev"), await pg.evaluate(TOAST)]
    ok('n620 (HIG The menu bar): ⌘S with nothing unsaved says "Everything is saved." and never opens the browser\'s Save Page',
       k0 == [True, 'Everything is saved.'], k0)
    f = pg.locator('#rp-commit input, #rp-commit textarea').first
    await f.click(); await f.press('End'); await f.type(' x'); await pg.wait_for_timeout(200)
    d0 = await pg.evaluate(DIRTY)
    await pg.keyboard.press(f'{mod}+s'); await pg.wait_for_timeout(700)
    d1 = [await pg.evaluate("window.__pvxPrev"), await pg.evaluate(DIRTY), await pg.evaluate("document.activeElement.matches('#rp-commit input, #rp-commit textarea')")]
    ok('n620: ⌘S in a commitments field with unsaved typing saves it, as its Save button would, and the cursor stays in the field (it was "Not saved yet" and stayed so)',
       (d0 or '').startswith('Not saved') and d1[0] is True and not (d1[1] or '').startswith('Not saved') and d1[2] is True, (d0, d1))

    t_close = None
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    if not await pg.evaluate("document.getElementById('rp').hidden"):
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    t_close = await pg.evaluate("document.title")
    ok('n620: closing the report gives the window back to "Grid · Pravix"', t_close == 'Grid · Pravix', t_close)
    ok('n620: no page errors', not errs, errs)
    await ctx.close()
