"""n623 · Grid against the HIG: Page controls, Panels, Popovers (round 24 of Grid's own pass)."""
import copy, json
from core import *
from helpers import *
from grid_t600 import U600, W600

WS = copy.deepcopy(W600)
WS.update({"status": "sent", "review": {"by": "Daniel Giordano", "at": "2026-10-19T13:00:00Z"}, "sent": {"at": "2026-10-19T14:00:00Z", "emails": ["a", "b", "c"]}})
SEEDS = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps({"grid_reports/2026-10-12": WS})
NAME = """(()=>{const p=document.getElementById('rp'); const t=id=>{const e=document.getElementById(id); return e?e.textContent:null};
  return [t(p.getAttribute('aria-labelledby')), t(p.getAttribute('aria-describedby'))]})()"""
SCROLLER = "(document.querySelector('#rp .rp-b')||document.getElementById('rp-in'))"


@section(id='t623', title='n623 · Grid: Page controls, Panels, Popovers (the Download menu closes when its button scrolls away; the report is called "Weekly report" everywhere)',
         apps=['grid'], topics=['popovers', 'panels', 'menus', 'hig'], engines=('chromium', 'webkit'))
async def s_t623(br):
    for vp, touch in (((1440, 900), False), ((390, 844), True)):
        ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=False, seed=False, touch=touch)
        await ctx.add_init_script(SEEDS)
        await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, "!!document.querySelector('#rp .rp-dl')", 15000); await pg.wait_for_timeout(400)
        where = 'iPhone' if touch else 'Mac'
        await pg.click('.rp-dl'); await pg.wait_for_timeout(200)
        await pg.evaluate(SCROLLER + ".scrollTop += 300"); await pg.wait_for_timeout(300)
        s = await pg.evaluate("[document.getElementById('rp-dlm').hidden, document.querySelector('.rp-dl').getAttribute('aria-expanded'), document.activeElement.classList.contains('rp-dl')]")
        ok(f'n623 (HIG Popovers): on a {where}, scrolling the report closes the open Download menu (it rode off the top with its button) and the focus goes back to Download',
           s == [True, 'false', True], s)
        await pg.evaluate(SCROLLER + ".scrollTop = 0"); await pg.wait_for_timeout(200)
        await pg.click('.rp-dl'); await pg.wait_for_timeout(200)
        await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(150)
        k = await pg.evaluate("[document.getElementById('rp-dlm').hidden, document.activeElement.textContent, " + SCROLLER + ".scrollTop]")
        await pg.set_viewport_size({'width': vp[0] - 40, 'height': vp[1]}); await pg.wait_for_timeout(300)
        rz = await pg.evaluate("document.getElementById('rp-dlm').hidden")
        await pg.set_viewport_size({'width': vp[0], 'height': vp[1]}); await pg.wait_for_timeout(200)
        ok(f'n623: on a {where}, moving through the menu with the arrows keeps it open (no scroll of its own); a change of window size closes it',
           k[0] is False and k[1] == 'ICU PDF' and rz is True, (k, rz))
        await pg.evaluate("window.__printed = 0; window.print = function () { window.__printed++; }; 0")
        await pg.click('.rp-dl'); await pg.wait_for_timeout(150)
        await pg.click('#rp [data-act=print]'); await pg.wait_for_timeout(300)
        one = await pg.evaluate("[window.__printed, document.getElementById('rp-dlm').hidden]")
        ok(f'n623: on a {where}, with the menu open, one click on Print… closes the menu and prints', one == [1, True], one)
        ok(f'n623: no page errors ({where})', not errs, errs)
        await ctx.close()

    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEEDS)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, "!!document.querySelector('#rp .rp-k')", 15000); await pg.wait_for_timeout(400)
    rk = await pg.evaluate("document.querySelector('#rp .rp-k').textContent"); rn = await pg.evaluate(NAME)
    pill = await pg.evaluate("document.querySelector('#rp-pill span').firstChild.textContent")
    ok('n623 (HIG Panels): the report is called "Weekly report" over its heading, on its button and to VoiceOver (it was "Weekly leadership", and VoiceOver named it by the verdict); the verdict is its description',
       rk == 'Weekly report · Week of Oct 12–18, 2026' and pill == 'Weekly report' and rn == ['Weekly report · Week of Oct 12–18, 2026', 'A steady week, with longer waits on Saturday.'], (rk, pill, rn))
    await pg.evaluate("location.hash='#visits/2026-10-12/door-to-doctor'"); await pg.wait_for_timeout(800); vn = await pg.evaluate(NAME)
    await pg.evaluate("location.hash='#trend/door-to-doctor/2026-10-12'"); await pg.wait_for_timeout(800); tn = await pg.evaluate(NAME)
    ok('n623: a visits list and a trend are named by their own titles ("Longest waits for a doctor", "Door to doctor"), with the week as the description',
       vn == ['Longest waits for a doctor', 'Visits · Oct 12–18'] and tn == ['Door to doctor', 'Last 8 weeks · Oct 12–18'], (vn, tn))
    ok('n623: no page errors (names)', not errs, errs)
    await ctx.close()
