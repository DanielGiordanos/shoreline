"""Client Check-In — the n488 build's own checks (Dec 7 2026): HIG Color wells, Combo boxes, Digit entry views.
Breed and Sex are combo boxes (type, or choose from a list). Their rows were cut to one line with "…": at large text the
owner read "Cavalier King Charles …" and, in Spanish, "Hembra — No esteril…"."""
from core import *
from helpers import *

ROWS = """(sel)=>{const o=[...document.querySelectorAll(sel+' .bc-opt')];return {n:o.length,
cut:o.filter(x=>{const t=x.querySelector('.bc-name')||x;return t.scrollWidth>t.clientWidth+1}).map(x=>x.textContent.trim()).slice(0,6),
minH:Math.round(Math.min(...o.map(x=>x.getBoundingClientRect().height))),maxH:Math.round(Math.max(...o.map(x=>x.getBoundingClientRect().height)))}}"""


async def ci(br, path, vp, big=False, lang=None):
    ctx, pg, errs = await new_page(br, vp=vp, touch=True, dark=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(900)
    if big: await pg.add_style_tag(content='html{font-size:200%!important}'); await pg.wait_for_timeout(200)
    if lang:
        await pg.locator('#langTrigger').tap(); await pg.wait_for_timeout(300); await pg.locator(f'.lang-option[data-lang="{lang}"]').tap(); await pg.wait_for_timeout(400)
    return ctx, pg, errs


async def dog(pg):
    await pg.locator('#species').tap(); await pg.wait_for_timeout(350); await pg.locator('#speciesPanel .bc-opt').nth(0).tap(); await pg.wait_for_timeout(500)


@section(id='c488', title='n488 · Check-In · Combo boxes: Breed, Sex and Species rows wrap instead of being cut, at any text size',
         apps=['checkin'], topics=['combo-boxes', 'text-size'], engines=('chromium', 'webkit'))
async def s_c488(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        # normal text: unchanged, one line a row
        ctx, pg, e = await ci(br, path, (820, 1180))
        await dog(pg); r = await pg.evaluate(ROWS, '#breedPanel')
        ok(f'Combo boxes · {path}: at the usual text size every breed reads in full on one line, rows 44 pt as before', r['n'] > 50 and not r['cut'] and r['minH'] >= 44 and r['maxH'] <= 50, r)
        errs += e; await ctx.close()
        # 200 % on the iPad
        ctx, pg, e = await ci(br, path, (820, 1180), big=True)
        await dog(pg); r = await pg.evaluate(ROWS, '#breedPanel')
        ok(f'Combo boxes · {path}: at 200 % text on the iPad no breed is cut; long names wrap (“Cavalier King Charles …” before)', r['n'] > 50 and not r['cut'] and r['minH'] >= 44, r)
        await pg.keyboard.type('cav'); await pg.wait_for_timeout(400)
        await pg.locator('#breedPanel .bc-opt').first.tap(); await pg.wait_for_timeout(400)
        v = await pg.evaluate("document.getElementById('breed').value")
        ok(f'Combo boxes · {path}: a wrapped row is chosen with one tap like any other', v == 'Cavalier King Charles Spaniel', v)
        errs += e; await ctx.close()
        # 200 % on an iPhone, with the "Common" tag beside Mixed Breed
        ctx, pg, e = await ci(br, path, (375, 667), big=True)
        await dog(pg); r = await pg.evaluate(ROWS, '#breedPanel')
        ok(f'Combo boxes · {path}: at 200 % on an iPhone no breed is cut, “Mixed Breed” beside its tag included (10 were)', r['n'] > 50 and not r['cut'], r)
        errs += e; await ctx.close()
        # Spanish sex list at 200 %
        ctx, pg, e = await ci(br, path, (820, 1180), big=True, lang='Español')
        await pg.locator('#sex').tap(); await pg.wait_for_timeout(400)
        r = await pg.evaluate(ROWS, '#sexPanel')
        names = await pg.evaluate("[...document.querySelectorAll('#sexPanel .bc-opt')].map(x=>x.textContent.trim())")
        ok(f'Combo boxes · {path}: in Spanish at 200 % “Hembra — No esterilizada” reads in full (it was cut to “Hembra — No esteril…”)', not r['cut'] and any('No esterilizada' in n for n in names), [r, names])
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
