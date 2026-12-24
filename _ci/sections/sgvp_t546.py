"""SGVP — the n546 build's own checks (Dec 14 2026): HIG Feedback, File management, Going full screen. Assets left out.
Passing messages on the Overview, curricula, Mentors and the Shadow schedule weren't announced by VoiceOver. On a profile and the
Shadow schedule, "Done editing" left edit mode without keeping the changes, and leaving the page while editing threw them away
with no warning."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'


async def page(br, path, user=ADMIN):
    ctx, pg, errs = await new_page(br, user=user)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s546', title='n546 · SGVP · Feedback, File management: messages announced; ending editing keeps changes; leaving with unkept changes asks first',
         apps=['sgvp'], topics=['feedback', 'files'], engines=('chromium', 'webkit'))
async def s_s546(br):
    errs = []
    # 1. passing messages are announced
    for path in ('sgvp/', 'sgvp/interns/kristi-wenger/curriculum/', 'sgvp/mentors/', 'sgvp/shadow-schedule/', 'sgvp/interns/kristi-wenger/'):
        ctx, pg, e = await page(br, path, INTERN)
        r = await pg.evaluate("(()=>{const t=document.getElementById('toast');return t?[t.getAttribute('role'),t.getAttribute('aria-live')]:null})()")
        ok(f'Feedback · {path}: passing messages are announced by VoiceOver (a polite status)', r == ['status', 'polite'], r)
        errs += e; await ctx.close()
    # 2. profile: Done editing keeps the changes; leaving with changes not yet kept asks
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/')
    r = await pg.evaluate("""(async()=>{IS_ADMIN=true;if(!editMode)toggleEditMode();const el=document.querySelector('[data-key="programYear"]')||document.querySelector('[data-editable][data-key]');
      el.focus();el.textContent='2026 – 2027 (test)';el.dispatchEvent(new InputEvent('input',{bubbles:true}));const k=el.dataset.key;
      const asks=window.pvxN546.dirty();toggleEditMode();await new Promise(r=>setTimeout(r,200));return [k,asks,editMode,window.pvxN546.dirty(),loadData()[k]]})()""")
    ok('File management · a profile: “Done editing” keeps an unsaved change (it left without saving) and edit mode ends',
       r[1] is True and r[2] is False and r[3] is False and r[4] == '2026 – 2027 (test)', r)
    await pg.evaluate("""IS_ADMIN=true;if(!editMode)toggleEditMode();const el=document.querySelector('[data-editable][data-key]');el.textContent+='!';el.dispatchEvent(new InputEvent('input',{bubbles:true}))""")
    asked = []
    pg.on('dialog', lambda d: (asked.append(d.type), asyncio.ensure_future(d.dismiss())))
    try:
        await pg.goto(f'http://127.0.0.1:{PORT}/sgvp/', timeout=5000)
    except Exception:
        pass
    await pg.wait_for_timeout(500)
    ok('Feedback · a profile: leaving with a change not yet kept asks first', asked == ['beforeunload'], asked)
    errs += e; await ctx.close()
    # 3. shadow schedule: Done editing keeps; Cancel still discards without asking
    ctx, pg, e = await page(br, 'sgvp/shadow-schedule/')
    r = await pg.evaluate("""(async()=>{window.__pvxIsAdmin=true;enterEdit();const el=document.querySelector('#editArea [data-editable]');el.textContent='Changed (test)';
      el.dispatchEvent(new InputEvent('input',{bubbles:true}));const asks=window.pvxN546.dirty();exitEdit();await new Promise(r=>setTimeout(r,200));
      return [asks,editMode,(localStorage.getItem(SH_KEY)||'').includes('Changed (test)')]})()""")
    ok('File management · Shadow schedule: “Done editing” keeps the change (it was lost on reload)', r == [True, False, True], r)
    await pg.evaluate("""window.__pvxIsAdmin=true;enterEdit();const el=document.querySelector('#editArea [data-editable]');el.textContent='Thrown away';el.dispatchEvent(new InputEvent('input',{bubbles:true}))""")
    asked = []
    pg.on('dialog', lambda d: (asked.append(d.type), asyncio.ensure_future(d.accept())))
    await pg.evaluate("cancelEdit()"); await pg.wait_for_timeout(2500)
    kept = await pg.evaluate("(localStorage.getItem(SH_KEY)||'').includes('Thrown away')")
    ok('File management · Shadow schedule: Cancel still throws the change away, without asking', asked == [] and kept is False, [asked, kept])
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:4])
