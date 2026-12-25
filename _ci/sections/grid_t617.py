"""n617 · Grid against the HIG: Buttons, Context menus, Dock menus (round 18 of Grid's own pass)."""
import json, os
from core import *
from helpers import *
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
LOOK = "(s)=>{ const e=document.querySelector(s); const c=getComputedStyle(e); return [c.backgroundColor, c.filter, c.opacity, c.textDecorationLine] }"
BI = "(s)=>{ const e=document.querySelector(s); const c=getComputedStyle(e.querySelector('b')||e); return c.textDecorationLine }"


async def report(br, dark=False, hash='#report/2026-10-12'):
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=dark, seed=False)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + hash); await until(pg, OPEN, 8000); await pg.wait_for_timeout(600)
    return ctx, pg, errs


async def held(pg, sel):
    """the control's look at rest, under the pointer, and held down"""
    await pg.mouse.move(5, 5); await pg.wait_for_timeout(80)
    rest = await pg.evaluate(LOOK, sel)
    await pg.locator(sel).first.scroll_into_view_if_needed()
    bb = await pg.locator(sel).first.bounding_box()
    await pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(80)
    hover = await pg.evaluate(LOOK, sel)
    await pg.mouse.down(); await pg.wait_for_timeout(80)
    down = await pg.evaluate(LOOK, sel)
    await pg.mouse.move(5, 5); await pg.mouse.up(); await pg.wait_for_timeout(80)
    return rest, hover, down


@section(id='t617', title='n617 · Grid: Buttons, Context menus, Dock menus (every shell control shows it is pressed and, on a Mac, under the pointer; "Print…" and "Mark reviewed…"; an installed Grid offers "This week\'s report" in its Dock menu or taskbar list)',
         apps=['grid'], topics=['buttons', 'menus', 'hig'], engines=('chromium', 'webkit'))
async def s_t617(br):
    for dark in (False, True):
        ctx, pg, errs = await report(br, dark=dark)
        look = 'dark' if dark else 'light'
        r = {}
        for name, sel in (('Mark reviewed', '#rp [data-act=review]'), ('Download .xlsx', '#rp [data-act=xlsx]'), ('ICU', '#rp .rp-seg button[data-svc=ICU]'),
                          ('Close', '#rp .rp-x'), ('a stat', '#rp a.rp-stat'), ('a trend card', '#rp .rp-tt'), ('the flag line', '#rp .rp-flag')):
            r[name] = await held(pg, sel)
        pressed = {k: v[2] != v[0] for k, v in r.items()}
        ok(f'n617 (HIG Buttons): held down, each kind of control in the report looks pressed ({look}; they looked the same as at rest)', all(pressed.values()), {k: v for k, v in r.items() if v[2] == v[0]})
        hov = {k: v[1] != v[0] for k, v in r.items() if k in ('Mark reviewed', 'Download .xlsx', 'ICU', 'Close', 'a trend card')}
        und = [await pg.evaluate(BI, '#rp a.rp-stat')]
        ok(f'n617: on a Mac, buttons and cards change under the pointer ({look})', all(hov.values()), {k: r[k][:2] for k, v in hov.items() if not v})
        if not dark:
            labels = await pg.evaluate("[document.querySelector('#rp [data-act=review]').textContent, document.querySelector('#rp [data-act=print]').textContent]")
            ok('n617: buttons that ask before they act end with an ellipsis: "Mark reviewed…" (it asks first) and "Print…" (the print dialog)', labels == ['Mark reviewed…', 'Print…'], labels)
        ok(f'n617: no page errors ({look})', not errs, errs[:3])
        await ctx.close()

    # ── the Dock menu / taskbar shortcut ──
    m = json.load(open(os.path.join(BUILD, 'grid', 'manifest.webmanifest')))
    sc = m.get('shortcuts') or []
    ok('n617 (HIG Dock menus): the manifest offers one shortcut, "This week\'s report", to /grid/#report/ (an installed Grid offered nothing of its own)',
       len(sc) == 1 and sc[0]['name'] == "This week's report" and sc[0]['url'] == '/grid/#report/' and sc[0]['url'].startswith(m['scope']) and sc[0]['icons'][0]['src'] == 'icon-192.png', sc)
    idx = open(os.path.join(BUILD, 'grid', 'index.html'), encoding='utf-8').read()
    import hashlib
    hv = hashlib.sha256(open(os.path.join(BUILD, 'grid', 'manifest.webmanifest'), 'rb').read()).hexdigest()[:10]
    ok("n617: the page asks for this manifest by its own version", 'manifest.webmanifest?v=' + hv in idx, hv)
    ctx, pg, errs = await report(br, hash='#report/')
    h = await pg.evaluate("[document.querySelector('#rp .rp-k') && document.querySelector('#rp .rp-k').textContent, document.querySelector('#rp h2').textContent]")
    ok('n617: the shortcut opens the latest week\'s report', h[1] == 'A steady week, with longer waits on Saturday.', h)
    await ctx.close()
