"""Client Check-In — the n466 build's own checks (Nov 30 2026): HIG Motion, Privacy, SF Symbols.
On the shared iPad an abandoned check-in stayed on screen for the next person, and a finished one stayed until
reloaded (Daniel chose: ask, then clear); a step change scrolled smoothly even with Reduce Motion."""
from core import *
from helpers import *

IDLE = "window.__ciIdleMs=[2500,2500,2500]"
SHEET = """(()=>{const s=document.getElementById('ciIdle'),b=s&&s.querySelector('[role=alertdialog]');return s?{show:s.classList.contains('show'),modal:b.getAttribute('aria-modal'),
  t:document.getElementById(b.getAttribute('aria-labelledby')).textContent,p:document.getElementById(b.getAttribute('aria-describedby')).textContent,
  focus:document.activeElement.id,inert:document.querySelector('.shell').hasAttribute('inert'),go:document.getElementById('ciIdleGo').textContent,over:document.getElementById('ciIdleOver').textContent}:null})()"""


async def ci(br, extra=IDLE, reduce=False):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True)
    if extra: await ctx.add_init_script(extra)
    if reduce: await pg.emulate_media(reduced_motion='reduce')
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1200)
    return ctx, pg, errs


async def cleared(pg):
    try:
        await pg.wait_for_function("!window.__beforeReload&&document.readyState==='complete'&&!!document.getElementById('ciIdle')&&document.getElementById('petName').value===''&&!document.getElementById('ciIdle').classList.contains('show')", timeout=8000)
        await pg.wait_for_timeout(300)
        return await pg.evaluate("[document.getElementById('petName').value, current, document.getElementById('first').value]")
    except Exception as e:
        return str(e)[:80]


@section(id='c466', title='n466 · Check-In · Motion, Privacy, SF Symbols: an unfinished check-in left alone asks “Still checking in?”, then clears; a finished one returns to the start; Reduce Motion jumps instead of scrolling',
         apps=['checkin'], topics=['privacy', 'motion'], engines=('chromium', 'webkit'))
