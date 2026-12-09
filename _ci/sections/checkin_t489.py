"""Client Check-In — the n489 build's own checks (Dec 7 2026): HIG Image wells, Pickers, Segmented controls.
Date of birth / Approximate age, the one segmented control, set its labels solid in fixed-height segments: at 200 % text
they ran out of the segment, unequal in English; in Russian two lines touched."""
from core import *
from helpers import *

SEG = """()=>{const g=document.querySelector('.dob-mode'),b=[...g.querySelectorAll('.dob-mode-btn')].map(x=>{const r=x.getBoundingClientRect(),cs=getComputedStyle(x);
return {l:Math.round(r.left),t:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),over:x.scrollHeight>x.clientHeight+1||x.scrollWidth>x.clientWidth+1,lh:parseFloat(cs.lineHeight)/parseFloat(cs.fontSize)}});
return {b,stack:g.classList.contains('ci-seg-stack'),role:g.getAttribute('role')}}"""


async def ci(br, path, vp=(820, 1180), big=False, lang=None, touch=True):
    ctx, pg, errs = await new_page(br, vp=vp, touch=touch, dark=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(900)
    if big: await pg.add_style_tag(content='html{font-size:200%!important}')
    if lang:
        await pg.click('#langTrigger'); await pg.wait_for_timeout(300); await pg.click(f'.lang-option[data-lang="{lang}"]'); await pg.wait_for_timeout(400)
    await pg.wait_for_timeout(400)
    return ctx, pg, errs


@section(id='c489', title='n489 · Check-In · Segmented controls: Date of birth / Approximate age keeps equal segments whose labels fit, and stacks when they cannot',
         apps=['checkin'], topics=['segmented-controls', 'text-size'], engines=('chromium', 'webkit'))
async def s_c489(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path)
        s = await pg.evaluate(SEG); a, b = s['b']
        ok(f'Segmented controls · {path}: on the iPad the two segments are equal, side by side, 44 pt, labels inside, line height 1.2',
           a['w'] == b['w'] and a['t'] == b['t'] and min(a['h'], b['h']) >= 44 and not a['over'] and not b['over'] and a['lh'] >= 1.19 and not s['stack'], s)
        await pg.focus('#dobExactBtn'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200)
        k = await pg.evaluate("[document.activeElement.id, document.getElementById('dobAgeBtn').getAttribute('aria-checked'), document.querySelector('.dob-mode').getAttribute('role')]")
        ok(f'Segmented controls · {path}: still one radio group, arrows choose', k[1:] == ['true', 'radiogroup'] and k[0] in ('dobAgeBtn', 'approxAge'), k)
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path, big=True, lang='Español')
        s = await pg.evaluate(SEG); a, b = s['b']
        ok(f'Segmented controls · {path}: at 200 % in Spanish “Fecha exacta” and “Solo sé la edad” fit inside equal segments, on two lines where needed (they ran 6 pt out)',
           a['w'] == b['w'] and a['t'] == b['t'] and not a['over'] and not b['over'], s)
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path, big=True)
        s = await pg.evaluate(SEG); a, b = s['b']
        stacked = s['stack'] and a['l'] == b['l'] and b['t'] > a['t'] and a['w'] == b['w']
        side = (not s['stack']) and a['w'] == b['w'] and a['t'] == b['t']
        ok(f'Segmented controls · {path}: at 200 % in English the segments stay equal — side by side if “Approximate” fits half, stacked full width if not (they were 128 and 163 pt)',
           (stacked or side) and not a['over'] and not b['over'], s)
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path, lang='Русский')
        s = await pg.evaluate(SEG); a, b = s['b']
        ok(f'Segmented controls · {path}: in Russian “Точная дата рождения” has room between its lines and stays inside its segment', not a['over'] and not b['over'] and a['lh'] >= 1.19 and a['w'] == b['w'], s)
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path, touch=False)
        s = await pg.evaluate(SEG); a, b = s['b']
        ok(f'Segmented controls · {path}: with a mouse the segments stay compact (36 pt) and equal', a['w'] == b['w'] and 36 <= a['h'] <= 40, s)
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
