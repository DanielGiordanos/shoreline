"""Client Check-In — the n487 build's own checks (Dec 7 2026): HIG Scroll views, Sheets, Windows.
On consent, the one step taller than the iPad, Continue with a choice or signature missing above left the owner at the
bottom with a general message and focus on Continue. The sticky header could hide a field scrolled into view, and inner
lists passed their swipes to the page at either end."""
from core import *
from helpers import *

GEO = """(id)=>{const e=document.getElementById(id),g=e.getBoundingClientRect(),p=e.previousElementSibling,l=p&&p.tagName==='LABEL'?p.getBoundingClientRect():g,
f=document.getElementById('foot').getBoundingClientRect(),h=document.querySelector('header.top').getBoundingClientRect(),a=document.activeElement;
return {top:Math.round(Math.min(l.top,g.top)),bottom:Math.round(g.bottom),header:Math.round(h.bottom),foot:Math.round(f.top),
focus:a.id||(a.name?'radio:'+a.name:a.tagName),marked:e.classList.contains('ci-needed')||(e.closest('.sig')||e).classList.contains('ci-needed'),msg:document.getElementById('consentError').textContent.trim().length>0}}"""


async def consent(br, path, vp):
    ctx, pg, errs = await new_page(br, vp=vp, touch=True, dark=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(900)
    await pg.evaluate("document.getElementById('first').value='Alex';document.getElementById('last').value='Rivera';current=4;update()"); await pg.wait_for_timeout(800)
    return ctx, pg, errs


async def cont_from_bottom(pg):
    await pg.evaluate("scrollTo(0,99999)"); await pg.wait_for_timeout(500)
    await pg.locator('#next').tap(force=True); await pg.wait_for_timeout(1100)


@section(id='c487', title='n487 · Check-In · Scroll views: Continue on consent scrolls to what is missing and focuses it; the header is kept clear; inner lists keep their swipes',
         apps=['checkin'], topics=['scroll-views', 'touch', 'consent'], engines=('chromium', 'webkit'))
async def s_c487(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await consent(br, path, (820, 1180))
        await cont_from_bottom(pg)
        g = await pg.evaluate(GEO, 'cprChoices')
        ok(f'Scroll views · {path}: Continue on consent with nothing chosen scrolls up to the CPR question and its choices, whole between the header and the bar, outlined for a moment, focus on a choice (it stayed at the bottom, focus on Continue)',
           g['top'] >= g['header'] and g['bottom'] <= g['foot'] and g['focus'] == 'radio:cpr' and g['marked'] and g['msg'], g)
        await pg.locator('#cprChoices .choice').first.tap(); await pg.wait_for_timeout(300)
        await cont_from_bottom(pg)
        s = await pg.evaluate(GEO, 'sig1')
        ok(f'Scroll views · {path}: with CPR chosen but not signed, Continue moves focus to its signature, in view and outlined', s['focus'] == 'sig1' and s['marked'] and s['top'] >= s['header'] and s['bottom'] <= s['foot'], s)
        # everything done: Continue goes on to Review as before
        await pg.locator('#sig1').tap(); await pg.wait_for_timeout(200)
        await pg.locator('#stabChoices .choice').first.tap(); await pg.wait_for_timeout(200)
        await pg.locator('#sig2').tap(); await pg.wait_for_timeout(200)
        await cont_from_bottom(pg)
        st = await pg.evaluate("[current, document.getElementById('consentError').textContent.trim()]")
        ok(f'Scroll views · {path}: with everything done, Continue goes on to Review as before', st[0] == 5 and st[1] == '', st)
        await pg.wait_for_timeout(3300)
        left = await pg.evaluate("document.querySelectorAll('.ci-needed').length")
        ok(f'Scroll views · {path}: the outline fades after a few seconds', left == 0, left)
        # the page knows about the header; inner lists keep their swipes
        sp = await pg.evaluate("[getComputedStyle(document.documentElement).scrollPaddingTop, ...['.bc-list','#langMenu','#emailSuggestions'].map(q=>{let x=document.querySelector(q),tmp=null;if(!x&&q==='.bc-list'){tmp=x=document.createElement('div');x.className='bc-list';document.getElementById('breedPanel').appendChild(x)}const v=x?getComputedStyle(x).overscrollBehaviorY:'none';if(tmp)tmp.remove();return v})]")
        ok(f'Scroll views · {path}: the page keeps 88 px clear under the header when it scrolls something into view, and lists and menus inside it keep a swipe to themselves at their ends',
           sp == ['88px', 'contain', 'contain', 'contain'], sp)
        errs += e; await ctx.close()
        # iPad held sideways: the signature is brought up from below the header
        ctx, pg, e = await consent(br, path, (1180, 820))
        await pg.locator('#cprChoices .choice').first.tap(); await pg.wait_for_timeout(300)
        await cont_from_bottom(pg)
        s = await pg.evaluate(GEO, 'sig1')
        ok(f'Scroll views · {path}: on the iPad held sideways, the CPR signature scrolls into view below the header, focused', s['focus'] == 'sig1' and s['top'] >= s['header'] and s['bottom'] <= s['foot'], s)
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
