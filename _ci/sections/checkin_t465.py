"""Client Check-In — the n465 build's own checks (Nov 30 2026): HIG Icons, Layout, Materials.
Controls had fixed heights, so larger text outgrew fields, the reason box and Continue; in Arabic, Continue's arrow
pointed the wrong way."""
from core import *
from helpers import *

FIT = """(()=>{const bad=[],h={};document.querySelectorAll('input:not([type=radio]):not([type=hidden]),select:not(.lang),textarea,button.nav,.vca-date-trigger').forEach(e=>{if(!e.getClientRects().length||e.closest('#staffPanel'))return;const cs=getComputedStyle(e);
 const fs=parseFloat(cs.fontSize),pad=parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom),inner=e.clientHeight-pad,need=e.tagName==='TEXTAREA'?fs*1.5*3:fs*1.15;
 const k=e.id||String(e.className).split(' ')[0];h[k]=Math.round(e.getBoundingClientRect().height);if(inner+0.5<need)bad.push([k,Math.round(fs),Math.round(inner),Math.round(need)])});
 const n=document.getElementById('next'),a=getComputedStyle(n,'::after'),r=n.getBoundingClientRect(),rg=document.createRange();rg.selectNodeContents(n);const t=rg.getBoundingClientRect();
 const rtl=getComputedStyle(n).direction==='rtl'||document.body.classList.contains('rtl-lang');
 const arrowL=rtl?r.left+parseFloat(a.left):r.right-parseFloat(a.right)-parseFloat(a.width);
 const lines=new Set([...rg.getClientRects()].map(x=>Math.round(x.top))).size;
 return {lines,bad,h,gap:Math.round(rtl?t.left-(arrowL+parseFloat(a.width)):arrowL-t.right),arrow:a.content,arrowLeft:Math.round(arrowL-r.left),w:Math.round(r.width)}})()"""
OVER = """(()=>{const W=document.documentElement.clientWidth;const o=[];document.querySelectorAll('body *').forEach(e=>{if(e.closest('[aria-hidden=true],#staffPanel,.pvx-n463-sr'))return;const r=e.getBoundingClientRect();if(!r.width)return;
 const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return;if(r.right>W+1||r.left<-1)o.push(e.id||String(e.className).slice(0,20)||e.tagName)});return {sw:document.documentElement.scrollWidth,W,o:[...new Set(o)].slice(0,6)}})()"""


async def ci(br, vp, touch, big=False, dark=True):
    ctx, pg, errs = await new_page(br, vp=vp, touch=touch, dark=dark)
    if big: await ctx.add_init_script("document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize='200%'})")
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1300)
    return ctx, pg, errs


@section(id='c465', title='n465 · Check-In · Icons, Layout, Materials: controls grow with larger text, Continue’s word stays clear of its arrow, the arrow follows right-to-left; glass only on the floating layer',
         apps=['checkin'], topics=['layout', 'icons', 'materials'], engines=('chromium', 'webkit'))
