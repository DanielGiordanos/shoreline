"""n619 · Grid against the HIG: Ornaments, Pop-up buttons, Pull-down buttons (round 20 of Grid's own pass)."""
import copy, json, os
from core import *
from helpers import *
from grid_t600 import U600, W600

WS = copy.deepcopy(W600)
WS.update({"status": "sent", "review": {"by": "Daniel Giordano", "at": "2026-10-19T13:00:00Z"}, "sent": {"at": "2026-10-19T14:00:00Z", "emails": ["a", "b", "c"]}})
SEED_SENT = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps({"grid_reports/2026-10-12": WS})
SEED_READY = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps({"grid_reports/2026-10-12": W600})
OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp #rp-state .rp-acts')"
ACTS = "[...document.querySelectorAll('#rp #rp-state .rp-acts > *')].map(e=>e.matches('.rp-dlw') ? 'Download▾' : e.textContent.trim())"
FOC = "(()=>{const a=document.activeElement;return a?a.textContent.trim():null})()"
MENU = "(()=>{const m=document.getElementById('rp-dlm'), b=document.querySelector('#rp .rp-dl'); return [m.hidden, b.getAttribute('aria-expanded')]})()"
TOAST = "(()=>{const t=document.getElementById('rp-toast'); return t && !t.hidden ? t.textContent.replace('Close','').trim() : null})()"


async def report(br, seed=SEED_SENT, vp=(1440, 900), dark=False, touch=False):
    ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=dark, seed=False, touch=touch)
    await ctx.add_init_script(seed)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(600)
    return ctx, pg, errs


@section(id='t619', title='n619 · Grid: Ornaments, Pop-up buttons, Pull-down buttons (a sent week\'s four downloads are one Download menu with the keyboard of a menu; two downloads stay buttons; the printed report carries Pravix; no hospital name in the manifest)',
         apps=['grid'], topics=['menus', 'pull-down', 'hig'], engines=('chromium', 'webkit'))
