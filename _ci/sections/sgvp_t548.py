"""SGVP — the n548 build's own checks (Dec 15 2026): HIG Managing notifications, Modality, Multitasking. Assets left out.
A profile's update editor and time-off form threw typing away on Escape, a click outside or Cancel. The L.U.N.A. welcome and
the "Forgot your password?" note weren't dialogs and ignored Escape. A page left open kept showing the day it was opened, and
Mentors' "In office / Away" never changed while the page was open."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
SHOWN = "(id)=>{const o=document.getElementById(id);return !!o&&o.classList.contains('show')}"
ASK = "!!document.querySelector('.pvx-n548-ask')"


async def page(br, path, user=ADMIN, wait=2800):
    ctx, pg, errs = await new_page(br, user=user)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(wait)
    return ctx, pg, errs


@section(id='s548', title='n548 · SGVP · Modality, Multitasking: forms ask before discarding typing; welcome and note are dialogs; open pages follow the day and the clock',
         apps=['sgvp'], topics=['modality', 'multitasking'], engines=('chromium', 'webkit'))
async def s_s548(br):
    errs = []
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/')
    # 1. the update editor: Escape with typing asks; Keep editing keeps it; Discard closes
    await pg.evaluate('fxOpen()'); await pg.wait_for_timeout(300)
    await pg.fill('#fxT', 'Grand rounds moved to Friday'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    r = [await pg.evaluate(SHOWN, 'fxScrim'), await pg.evaluate(ASK), await pg.evaluate("document.activeElement.className"),
         await pg.evaluate("document.querySelector('.pvx-n548-ask')?.getAttribute('role')")]
    ok('Modality · the update editor: Escape with typing in it asks “Discard this update?” instead of closing', r == [True, True, 'pvx-n548-keep', 'alertdialog'], r)
    await pg.click('.pvx-n548-keep'); await pg.wait_for_timeout(200)
    r = [await pg.evaluate(SHOWN, 'fxScrim'), await pg.evaluate(ASK), await pg.input_value('#fxT')]
    ok('Modality · Keep editing returns to the form with the typing kept', r == [True, False, 'Grand rounds moved to Friday'], r)
    await pg.mouse.click(4, 450); await pg.wait_for_timeout(300)
    ok('Modality · a click outside asks too', await pg.evaluate(ASK) and await pg.evaluate(SHOWN, 'fxScrim'))
    await pg.click('.pvx-n548-drop'); await pg.wait_for_timeout(300)
    ok('Modality · Discard closes the editor', not await pg.evaluate(SHOWN, 'fxScrim') and not await pg.evaluate(ASK))
    # untouched form closes straight away; saving closes without asking
    await pg.evaluate('fxOpen()'); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    ok('Modality · an untouched editor closes on Escape without asking', not await pg.evaluate(SHOWN, 'fxScrim') and not await pg.evaluate(ASK))
    await pg.evaluate('fxOpen()'); await pg.wait_for_timeout(300); await pg.fill('#fxT', 'Saved update (test)')
    await pg.evaluate("fxSave('draft')"); await pg.wait_for_timeout(800)
    ok('Modality · saving closes the editor without asking', not await pg.evaluate(SHOWN, 'fxScrim') and not await pg.evaluate(ASK))
    # 2. the time-off form: Done with typing asks; after Add request it doesn't
    await pg.evaluate('toOpen()'); await pg.wait_for_timeout(300)
    await pg.fill('#toReason', 'Board exam'); await pg.evaluate('toClose()'); await pg.wait_for_timeout(300)
    r = [await pg.evaluate(SHOWN, 'toScrim'), await pg.evaluate("document.querySelector('.pvx-n548-ask p')?.textContent")]
    ok('Modality · the time-off form: Done with typing in it asks “Discard this request?”', r == [True, 'Discard this request?'], r)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    ok('Modality · Escape on the question goes back to the form', await pg.evaluate(SHOWN, 'toScrim') and not await pg.evaluate(ASK) and await pg.input_value('#toReason') == 'Board exam')
    await pg.fill('#toStart', '2027-01-20'); await pg.evaluate('toSave()'); await pg.wait_for_timeout(300)
    await pg.evaluate('toClose()'); await pg.wait_for_timeout(300)
    ok('Modality · after Add request, Done closes without asking', not await pg.evaluate(SHOWN, 'toScrim') and not await pg.evaluate(ASK))
    # 3. the welcome and the note are dialogs; Escape dismisses them
    await pg.evaluate('showWelcome()'); await pg.wait_for_timeout(900)
    r = await pg.evaluate("(()=>{const c=document.getElementById('welcomeCard');return [c.getAttribute('role'),c.getAttribute('aria-modal'),!!document.getElementById(c.getAttribute('aria-labelledby')),document.activeElement.id]})()")
    ok('Modality · the L.U.N.A. welcome is a dialog named by its greeting, with focus on its button', r == ['dialog', 'true', True, 'welcomeBtn'], r)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    ok('Modality · Escape dismisses the welcome', not await pg.evaluate(SHOWN, 'welcomeOverlay'))
    await pg.evaluate("showInfo('Forgot your password?','For security, account access is managed by your Program Manager.')"); await pg.wait_for_timeout(300)
    r = await pg.evaluate("(()=>{const c=document.querySelector('#infoModal .info-card');return [c.getAttribute('role'),c.getAttribute('aria-labelledby'),document.activeElement.className]})()")
    ok('Modality · the “Forgot your password?” note is a dialog with focus on “Got it”', r == ['dialog', 'infoTitle', 'info-btn'], r)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    ok('Modality · Escape closes the note', not await pg.evaluate(SHOWN, 'infoModal'))
    errs += e; await ctx.close()
    # 4. a new day: the page refreshes when looked at, not while someone is typing
    ctx, pg, e = await page(br, 'sgvp/', INTERN)
    await pg.evaluate("window.__n548=1; pvxN548Day._set('2000-1-1')")
    await pg.focus('.pvx-ask-in, #pvxAskIn, input[type=search], input[type=text]')
    await pg.evaluate("pvxN548Day.check()"); await pg.wait_for_timeout(600)
    kept = await pg.evaluate("window.__n548 === 1")
    await pg.evaluate("document.activeElement.blur()")
    await pg.evaluate("pvxN548Day.check()"); await pg.wait_for_timeout(2500)
    gone = await pg.evaluate("window.__n548 === undefined")
    ok('Multitasking · a page left open since another day refreshes when looked at, but not while someone is typing', kept and gone, [kept, gone])
    errs += e; await ctx.close()
    # 5. mentors: In office / Away follows the clock
    ctx, pg, e = await page(br, 'sgvp/mentors/', INTERN)
    r = await pg.evaluate("""(()=>{const o=schStatus;window.schStatus=function(n){return {cls:'away',label:'Away · test '+n}};window.pvxN548Status.tick();
      const changed=window.pvxN548Status.tick()||document.body.innerText.includes('Away · test');window.schStatus=o;return changed})()""")
    ok('Multitasking · Mentors: a status change while the page is open shows without a reload', r is True, r)
    errs += e; await ctx.close()
    ok('n548 pages: no script errors', not errs, errs[:3])
