"""n618 · Grid against the HIG: Edit menus, Home Screen quick actions, Menus (round 19 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
ADMIT = """(function(){ const w=window.__fs['grid_reports/2026-10-12']; if (w) w.drill['door-to-doctor'][0].sub='then admitted to the ICU'; })();"""
COPY = "(()=>{ const r=document.createRange(); r.selectNodeContents(document.getElementById('rp-in')); const s=getSelection(); s.removeAllRanges(); s.addRange(r); const t=s.toString(); s.removeAllRanges(); return t; })()"
LABELS = ['Open in Grid', 'Download .xlsx', 'Download draft ER PDF', 'Print', 'Mark reviewed', 'Change', 'Save commitments', 'Save recipients', 'Log out', 'We said', 'This week we saw']


async def report(br, hash='#report/2026-10-12'):
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600); await ctx.add_init_script(ADMIT)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + hash); await until(pg, OPEN, 8000); await pg.wait_for_timeout(600)
    return ctx, pg, errs


@section(id='t618', title='n618 · Grid: Edit menus, Home Screen quick actions, Menus (a copy of the report is its words and figures, not its controls\' labels; fields stay selectable and editable)',
         apps=['grid'], topics=['edit-menus', 'menus', 'hig'], engines=('chromium', 'webkit'))
async def s_t618(br):
    ctx, pg, errs = await report(br)
    t = await pg.evaluate(COPY)
    lines = [l.strip() for l in t.splitlines() if l.strip()]
    found = [x for x in LABELS if any(l == x or l.startswith(x + '…') or l == x + '…' for l in lines)]
    seg = sum(1 for l in lines if l in ('ER', 'ICU', 'Surgery'))
    ok('n618 (HIG Edit menus): copying the whole report leaves out the controls\' labels (it took "Open in Grid", "Mark reviewed…", "Save recipients", "Log out", the form labels and ER · ICU · Surgery three times)',
       not found and seg == 0, (found, seg))
    keep = ['A steady week, with longer waits on Saturday.', 'Emergency & Critical Care', 'Door to doctor was above its usual range.', 'Who gets the report', 'Saturday: door to doctor reached 41 min at 6 PM.']
    ok('n618: the copy keeps the report\'s words and figures, headings included', all(k in t for k in keep) and '24 min' in t, [k for k in keep if k not in t])

    # fields stay selectable and editable
    f = pg.locator('#rp-commit [data-k=said]').first
    await f.fill('Second vet at 6 PM on Saturdays'); await f.focus()
    await pg.keyboard.press('Control+A')   # the test machines are Linux: Control+A selects all in both engines
    sel = await f.evaluate("e=>[e.selectionStart, e.selectionEnd, e.value.length, getComputedStyle(e).userSelect || getComputedStyle(e).webkitUserSelect]")
    bb = await f.bounding_box(); await pg.mouse.click(bb['x'] + bb['width'] - 12, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(350); await pg.mouse.dblclick(bb['x'] + 12, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(150)
    word = await f.evaluate("e=>e.value.slice(e.selectionStart, e.selectionEnd)")
    ok('n618: a field in the report can still be typed in and its text selected (all of it, or a word by double-click)',
       sel[0] == 0 and sel[1] == sel[2] == len('Second vet at 6 PM on Saturdays') and sel[3] in ('text', 'auto') and word.strip() in ('Second', 'Second vet at 6 PM on Saturdays'), (sel, word))   # WebKit on Linux selects the whole field on a double-click, with or without n618
    ok('n618: no page errors (report)', not errs, errs[:3])
    await ctx.close()

    # a visits list: pet names and visit IDs, not "Sheet" or "The whole report"
    ctx, pg, errs = await report(br, '#visits/2026-10-12/door-to-doctor')
    t = await pg.evaluate(COPY)
    lines = [l.strip() for l in t.splitlines() if l.strip()]
    ok('n618: copying a visits list takes the visits, not the "Sheet" link or "The whole report"',
       'Biscuit' in t and 'V-1001' in t and 'Sheet' not in lines and not any(l.endswith('The whole report') for l in lines), lines[:12])
    ok('n618: no page errors (visits)', not errs, errs[:3])
    await ctx.close()