async def s_t619(br):
    ctx, pg, errs = await report(br)
    acts = await pg.evaluate(ACTS)
    rows = await pg.evaluate("new Set([...document.querySelectorAll('#rp #rp-state .rp-acts > *')].map(e=>Math.round(e.getBoundingClientRect().top))).size")
    mb = await pg.evaluate("(()=>{const b=document.querySelector('#rp .rp-dl'); return b && [b.getAttribute('aria-haspopup'), b.getAttribute('aria-expanded'), b.getAttribute('aria-controls'), !!b.querySelector('svg.rp-chevd[aria-hidden=true]')]})()")
    ok('n619 (HIG Pull-down buttons): once a week has gone out, its four downloads are one "Download" menu button with a chevron (there were six buttons over two rows), and the row fits on one line on a Mac',
       acts == ['Open in Grid', 'Download▾', 'Print…'] and rows == 1 and mb == ['menu', 'false', 'rp-dlm', True], (acts, rows, mb))
    items = await pg.evaluate("[...document.querySelectorAll('#rp-dlm [role=menuitem]')].map(e=>e.textContent)")
    ok('n619: the menu says what each download is: Workbook (.xlsx), ER PDF, ICU PDF, Surgery PDF', items == ['Workbook (.xlsx)', 'ER PDF', 'ICU PDF', 'Surgery PDF'], items)

    # keyboard and pointer
    b = pg.locator('#rp .rp-dl')
    await b.click(); await pg.wait_for_timeout(150)
    k = [await pg.evaluate(MENU), await pg.evaluate(FOC)]
    await pg.keyboard.press('ArrowDown'); k.append(await pg.evaluate(FOC))
    await pg.keyboard.press('ArrowUp'); await pg.keyboard.press('ArrowUp'); k.append(await pg.evaluate(FOC))
    await pg.keyboard.press('Home'); k.append(await pg.evaluate(FOC))
    await pg.keyboard.press('End'); k.append(await pg.evaluate(FOC))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
    k += [await pg.evaluate(MENU), await pg.evaluate(FOC), await pg.evaluate("!document.getElementById('rp').hidden")]
    ok('n619: a click opens it on the first item; the arrows wrap, Home and End jump; Esc closes the menu, back on Download, and leaves the report open',
       k == [[False, 'true'], 'Workbook (.xlsx)', 'ER PDF', 'Surgery PDF', 'Workbook (.xlsx)', 'Surgery PDF', [True, 'false'], 'Download', True], k)
    await b.focus(); await pg.keyboard.press('ArrowUp'); await pg.wait_for_timeout(100)
    u = await pg.evaluate(FOC)
    await pg.keyboard.press('Tab'); await pg.wait_for_timeout(100); t = await pg.evaluate(MENU)
    await b.focus(); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100); e = [await pg.evaluate(MENU), await pg.evaluate(FOC)]
    await pg.locator('#rp h2').click(); await pg.wait_for_timeout(150); o = await pg.evaluate(MENU)   # outside the menu, inside the report
    ok('n619: the up arrow opens it on the last item, Return opens it too, and Tab or a click outside closes it',
       u == 'Surgery PDF' and t == [True, 'false'] and e == [[False, 'true'], 'Workbook (.xlsx)'] and o == [True, 'false'], (u, t, e, o))

    # choosing an item downloads, on the menu button
    await b.click(); await pg.wait_for_timeout(100)
    d = await pg.evaluate("""(()=>{ const it=[...document.querySelectorAll('#rp-dlm [role=menuitem]')].find(e=>e.textContent==='ER PDF'); it.click();
        const b=document.querySelector('#rp .rp-dl'); return [b.textContent.trim(), b.getAttribute('aria-busy'), !!b.querySelector('svg'), document.getElementById('rp-dlm').hidden]; })()""")
    await pg.wait_for_timeout(500)
    d2 = await pg.evaluate("(()=>{ const b=document.querySelector('#rp .rp-dl'); return [b.textContent.trim(), b.getAttribute('aria-busy'), !!b.querySelector('svg'), document.activeElement===b]; })()")
    tst = await pg.evaluate(TOAST)
    ok('n619: choosing ER PDF closes the menu and the Download button says "Downloading…", keeping its chevron and the focus, then says Download again',
       d == ['Downloading…', 'true', True, True] and d2 == ['Download', None, True, True] and tst == 'That file isn’t ready yet.', (d, d2, tst))
    solid = await pg.evaluate("(()=>{ const m=document.getElementById('rp-dlm'); m.hidden=false; const c=getComputedStyle(m); m.hidden=true; return [c.backgroundColor, c.backdropFilter || c.webkitBackdropFilter || 'none'] })()")
    ok('n619: the menu is solid, like the engine\'s menus, so the figures behind it don\'t show through', ('rgba' not in solid[0] or solid[0].endswith(', 1)')) and solid[1] in ('none', ''), solid)

    # the printed report carries Pravix
    await pg.emulate_media(media='print')
    pr = await pg.evaluate("getComputedStyle(document.getElementById('rp-in'), '::before').content")
    await pg.emulate_media(media='screen')
    ok('n619 (Daniel\'s rule, Dec 22): the printed report starts with "Grid by Pravix"', pr.strip('"\'') == 'Grid by Pravix', pr)
    ok('n619: no page errors (sent week)', not errs, errs[:3])
    await ctx.close()

    # two downloads stay two buttons
    ctx, pg, errs = await report(br, seed=SEED_READY)
    acts = await pg.evaluate(ACTS)
    ok('n619: a week not yet sent keeps its two downloads as buttons (a menu needs three or more)',
       acts == ['Open in Grid', 'Download .xlsx', 'Download draft ER PDF', 'Print…', 'Mark reviewed…'] and await pg.locator('#rp .rp-dl').count() == 0, acts)
    await ctx.close()

    # iPhone, dark: 44 pt items, inside the screen
    ctx, pg, errs = await report(br, vp=(390, 844), dark=True, touch=True)
    await pg.locator('#rp .rp-dl').scroll_into_view_if_needed(); await pg.locator('#rp .rp-dl').click(); await pg.wait_for_timeout(200)
    hs = await pg.evaluate("[...document.querySelectorAll('#rp-dlm [role=menuitem]')].map(e=>Math.round(e.getBoundingClientRect().height))")
    r = await pg.evaluate("(()=>{const r=document.getElementById('rp-dlm').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.bottom), innerWidth, innerHeight]})()")
    ok('n619: on an iPhone (dark) the menu\'s items are 44 pt tall and the menu stays on screen', all(h >= 44 for h in hs) and r[0] >= 0 and r[1] <= r[3] and r[2] <= r[4], (hs, r))
    ok('n619: no page errors (iPhone)', not errs, errs[:3])
    await ctx.close()

    # no hospital's name in the manifest
    m = json.load(open(os.path.join(BUILD, 'grid', 'manifest.webmanifest')))
    ok('n619 (Daniel\'s rule, Dec 17): the manifest names no hospital ("… for VCA Shoreline" is gone)',
       'Shoreline' not in json.dumps(m) and 'VCA' not in m['description'] and m['description'] == 'Spreadsheets and the weekly leadership report', m['description'])