async def s_c466(br):
    errs = []
    # 1 · nothing entered: nothing asks
    ctx, pg, e = await ci(br)
    await pg.wait_for_timeout(3300)
    fresh = await pg.evaluate(SHEET)
    # 2 · something entered, then left alone: asked, in an alert, in the page's language
    await pg.evaluate('window.__beforeReload=1'); await pg.fill('#petName', 'Layla'); await pg.wait_for_timeout(3000)
    a1 = await pg.evaluate(SHEET)
    ok('Privacy · a check-in left alone with something entered asks “Still checking in?”: an alert that says what will happen (“…cleared in 1 minute”), focus on Continue, the form behind out of reach; a fresh page never asks',
       not fresh['show'] and a1['show'] and a1['modal'] == 'true' and a1['t'] == 'Still checking in?' and 'cleared in 1 minute' in a1['p'] and a1['focus'] == 'ciIdleGo' and a1['inert'] and a1['over'] == 'Start over', [fresh, a1])
    # 3 · Continue keeps everything
    await pg.click('#ciIdleGo'); await pg.wait_for_timeout(300)
    c1 = await pg.evaluate("[document.getElementById('ciIdle').classList.contains('show'),document.getElementById('petName').value,document.activeElement.id,document.querySelector('.shell').hasAttribute('inert')]")
    # 4 · no answer: cleared, back at step 1
    await pg.evaluate("current=2;update()"); await pg.fill('#first', 'Alex'); await pg.wait_for_timeout(3000)
    a2 = await pg.evaluate("document.getElementById('ciIdle').classList.contains('show')")
    c2 = await cleared(pg)
    ok('Privacy · Continue keeps what was entered and returns to it; with no answer for the next minute, everything entered is cleared and Check-In starts again at step 1 (it stayed on screen for the next person)',
       c1 == [False, 'Layla', 'petName', False] and a2 and c2 == ['', 1, ''], [c1, a2, c2])
    errs += e; await ctx.close()
    # 5 · Start over, in Spanish
    ctx, pg, e = await ci(br)
    await pg.click('#langTrigger'); await pg.wait_for_timeout(300); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(400)
    await pg.evaluate('window.__beforeReload=1'); await pg.fill('#petName', 'Layla'); await pg.wait_for_timeout(3000)
    es = await pg.evaluate(SHEET)
    await pg.click('#ciIdleOver')
    c3 = await cleared(pg)
    ok('Privacy · the question is in the page’s language (“¿Sigue registrándose?”, Continuar, Empezar de nuevo), and Start over clears at once',
       es['t'] == '¿Sigue registrándose?' and es['go'] == 'Continuar' and es['over'] == 'Empezar de nuevo' and c3 == ['', 1, ''], [es, c3])
    errs += e; await ctx.close()
    # 6 · never while the urgent notice is up
    ctx, pg, e = await ci(br)
    await pg.evaluate("current=3;update()"); await pg.click('#reason'); await pg.keyboard.type('He is not breathing well and collapsed', delay=5)
    await pg.wait_for_timeout(5600)
    u = await pg.evaluate("[document.getElementById('urgentInterrupt').classList.contains('show'), document.getElementById('ciIdle').classList.contains('show'), document.getElementById('reason').value.length>10]")
    ok('Privacy · while “Please notify reception now” is up (reception is on the way), nothing asks and nothing is cleared', u == [True, False, True], u)
    errs += e; await ctx.close()
    # 7 · after a submission: Start a new check-in, and back to the start on its own
    for how in ('button', 'wait'):
        ctx, pg, e = await ci(br)
        await pg.evaluate("current=2;update()"); await pg.fill('#first', 'Alex'); await pg.fill('#last', 'Synthetic')
        await pg.evaluate("current=4;update()"); await pg.check('input[name=cpr][value=CPR]'); await pg.click('#sig1'); await pg.check('input[name=stab][value=AUTHORIZED]'); await pg.click('#sig2')
        await pg.evaluate("current=5;update()"); await pg.evaluate("document.getElementById('next').click()")
        await pg.wait_for_selector('#ciRestart', timeout=4000); await pg.evaluate('window.__beforeReload=1')
        d = await pg.evaluate("[document.getElementById('ciRestart').textContent, document.getElementById('ciRestartNote').textContent, Object.keys(window.__fs||{}).filter(k=>k.startsWith('client_intakes/')).length]")
        if how == 'button': await pg.click('#ciRestart')
        c4 = await cleared(pg)
        if how == 'button': d1, cb = d, c4
        else: d2, cw = d, c4
        errs += e; await ctx.close()
    ok('Privacy · once a check-in has reached the hospital, the confirmation offers “Start a new check-in” and says it returns to the start in 1 minute; either way the next owner starts on a clean step 1',
       d1[0] == 'Start a new check-in' and 'returns to the start in 1 minute' in d1[1] and d1[2] == 1 and cb == ['', 1, ''] and d2[2] == 1 and cw == ['', 1, ''], [d1, cb, d2, cw])
    # 8 · Reduce Motion
    got = {}
    for reduce in (False, True):
        ctx, pg, e = await ci(br, extra=None, reduce=reduce)
        await pg.evaluate("window.__sc=[];const o=window.scrollTo.bind(window);window.scrollTo=function(a){window.__sc.push(a&&a.behavior);return o.apply(this,arguments)}")
        await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(200)
        got['reduce' if reduce else 'normal'] = await pg.evaluate("window.__sc.filter(Boolean)")
        errs += e; await ctx.close()
    ok('Motion · with Reduce Motion, a step change jumps to the top instead of scrolling smoothly; otherwise it still scrolls',
       got['reduce'] and set(got['reduce']) == {'auto'} and got['normal'] and set(got['normal']) == {'smooth'}, got)
    ok('No page errors (n466)', not errs, errs)
