"""Client Check-In — the n478 build's own checks (Dec 3 2026): HIG Lists and tables, Lockups, Outline views.
Reopening the species, sex or breed list didn't show what was chosen (no checkmark, nothing for VoiceOver), and the breed list
showed only the chosen breed, so changing it meant clearing the field first."""
from core import *
from helpers import *

OPTS = """(id=>{const p=document.getElementById(id),pr=p.getBoundingClientRect();return [...p.querySelectorAll('.bc-opt')].map(o=>{const r=o.getBoundingClientRect();
return [(o.querySelector('.bc-name')||o).textContent.trim(),o.getAttribute('aria-selected'),!!o.querySelector('.ci-check'),r.top>=pr.top-1&&r.bottom<=pr.bottom+1]})})"""


async def ci(br, path='checkin/', vp=(820, 1180)):
    ctx, pg, errs = await new_page(br, vp=vp, touch=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


def checked(rows):
    return [r[0] for r in rows if r[1] == 'true' and r[2]]


@section(id='c478', title='n478 · Check-In · Lists and tables, Lockups, Outline views: the chosen species, sex and breed are checked when their list reopens; the breed list reopens whole',
         apps=['checkin'], topics=['lists', 'selection', 'voiceover'], engines=('chromium', 'webkit'))
async def s_c478(br):
    errs = []
    for path, vp in (('checkin/', (820, 1180)), ('flow-client-checkin.html', (375, 812))):
        ctx, pg, e = await ci(br, path, vp)
        await pg.click('#species'); await pg.wait_for_timeout(300)
        before = checked(await pg.evaluate(OPTS, 'speciesPanel'))
        await pg.click('#speciesPanel .bc-opt >> nth=1'); await pg.wait_for_timeout(300)
        await pg.click('#species'); await pg.wait_for_timeout(300)
        sp = await pg.evaluate(OPTS, 'speciesPanel')
        ok(f'Lists and tables · {path}: reopened, the species list shows the chosen one (Cat) with a checkmark, “selected” for VoiceOver; nothing is checked before a choice (nothing was marked)',
           before == [] and checked(sp) == ['Cat'], [before, sp])
        await pg.keyboard.press('Escape'); await pg.click('#sex'); await pg.wait_for_timeout(300)
        await pg.click('#sexPanel .bc-opt >> nth=1'); await pg.wait_for_timeout(300)
        await pg.click('#sex'); await pg.wait_for_timeout(300)
        sx = await pg.evaluate(OPTS, 'sexPanel')
        ok(f'Lists and tables · {path}: the sex list shows the chosen one checked (only the keyboard highlight showed it)', checked(sx) == ['Female (Spayed)'], sx)
        await pg.keyboard.press('Escape')
        # breed (for a dog)
        await pg.click('#species'); await pg.wait_for_timeout(200); await pg.click('#speciesPanel .bc-opt >> nth=0'); await pg.wait_for_timeout(300)
        await pg.click('#breed'); await pg.wait_for_timeout(300)
        await pg.click('#breedPanel .bc-opt >> nth=12'); await pg.wait_for_timeout(300)
        chosen = await pg.evaluate("document.getElementById('breed').value")
        await pg.click('#petName'); await pg.wait_for_timeout(200)
        await pg.click('#breed'); await pg.wait_for_timeout(400)
        br_ = await pg.evaluate(OPTS, 'breedPanel')
        vis = [r for r in br_ if r[0] == chosen]
        ok(f'Lists and tables · {path}: reopened without typing, the breed list is whole (common first) with “{chosen}” checked and scrolled into view (it showed only that breed)',
           len(br_) >= 40 and checked(br_) == [chosen] and vis and vis[0][3] and br_[0][0] == 'Mixed Breed', [len(br_), checked(br_), vis, br_[:2]])
        await pg.fill('#breed', 'lab'); await pg.wait_for_timeout(300)
        srch = await pg.evaluate(OPTS, 'breedPanel')
        ok(f'Lists and tables · {path}: typing still searches (“lab” → Labrador Retriever first, a short list)', srch and srch[0][0] == 'Labrador Retriever' and len(srch) < 10, srch[:4])
        errs += e; await ctx.close()
    ctx, pg, e = await ci(br)
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(400)
    await pg.click('#species'); await pg.wait_for_timeout(300); await pg.click('#speciesPanel .bc-opt >> nth=1'); await pg.wait_for_timeout(300)
    await pg.click('#species'); await pg.wait_for_timeout(300)
    es = await pg.evaluate(OPTS, 'speciesPanel')
    ok('Lists and tables · in Español the chosen species (Gato) is checked', checked(es) == ['Gato'], es)
    errs += e; await ctx.close()
    ok('No page errors (n478)', not errs, errs)
