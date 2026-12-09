"""Client Check-In — the n492 build's own checks (Dec 8 2026): HIG Gauges, Progress indicators, Rating indicators.
With Reduce Motion the sending spinner stood still for as long as the send took, which reads as a frozen screen."""
from core import *
from helpers import *

HOLD = """(()=>{const db=window.__ciDB;const col=db.collection.bind(db);db.collection=function(n){const c=col(n);if(n!=='client_intakes')return c;
const d=c.doc.bind(c);c.doc=function(id){const x=d(id);x.set=function(){return new Promise((res,rej)=>{window.__ciRes=res;window.__ciRej=rej;});};return x;};return c;};})()"""
SPIN = """(()=>{const s=document.querySelector('#complete .ci-spin'),cs=getComputedStyle(s);return {vis:s.getClientRects().length>0,name:cs.animationName,op:+cs.opacity,tf:cs.transform,dur:cs.animationDuration}})()"""
BAR = """(()=>{const p=document.querySelector('.progress'),i=document.getElementById('bar'),r=p.getBoundingClientRect(),b=i.getBoundingClientRect();
return {role:p.getAttribute('role'),now:p.getAttribute('aria-valuenow'),txt:p.getAttribute('aria-valuetext'),pct:Math.round(b.width/r.width*100),
from:Math.abs(b.left-r.left)<2?'left':(Math.abs(b.right-r.right)<2?'right':'?')}})()"""


async def ci(br, path, rm=False):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True, dark=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    if rm: await pg.emulate_media(reduced_motion='reduce')
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def sending(pg):
    await pg.evaluate(HOLD); await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(150)
    await pg.evaluate("submit()"); await pg.wait_for_timeout(300)


@section(id='c492', title='n492 · Check-In · Progress indicators: with Reduce Motion the sending spinner fades instead of standing still; the step bar is a determinate, leading-edge progress bar',
         apps=['checkin'], topics=['progress-indicators', 'motion'], engines=('chromium', 'webkit'))
async def s_c492(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path, rm=True)
        await sending(pg)
        a = await pg.evaluate(SPIN); await pg.wait_for_timeout(800); b = await pg.evaluate(SPIN)
        ok(f'Progress indicators · {path}: with Reduce Motion the sending spinner keeps showing it’s working: it fades (it stood still), without turning',
           a['vis'] and a['name'] == 'ciPulse' and a['tf'] == 'none' and abs(a['op'] - b['op']) > 0.1, [a, b])
        await pg.evaluate("window.__ciRes()"); await pg.wait_for_timeout(500)
        done = await pg.evaluate("[document.getElementById('complete').querySelector('h2').textContent, document.querySelector('#complete .ci-spin').getClientRects().length]")
        ok(f'Progress indicators · {path}: … and it goes away once the hospital has the check-in', done == ['Check-in submitted', 0], done)
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path)
        await sending(pg)
        s = await pg.evaluate(SPIN)
        ok(f'Progress indicators · {path}: without Reduce Motion it turns as before', s['vis'] and s['name'] == 'ciSpin', s)
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path)
        bars = []
        for st in (1, 3, 5):
            await pg.evaluate(f"current={st};update()"); await pg.wait_for_timeout(700); bars.append(await pg.evaluate(BAR))
        ok(f'Progress indicators · {path}: the step bar is a determinate progress bar that VoiceOver reads with the step (20, 60, 100 %, from the leading edge)',
           [x['pct'] for x in bars] == [20, 60, 100] and all(x['role'] == 'progressbar' and x['from'] == 'left' for x in bars) and bars[1]['txt'] == 'Step 3 of 5 · Reason for visit', bars)
        await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="العربية"]'); await pg.wait_for_timeout(400)
        await pg.evaluate("current=3;update()"); await pg.wait_for_timeout(700)
        ar = await pg.evaluate(BAR)
        ok(f'Progress indicators · {path}: in Arabic it fills from the right, the leading edge', ar['from'] == 'right' and ar['pct'] == 60, ar)
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
