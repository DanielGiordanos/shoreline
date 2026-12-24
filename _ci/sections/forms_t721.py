"""n721 · Forms against the HIG: Search fields, Sidebars, Tab bars (round 22 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF; fictional names only."""
from core import *
from forms_t700 import forms700, add700

SC = "(q=>{const c=document.querySelector(q);return c?getComputedStyle(c).display!=='none'&&c.getBoundingClientRect().width>0:false})"


@section(id='t721', title='n721 · Forms: Search fields, Sidebars, Tab bars (Clear buttons, 16 px on touch, each tab keeps its search, Draw a box on top, an iPhone tab bar)',
         apps=['forms'], topics=['search', 'navigation', 'touch'], engines=('chromium', 'webkit'))
async def s_t721(br):
    allerrs = []
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(500)
    # the box panel's field search: Escape clears it and keeps the focus
    await pg.evaluate("document.querySelector('.bitem').click()"); await pg.wait_for_timeout(300)
    has_bq = await pg.evaluate("!!document.querySelector('#bq')")
    if not has_bq:
        await pg.evaluate("(document.querySelector('[aria-controls=srcpick]')||document.querySelector('.disc,[data-act=showsrc]')||{click(){}}).click()"); await pg.wait_for_timeout(300)
    bq = {}
    if await pg.evaluate("!!document.querySelector('#bq')"):
        bq['empty_hidden'] = not await pg.evaluate(SC + "('#srcpick .sclr')")
        await pg.fill('#bq', 'zz'); await pg.wait_for_timeout(200)
        bq['shown'] = await pg.evaluate(SC + "('#srcpick .sclr')")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        bq['after'] = await pg.evaluate("[document.querySelector('#bq').value,document.activeElement.id]")
    # Draw a box sits above the list of boxes
    order = await pg.evaluate("(()=>{const a=document.querySelector('.side .addbox').getBoundingClientRect(),l=document.querySelector('.side [role=listbox]').getBoundingClientRect();return [Math.round(a.top),Math.round(l.top)]})()")
    # the library's search: the Clear button clears, keeps the focus and brings the forms back
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(500)
    await pg.fill('#fsearch', 'zzz'); await pg.wait_for_timeout(300)
    none = await pg.evaluate("document.querySelectorAll('.tile').length")
    shown = await pg.evaluate(SC + "('.subnav .sclr')")
    await pg.evaluate("(document.querySelector('.subnav .sclr')||{click(){}}).click()"); await pg.wait_for_timeout(400)
    cl = await pg.evaluate("[document.querySelector('#fsearch').value,document.activeElement.id,document.querySelectorAll('.tile').length]")
    # each tab keeps its own search
    await pg.fill('#fsearch', 'consent'); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-tab=signed]').click()"); await pg.wait_for_timeout(500)
    sg = await pg.evaluate("document.querySelector('#fsearch').value")
    await pg.evaluate("document.querySelector('[data-tab=lib]').click()"); await pg.wait_for_timeout(500)
    lb = await pg.evaluate("document.querySelector('#fsearch').value")
    sticky = await pg.evaluate("[getComputedStyle(document.querySelector('.subnav')).position,getComputedStyle(document.querySelector('.subnav')).top]")
    allerrs += errs; await ctx.close()
    ok('n721: the box panel\'s field search has a Clear button once there\'s text, and Escape clears it and keeps typing there',
       bq.get('empty_hidden') and bq.get('shown') and bq.get('after') == ['', 'bq'], bq)
    ok('n721: the library\'s search has a Clear button that empties it, keeps the focus in the field and brings the forms back',
       none == 0 and shown and cl[0] == '' and cl[1] == 'fsearch' and cl[2] >= 1, (none, shown, cl))
    ok('n721: each tab keeps its own search (Signed starts empty, Library still has "consent" when you come back)', sg == '' and lb == 'consent', (sg, lb))
    ok('n721: Draw a box is at the top of the sidebar, not under the list of boxes', order[0] < order[1], order)
    ok('n721: on a Mac the library\'s tabs and search stay pinned under the top bar while the list scrolls', sticky == ['sticky', '65px'], sticky)

    # iPhone: a tab bar at the bottom, 16 px search fields
    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=False, touch=True)
    await add700(pg); await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelector('.bitem').click()"); await pg.wait_for_timeout(300)
    if not await pg.evaluate("!!document.querySelector('#bq')"):
        await pg.evaluate("[...document.querySelectorAll('.insp button')].find(b=>/something else|Change/.test(b.textContent))?.click()"); await pg.wait_for_timeout(300)
    fz_bq = await pg.evaluate("(document.querySelector('#bq')&&getComputedStyle(document.querySelector('#bq')).fontSize)||'none'")
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(500)
    fz = await pg.evaluate("getComputedStyle(document.querySelector('#fsearch')).fontSize")
    tb = await pg.evaluate("(()=>{const t=document.querySelector('.subnav .tabs').getBoundingClientRect(),b=[...document.querySelectorAll('.subnav .tabs button')].map(x=>Math.round(x.getBoundingClientRect().height));return [Math.round(innerHeight-t.bottom),Math.round(t.width),b]})()")
    await pg.evaluate("document.querySelector('[data-tab=signed]').click()"); await pg.wait_for_timeout(500)
    tb2 = await pg.evaluate("[Math.round(innerHeight-document.querySelector('.subnav .tabs').getBoundingClientRect().bottom),document.querySelector('[data-tab=signed]').getAttribute('aria-current')]")
    allerrs += errs; await ctx.close()
    ok('n721: on an iPhone the search fields are 16 px, so Safari doesn\'t zoom in when one is tapped (14 px before)', fz == '16px' and fz_bq == '16px', (fz, fz_bq))
    ok('n721: on an iPhone Library | Signed is a tab bar along the bottom, full width, 44 pt or more, and stays there on Signed',
       0 <= tb[0] <= 1 and tb[1] >= 380 and all(h >= 44 for h in tb[2]) and 0 <= tb2[0] <= 1 and tb2[1] == 'page', (tb, tb2))
    ok('n721: no page errors', not allerrs, allerrs[:3])