async def s_c465(br):
    errs = []
    # 1 · larger text: every control gives its text room
    bad = {}; gaps = {}
    for vp in ((390, 844), (820, 1180)):
        ctx, pg, e = await ci(br, vp, True, big=True)
        for n in (1, 2, 3):
            await pg.evaluate(f"current={n};update()"); await pg.wait_for_timeout(250)
            if n == 1: await pg.click('#dobAgeBtn')
            r = await pg.evaluate(FIT)
            if r['bad']: bad[f'{vp[0]}·{n}'] = r['bad'][:4]
            gaps[f'{vp[0]}·{n}'] = r['gap'] if r['lines'] == 1 else -99
        errs += e; await ctx.close()
    ok('Layout · with text at 200 %, every field, pop-up, the date button, the reason box, Continue and Back are tall enough for their text (a 34-pt line sat in a 22-pt space; the reason box showed under two lines)', not bad, bad)
    ok('Layout · Continue’s word never runs under its arrow and never breaks, on an iPhone with text at 200 % too (it ran 13 pt under it); there Back and Continue stack', min(gaps.values()) >= 4, gaps)
    # 2 · normal text: the same sizes as before
    sizes = {}
    for vp, touch in (((820, 1180), True), ((1440, 900), False)):
        ctx, pg, e = await ci(br, vp, touch)
        h = {}
        for n in (1, 2, 3):
            await pg.evaluate(f"current={n};update()"); await pg.wait_for_timeout(250)
            # n477: the poison-control panel shows only when a toxin is mentioned
            if n == 3: await pg.fill('#reason', 'She may have had some ibuprofen.'); await pg.wait_for_timeout(300)
            h.update((await pg.evaluate(FIT))['h'])
        sizes[vp[0]] = {k: h.get(k) for k in ('petName', 'species', 'birthdayTrigger', 'first', 'back', 'next', 'reason', 'toxMedication')}
        errs += e; await ctx.close()
    ok('Layout · at the usual text size nothing moves: fields, pop-ups and the date button 46 pt, Continue and Back 46, the reason box 106, poison-control fields 44 on touch and 40 with a mouse',
       sizes[820] == {'petName': 46, 'species': 46, 'birthdayTrigger': 46, 'first': 46, 'back': 46, 'next': 46, 'reason': 106, 'toxMedication': 44}
       and sizes[1440]['toxMedication'] == 40 and sizes[1440]['petName'] == 46, sizes)
    # 3 · right to left: the arrow points the way the page reads
    ctx, pg, e = await ci(br, (820, 1180), True)
    await pg.click('#langTrigger'); await pg.wait_for_timeout(300); await pg.click('.lang-option[data-lang="العربية"]'); await pg.wait_for_timeout(500)
    await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(250)
    ar = await pg.evaluate(FIT)
    await pg.click('#langTrigger'); await pg.wait_for_timeout(300); await pg.click('.lang-option[data-lang="English"]'); await pg.wait_for_timeout(500)
    en = await pg.evaluate(FIT)
    ok('Icons · in Arabic, Continue’s arrow points left and sits at its left end, clear of the word; back in English it points right, at the right end (it pointed right in Arabic too)',
       ar['arrow'] == '"←"' and ar['arrowLeft'] < 20 and ar['gap'] >= 4 and en['arrow'] == '"→"' and en['arrowLeft'] > en['w'] - 60, [ar['arrow'], ar['arrowLeft'], ar['gap'], en['arrow'], en['arrowLeft'], en['w']])
    errs += e; await ctx.close()
    # 4 · materials: glass only on the floating layer
    glass = {}
    for dark in (True, False):
        ctx, pg, e = await ci(br, (820, 1180), True, dark=dark)
        await pg.click('#langTrigger'); await pg.wait_for_timeout(300)
        glass['dark' if dark else 'light'] = await pg.evaluate("[...document.querySelectorAll('body *')].filter(e=>{const c=getComputedStyle(e);return c.backdropFilter&&c.backdropFilter!=='none'&&e.getClientRects().length}).map(e=>e.id||String(e.className).split(' ')[0]).sort()")
        errs += e; await ctx.close()
    ok('Materials · glass only on the floating layer (the top bar and the open language menu), in dark and light; the card and the form are solid',
       glass == {'dark': ['langMenu', 'top'], 'light': ['langMenu', 'top']}, glass)
    # 5 · nothing scrolls sideways
    over = {}
    for vp, big in (((320, 640), False), ((390, 844), True), ((507, 1180), False), ((1180, 820), False), ((1440, 900), True)):
        ctx, pg, e = await ci(br, vp, vp[0] < 1300, big=big)
        for n in (1, 2, 3, 4, 5):
            await pg.evaluate(f"current={n};update()"); await pg.wait_for_timeout(200)
            r = await pg.evaluate(OVER)
            if r['o'] or r['sw'] > r['W']: over[f'{vp[0]}{"·200%" if big else ""}·{n}'] = r
        errs += e; await ctx.close()
    ok('Layout · nothing runs off the screen or scrolls sideways, from a 320-pt iPhone to a Mac, in a 507-pt split view and with text at 200 %', not over, over)
    ok('No page errors (n465)', not errs, errs)
