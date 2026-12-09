"""Client Check-In — the n494 build's own checks (Dec 8 2026): HIG Complications, Controls, Live Activities.
iPadOS stops a page's timers while the iPad sleeps, so an owner's details left on screen when it locked were still there
for the next person who woke it; behind "Still there?" the form was readable."""
from core import *
from helpers import *
from datetime import datetime, timezone


def at(ms):
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc)

WAKE = "document.dispatchEvent(new Event('visibilitychange'))"
STATE = """(()=>{const s=document.getElementById('ciIdle');return {pet:(document.getElementById('petName')||{}).value,first:(document.getElementById('first')||{}).value,cur:typeof current!=='undefined'?current:0,
 ask:!!(s&&s.classList.contains('show')),blur:getComputedStyle(document.querySelector('.shell')).filter,done:document.getElementById('complete').classList.contains('active'),flag:!!window.__beforeReload}})()"""


async def ci(br, path):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True, dark=True)
    await pg.clock.install()
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def details(pg):
    await pg.fill('#petName', 'Biscuit'); await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(200)
    await pg.fill('#first', 'Alex'); await pg.wait_for_timeout(200)


async def sleep(pg, minutes):
    """the iPad sleeps: the clock moves on, the page's timers don't run; then it wakes"""
    now = await pg.evaluate('Date.now()')
    await pg.clock.pause_at(at(now + 200)); await pg.evaluate('window.__beforeReload=1')
    await pg.clock.set_system_time(at(now + 200 + int(minutes * 60000)))
    await pg.evaluate(WAKE); await pg.wait_for_timeout(900)
    try: await pg.wait_for_load_state('load', timeout=3000)
    except Exception: pass
    await pg.wait_for_timeout(500)
    return await pg.evaluate(STATE)


@section(id='c494', title='n494 · Check-In · Complications, Controls, Live Activities (privacy where others can see): after the iPad sleeps the check-in catches up by the clock; the form is blurred behind “Still there?”',
         apps=['checkin'], topics=['privacy'], engines=('chromium', 'webkit'))
async def s_c494(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path); await details(pg)
        a = await sleep(pg, 10)
        ok(f'Privacy · {path}: an unfinished check-in on an iPad that slept 10 minutes is cleared the moment it wakes (the next person found the name still there)',
           not a['flag'] and a['pet'] == '' and a['first'] == '' and a['cur'] == 1 and not a['ask'], a)
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path); await details(pg)
        b = await sleep(pg, 3.5)
        ok(f'Privacy · {path}: after 3½ minutes asleep it wakes to “Still there?” (not cleared yet), with the form blurred behind it',
           b['flag'] and b['ask'] and b['first'] == 'Alex' and 'blur(14px)' in b['blur'], b)
        await pg.clock.resume()
        if b['ask']: await pg.click('#ciIdleGo')
        await pg.wait_for_timeout(400)
        b2 = await pg.evaluate(STATE)
        ok(f'Privacy · {path}: Continue takes the blur away and keeps what was typed', b['ask'] and not b2['ask'] and b2['blur'] == 'none' and b2['first'] == 'Alex', b2)
        c = await sleep(pg, 1)
        ok(f'Privacy · {path}: a minute asleep changes nothing (the owner may just have looked away)', c['flag'] and not c['ask'] and c['first'] == 'Alex', c)
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path); await details(pg)
        await pg.clock.run_for(180500); await pg.wait_for_timeout(300)
        shown = await pg.evaluate(STATE)
        d = await sleep(pg, 2)
        ok(f'Privacy · {path}: an iPad that falls asleep while “Still there?” is up is cleared when it wakes after the minute',
           shown['ask'] and 'blur(14px)' in shown['blur'] and not d['flag'] and d['first'] == '' and d['cur'] == 1, [shown, d])
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path)
        await pg.evaluate("current=2;update()"); await pg.fill('#first', 'Alex'); await pg.fill('#last', 'Synthetic')
        await pg.evaluate("current=4;update()"); await pg.check('input[name=cpr][value=CPR]'); await pg.click('#sig1'); await pg.check('input[name=stab][value=AUTHORIZED]'); await pg.click('#sig2')
        await pg.evaluate("current=5;update()"); await pg.evaluate("document.getElementById('next').click()")
        await pg.clock.run_for(3000); await pg.wait_for_selector('#ciRestart', timeout=6000)
        f = await sleep(pg, 5)
        ok(f'Privacy · {path}: the thank-you screen on an iPad that slept 5 minutes is back at the start when it wakes', not f['flag'] and not f['done'] and f['cur'] == 1, f)
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
